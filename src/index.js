import {voteBanPoll,castVoteBan,startVoteBanTimers} from './services/voteBanService.js';
import {observeQuizVote,observeCommandAttempt} from './services/quizVoteAbuseService.js';
import {quizNextButton} from './services/quizNextMenuService.js';
import {administrativeControls,blockedUser,banNotice,shouldNotifyBan} from './services/moderationService.js';
import {isOwner,isQuizAdmin,botControlCommands} from './services/permissions.js';
import {prepareMessageIdentity,messageIdentity} from './services/messageIdentityService.js';
import {recordCommandActivity} from './services/activityService.js';
import express from 'express';
import { startGoalMonitor } from './services/goalService.js';
import dotenv from 'dotenv';
import handleCommand from './commands/index.js';
import { sendMessage, sendReply } from './services/evolutionApi.js';
import { handleCreationStep } from './services/customCommandService.js';
import { handleCronStep } from './services/cronService.js';
import { handleImageRegistrationStep, handleReaction } from './services/imageRankService.js';

import { installErrorLog } from './services/loggingService.js';
import { mountAdmin } from './services/adminService.js';
import { startCommunityTimers, quizPollVote } from './services/communityService.js';
import { startStarTimers } from './services/starService.js';
import { startMonitoring } from './services/monitorService.js';
import { startBackups } from './services/backupService.js';
import { startScheduler } from './services/cronService.js';
import { serialWork } from './services/storage.js';
import { rememberGroup, groupAllows, hasIncoming, claimIncoming, allowRate, commandRateKey, shouldWarnRate, actorId, recordEvent } from './services/operationsService.js';
import { cacheIncomingMedia } from './services/mediaService.js';
import { getFlow, cancelFlow } from './services/flowService.js';

dotenv.config();
installErrorLog();

const app = express();
const webhookPayloadLimit = process.env.WEBHOOK_PAYLOAD_LIMIT || '25mb';
// Mantemos parser global bem pequeno para rotas comuns,
// mas pulamos no /webhook para evitar PayloadTooLarge antes do parser dedicado.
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

const PORT = process.env.PORT || 3000;
mountAdmin(app);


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

    return content?.conversation ||
        content?.extendedTextMessage?.text ||
        content?.imageMessage?.caption ||
        content?.videoMessage?.caption ||
        content?.documentMessage?.caption ||
        content?.buttonsResponseMessage?.selectedDisplayText ||
        content?.listResponseMessage?.title ||
        '';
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
                try {
                    queue.push(JSON.parse(trimmed));
                } catch (_) {
                    // ignore invalid JSON strings
                }
            }
            continue;
        }

        if (typeof candidate !== 'object') continue;
        if (visited.has(candidate)) continue;
        visited.add(candidate);

        if (candidate?.key && candidate?.message) {
            return candidate;
        }

        if (candidate?.message?.key && candidate?.message?.message) {
            return candidate.message;
        }

        // fallback comum para chats.upsert/chats.update com lastMessage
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
            if (candidate[key]) {
                queue.push(candidate[key]);
            }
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
        : Object.values(data).filter((value) => value && typeof value === 'object');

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


// Rota de health check
app.get('/health', (req, res) => {
    res.json({ status: 'online', message: 'Bot WhatsApp está rodando!' });
});

const webhookParsers = [
    express.json({ limit: webhookPayloadLimit }),
    express.urlencoded({ limit: webhookPayloadLimit, extended: true })
];

// A confirmação HTTP ocorre após inserir o trabalho na fila local.
app.post('/webhook', (req, res, next) => {
    if (process.env.WEBHOOK_SECRET && req.get('x-webhook-secret') !== process.env.WEBHOOK_SECRET) return res.status(401).json({ error: 'unauthorized' });
    next();
}, webhookParsers, (req, res) => {
    const body = req.body;
    if (!body || typeof body !== 'object') return res.sendStatus(400);
    const event = String(body.event || '').toLowerCase();
    const instance = process.env.EVOLUTION_INSTANCE || 'general';
    if (body.instance && body.instance !== instance) return res.json({ received:true,ignored:true });
    if (event !== 'messages.upsert' && event !== 'messages.reaction') return res.json({received:true,ignored:true});
    const messages = Array.isArray(body.data) ? body.data.map(normalizeIncomingMessage).filter(Boolean) : [normalizeIncomingMessage(body.data) || normalizeIncomingMessage(body)].filter(Boolean);
    if (!messages.length) return res.json({received:true});
    const receivedAt=Date.now();
    for(const message of messages)message.receivedAt=receivedAt;
    const work = serialWork(async () => {
        for (const message of messages) await processMessage(message, instance);
    });
    work.catch(async error => {
        console.error('Falha no processamento:', error.message);
        await recordEvent('error','Falha ao processar uma mensagem.');
    });
    res.json({received:true});
});

