import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { sendReply, downloadMedia } from './evolutionApi.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DB_PATH = path.join(__dirname, '../data/customCommands.json');

const CREATION_TTL_MS = 10 * 60 * 1000; // 10 minutes

let commandsCache = null;

// { remoteJid: { commandName, expiresAt } }
const activeCreations = {};

const loadCommands = async () => {
    if (commandsCache) return commandsCache;
    try {
        const data = await fs.readFile(DB_PATH, 'utf8');
        commandsCache = JSON.parse(data);
    } catch {
        commandsCache = {};
        await saveCommandsToDisk();
    }
    return commandsCache;
};

const saveCommandsToDisk = async () => {
    const tmp = DB_PATH + '.tmp';
    try {
        await fs.writeFile(tmp, JSON.stringify(commandsCache, null, 2));
        await fs.rename(tmp, DB_PATH);
    } catch (error) {
        console.error('Erro ao salvar comandos:', error);
        try { await fs.unlink(tmp); } catch (_) {}
    }
};

export const startCreation = (remoteJid, commandName) => {
    activeCreations[remoteJid] = {
        commandName: commandName.toLowerCase(),
        expiresAt: Date.now() + CREATION_TTL_MS
    };
};

export const handleCreationStep = async (instance, remoteJid, message, messageId) => {
    const entry = activeCreations[remoteJid];

    if (!entry) return false;

    if (entry.expiresAt < Date.now()) {
        delete activeCreations[remoteJid];
        return false;
    }

    const { commandName } = entry;

    try {
        await loadCommands();

        const isSticker = message.message?.stickerMessage;
        let commandData;

        if (isSticker) {
            try {
                const mediaData = await downloadMedia(instance, message);
                if (!mediaData?.base64) throw new Error('Falha ao baixar sticker');
                commandData = { type: 'sticker', content: mediaData.base64 };
            } catch (err) {
                console.error('Erro ao baixar sticker para custom command:', err);
                await sendReply(instance, remoteJid, '❌ Erro ao salvar o sticker. Tente novamente.', messageId);
                return true;
            }
        } else {
            const textContent =
                message.message?.conversation ||
                message.message?.extendedTextMessage?.text ||
                '';
            if (!textContent) {
                await sendReply(instance, remoteJid, '❌ Conteúdo inválido. Envie texto ou um sticker.', messageId);
                return true;
            }
            commandData = { type: 'text', content: textContent };
        }

        commandsCache[commandName] = commandData;
        await saveCommandsToDisk();

        delete activeCreations[remoteJid];

        await sendReply(
            instance,
            remoteJid,
            `✅ Comando *!${commandName}* criado/atualizado com sucesso!`,
            messageId
        );
        return true;
    } catch (error) {
        console.error('Erro ao salvar custom command:', error);
        delete activeCreations[remoteJid];
        return false;
    }
};

export const getCustomCommand = async (commandName) => {
    await loadCommands();
    return commandsCache[commandName.toLowerCase()];
};

export const listCustomCommands = async () => {
    await loadCommands();
    return Object.keys(commandsCache);
};
