import express from 'express';
import dotenv from 'dotenv';
import { validateEnv } from './config/env.js';
import handleCommand from './commands/index.js';
import { sendMessage, sendReply } from './services/evolutionApi.js';
import { handleCreationStep } from './services/customCommandService.js';
import { handleCronStep, cancelAllTimers } from './services/cronService.js';
import { handleImageRegistrationStep, handleReaction } from './services/imageRankService.js';

dotenv.config();
validateEnv();

process.on('unhandledRejection', (reason) => {
    console.error('[process] Unhandled promise rejection:', reason);
});

process.on('uncaughtException', (err) => {
    console.error('[process] Uncaught exception:', err);
    process.exit(1);
});

const app = express();
const PORT = process.env.PORT || 3000;
const webhookPayloadLimit = process.env.WEBHOOK_PAYLOAD_LIMIT || '1gb';

const defaultJsonParser = express.json({ limit: '1mb' });
const defaultUrlEncodedParser = express.urlencoded({ limit: '1mb', extended: true });

app.use((req, res, next) => {
    if (req.path === '/webhook') return next();
    return defaultJsonParser(req, res, next);
});

app.use((req, res, next) => {
    if (req.path === '/webhook') return next();
    return defaultUrlEncodedParser(req, res, next);
});

const unwrapMessageContent = (messageNode) => {
    if (!messageNode) return {};

    if (messageNode.ephemeralMessage?.message) {
        return unwrapMessageContent(messageNode.ephemeralMessage.message);
    }
    if (messageNode.viewOnceMessage?.message) {
        return unwrapMessageContent(messageNode.viewOnceMessage.message);
    }
    if (messageNode.viewOnceMessageV2?.message) {
        return unwrapMessageContent(messageNode.viewOnceMessageV2.message);
    }

    return messageNode;
};

const getMessageText = (messageNode) => {
    const content = unwrapMessageContent(messageNode);
    return (
        content?.conversation ||
        content?.extendedTextMessage?.text ||
        content?.imageMessage?.caption ||
        content?.videoMessage?.caption ||
        content?.documentMessage?.caption ||
        content?.buttonsResponseMessage?.selectedDisplayText ||
        content?.listResponseMessage?.title ||
        ''
    );
};

const normalizeIncomingMessage = (data) => {
    if (!data) return null;

    const queue = [data];
    const visited = new Set();

    while (queue.length > 0) {
        const candidate = queue.shift();
        if (!candidate) continue;

        if (typeof candidate === 'string') {
            const trimmed = candidate.trim();
            if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
                try { queue.push(JSON.parse(trimmed)); } catch (_) {}
            }
            continue;
        }

        if (typeof candidate !== 'object') continue;
        if (visited.has(candidate)) continue;
        visited.add(candidate);

        if (candidate?.key && candidate?.message) return candidate;

        if (candidate?.message?.key && candidate?.message?.message) return candidate.message;

        if (candidate?.lastMessage?.message) {
            return {
                key: candidate.lastMessage.key || { remoteJid: candidate.id },
                message: candidate.lastMessage.message,
                messageType: candidate.lastMessage.messageType
            };
        }

        if (Array.isArray(candidate)) {
            queue.push(...candidate);
            continue;
        }

        const nestedKeys = ['data', 'payload', 'message', 'messages', 'lastMessage'];
        for (const key of nestedKeys) {
            if (candidate[key]) queue.push(candidate[key]);
        }

        for (const value of Object.values(candidate)) {
            if (value && (typeof value === 'object' || typeof value === 'string')) {
                queue.push(value);
            }
        }
    }

    return null;
};

const extractCommandFromChatUpdates = (data) => {
    if (!data || typeof data !== 'object') return null;

    const entries = Array.isArray(data)
        ? data
        : Object.values(data).filter((v) => v && typeof v === 'object');

    for (const entry of entries) {
        const remoteJid = entry?.id || entry?.remoteJid || entry?.lastMessage?.key?.remoteJid;
        if (!remoteJid || !remoteJid.endsWith('@g.us')) continue;

        const messageNode = entry?.lastMessage?.message || entry?.message;
        if (!messageNode) continue;

        const text = getMessageText(messageNode).trim();
        if (!text.startsWith('!')) continue;

        return {
            key: {
                remoteJid,
                id: entry?.lastMessage?.key?.id || `chat-${Date.now()}`,
                participant: entry?.lastMessage?.key?.participant,
                fromMe: entry?.lastMessage?.key?.fromMe || false
            },
            message: messageNode,
            messageType: entry?.lastMessage?.messageType
        };
    }

    return null;
};