export async function processMessage(message, instance) {
    const remoteJid=message.key?.remoteJid;
    if (!remoteJid?.endsWith('@g.us')) return;
    // Voto nas enquetes do quiz vira o comando equivalente e segue o mesmo caminho de um comando digitado.
    const pollUpdate=unwrapMessageContent(message.message).pollUpdateMessage;
    let verifiedPollAnswer=false;
    let pollAnswerLetter, pollClaimed=false, voteBanSelection;
    if (pollUpdate) {
        voteBanSelection=await voteBanPoll(remoteJid,pollUpdate);
        const vote=voteBanSelection?{command:'voteban',pollId:voteBanSelection.pollId}:await quizPollVote(remoteJid,pollUpdate,message.receivedAt||Date.now());
        if (!vote) return;
        // Só o dono escolhe o destino da Estrela da Sorte; votos de outros são ignorados em silêncio.
        if (vote.starPicker && !isOwner(message)) { try { await prepareMessageIdentity(message, instance); } catch {} if (!isOwner(message)) return; }
        message.message={conversation:`!${vote.command}`};
        message.quizPollId=vote.pollId;
        verifiedPollAnswer=!!vote.letter;
        pollAnswerLetter=vote.letter;
    }
    const buttonContent=unwrapMessageContent(message.message);
    if(buttonContent.buttonsResponseMessage){
        const next=await quizNextButton(remoteJid,buttonContent.buttonsResponseMessage,message.contextInfo?.stanzaId?message.contextInfo:buttonContent.buttonsResponseMessage.contextInfo);
        if(!next)return;
        message.message={conversation:'!quiz'};message.quizPollId=next.pollId;
    }
    const contentNode=unwrapMessageContent(message.message);
    const incomingText=getMessageText(contentNode).trim();
    // WhatsMiau pode emitir primeiro um envelope unknown vazio e, depois,
    // o conteúdo descriptografado com o MESMO ID. O envelope não é mensagem processada.
    const actionable = incomingText || contentNode.reactionMessage?.key?.id || contentNode.reaction?.key?.id ||
        contentNode.imageMessage || contentNode.videoMessage || contentNode.stickerMessage ||
        contentNode.documentMessage || contentNode.audioMessage;
    if (!actionable) return;
    await rememberGroup(remoteJid);
    const incomingCommand=incomingText.startsWith('!')?incomingText.slice(1).trim().split(/\s+/)[0].toLowerCase():null;
    const trace=async reason=>{
        if (!incomingCommand || !/^[a-z0-9_-]{1,30}$/.test(incomingCommand)) return;
        console.log('Comando:',JSON.stringify({command:incomingCommand,group:remoteJid,fromMe:message.key.fromMe===true,hasActor:!!actorId(message),reason}));
        await recordEvent('info',`!${incomingCommand} — ${reason} — ${remoteJid}`);
    };
    if(administrativeControls.has(incomingCommand)&&!isOwner(message))try{await prepareMessageIdentity(message,instance);}catch{}
    const administrativeOverride=administrativeControls.has(incomingCommand)&&(isOwner(message)||botControlCommands.has(incomingCommand)&&isQuizAdmin(message));
    if (!administrativeOverride&&!(await groupAllows(remoteJid))) {await trace('grupo pausado');return;}
    const relevant=incomingCommand||contentNode.reactionMessage||contentNode.reaction||contentNode.imageMessage||contentNode.videoMessage||contentNode.stickerMessage||contentNode.documentMessage||contentNode.audioMessage||['make','cron','register'].some(type=>getFlow(type,message));
    if(!relevant)return;
    if (await hasIncoming(instance,message)) {await trace('mensagem duplicada');return;}
    message.message=unwrapMessageContent(message.message);
    const ban=await blockedUser(message,instance);
    if(ban){if(!ban.identityUnavailable)cancelFlow(message);if(!(await claimIncoming(instance,message)))return;await trace('usuário bloqueado');if(incomingCommand&&shouldNotifyBan(message))await sendReply(instance,remoteJid,banNotice(ban),message.key.id);return;}
    if(voteBanSelection){
        if(!(await groupAllows(remoteJid,'voteban'))||!(await claimIncoming(instance,message)))return;
        await castVoteBan(message,instance,voteBanSelection);
        return;
    }
    if(verifiedPollAnswer && await groupAllows(remoteJid,'quiz')){
        if(!(await claimIncoming(instance,message)))return;
        pollClaimed=true;
        const restriction=await observeQuizVote(message,instance,pollAnswerLetter);
        if(restriction){
            cancelFlow(message);
            if(shouldNotifyBan(message))await sendReply(instance,remoteJid,banNotice(restriction),message.key.id);
            return;
        }
    }
    await cacheIncomingMedia(message);
    const reaction=message.message?.reactionMessage || message.message?.reaction;
    if (reaction) {
        if (!(await claimIncoming(instance,message))) return;
        if (!(await groupAllows(remoteJid,'random'))) return;
        await handleReaction({key:message.key,message:{reaction}},instance);
        return;
    }
    const content=getMessageText(message.message).trim();
    const command=content.startsWith('!')?content.slice(1).trim().split(/\s+/)[0].toLowerCase():null;
    const identity=messageIdentity(message);
    const rateActor=identity.phone?`${identity.phone}@s.whatsapp.net`:actorId(message);
    if (command && !administrativeOverride && !(await groupAllows(remoteJid,command))) {await trace('comando desativado no grupo');return;}
    if(command&&!verifiedPollAnswer&&!isOwner(message)){
        if(!(await claimIncoming(instance,message)))return;
        pollClaimed=true;
        const restriction=await observeCommandAttempt(message,instance);
        if(restriction){
            cancelFlow(message);
            if(shouldNotifyBan(message))await sendReply(instance,remoteJid,banNotice(restriction),message.key.id);
            return;
        }
    }
    if (command && !verifiedPollAnswer && !administrativeOverride && !(await allowRate(remoteJid,rateActor,Date.now(),commandRateKey(command,content.slice(1).trim().split(/\s+/).slice(1))))) {
        await trace(rateActor?'limite de comandos':'remetente não identificado');
        if (rateActor && shouldWarnRate(remoteJid,Date.now(),rateActor)) await sendReply(instance,remoteJid,'⏳ Você repetiu este comando muitas vezes. Aguarde um pouco para usá-lo novamente.',message.key.id);
        return;
    }
    if (!pollClaimed && !(await claimIncoming(instance,message))) {await trace('mensagem duplicada');return;}
    if (command==='cancelar') {cancelFlow(message);await sendReply(instance,remoteJid,'Configuração cancelada.',message.key.id);return;}
    // Conteúdo de mídia pode completar um fluxo; texto comum não gera resposta.
    if (command) {
        const startedAt=Date.now();
        await trace('processando');
        try{await handleCommand(message,content.slice(1).trim(),instance);}
        finally{await recordCommandActivity(remoteJid,command,{startedAt,receivedAt:message.receivedAt||startedAt,sourceAt:Number(message.messageTimestamp)*1000});}
        await trace('processamento concluído');
        return;
    }
    for (const type of ['make','cron','register']) if (getFlow(type,message) && !(await groupAllows(remoteJid,type))) {cancelFlow(message);return;}
    if (await handleCreationStep(instance,remoteJid,message,message.key.id)) return;
    if (await handleCronStep(instance,remoteJid,message,message.key.id)) return;
    await handleImageRegistrationStep(instance,remoteJid,message,message.key.id);
}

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

export async function startServer() {
    await startBackups();
    await startScheduler();
    startMonitoring();
    startCommunityTimers();
    startStarTimers();
    startVoteBanTimers();
    startGoalMonitor();
    const server=app.listen(PORT,()=>console.log(`Gelado Bot online na porta ${PORT}`));
    return server;
}
if (process.env.BOT_NO_LISTEN !== 'true') startServer().catch(error=>{console.error('Falha ao iniciar:',error.message);process.exit(1);});
export default app;