const nonMessageEvents = new Set([
    'presence.update',
    'contacts.update',
    'chats.update',
    'chats.upsert',
    'labels.edit',
    'labels.association',
    'groups.upsert',
    'groups.update',
    'connection.update',
    'messages.update'
]);

app.get('/health', (req, res) => {
    res.json({ status: 'online', message: 'Bot WhatsApp está rodando!' });
});

const webhookParsers = [
    express.json({ limit: webhookPayloadLimit }),
    express.urlencoded({ limit: webhookPayloadLimit, extended: true })
];

app.post('/webhook', webhookParsers, async (req, res) => {
    // Respond immediately so Evolution API doesn't time out
    res.status(200).json({ received: true });

    const { event, instance, data } = req.body || {};

    if (!event || !instance) return;

    try {
        console.log('📨 Webhook recebido:', event);

        if (event === 'messages.reaction') {
            if (event.includes('reaction')) {
                console.log('Full webhook body:', JSON.stringify(req.body, null, 2));
            }
            await handleReaction(data, instance);
            return;
        }

        const message =
            normalizeIncomingMessage(data) ||
            normalizeIncomingMessage(req.body) ||
            extractCommandFromChatUpdates(data);

        if (!message) {
            if (!nonMessageEvents.has(event)) {
                console.log(
                    'ℹ️ Evento sem payload de mensagem compatível. Event:',
                    event,
                    'Chaves data:',
                    Object.keys(data || {})
                );
            }
            return;
        }

        if (event !== 'messages.upsert' && event !== 'send.message') {
            console.log(`ℹ️ Evento ${event} continha mensagem e será processado.`);
        }

        const unwrappedMessage = unwrapMessageContent(message.message);
        const reactionMessage = unwrappedMessage?.reactionMessage;
        if (message.messageType === 'reactionMessage' || reactionMessage) {
            console.log('🎯 REAÇÃO DETECTADA!');
            await handleReaction(
                {
                    key: message.key,
                    message: {
                        reaction: {
                            key: reactionMessage?.key,
                            text: reactionMessage?.text
                        }
                    }
                },
                instance
            );
            return;
        }

        const remoteJid = message?.key?.remoteJid;
        if (!remoteJid || remoteJid === 'status@broadcast') return;

        if (!remoteJid.endsWith('@g.us')) {
            console.log('Mensagem ignorada: não é de um grupo');
            return;
        }

        const messageContent = getMessageText(message.message).trim();
        console.log('Mensagem recebida:', messageContent);
        console.log('De:', remoteJid);

        const isCreating = await handleCreationStep(instance, remoteJid, message, message.key.id);
        if (isCreating) return;

        const isCronSetup = await handleCronStep(instance, remoteJid, message, message.key.id);
        if (isCronSetup) return;

        const isRegistering = await handleImageRegistrationStep(instance, remoteJid, message, message.key.id);
        if (isRegistering) return;

        if (!messageContent.startsWith('!')) return;

        const comando = messageContent.slice(1).trim().toLowerCase();
        if (!comando) return;

        console.log('Comando detectado:', comando);
        await handleCommand(message, comando, instance);
    } catch (error) {
        console.error('Erro ao processar webhook:', error);
    }
});

app.use((error, req, res, next) => {
    if (error?.type === 'entity.too.large' || error?.status === 413) {
        console.error('❌ Payload maior que o limite permitido:', error.message);
        return res.status(413).json({
            received: false,
            error: 'payload_too_large',
            message: `Payload excede o limite configurado (${webhookPayloadLimit}).`
        });
    }
    return next(error);
});

const server = app.listen(PORT, () => {
    console.log(`🚀 Servidor rodando na porta ${PORT}`);
    console.log(`📱 Webhook disponível em: http://localhost:${PORT}/webhook`);
    console.log(`💚 Health check: http://localhost:${PORT}/health`);
});

const shutdown = (signal) => {
    console.log(`[${signal}] Encerrando servidor...`);
    cancelAllTimers();
    server.close(() => {
        console.log('Servidor encerrado.');
        process.exit(0);
    });
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

export default app;
