import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { dataDir, atomicJson } from './storage.js';
import { startFlow, getFlow, cancelFlow } from './flowService.js';
import { isOwner } from './permissions.js';
import { sendReply, downloadMedia } from './evolutionApi.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DB_PATH = path.join(dataDir, 'customCommands.json');

// Cache em memória para evitar ler disco toda hora
let commandsCache = null;

// Controle de estado: quem está criando comando
// Formato: { 'remoteJid': 'nomeDoComandoSendoCriado' }
const activeCreations = {};

/**
 * Carrega os comandos do arquivo JSON
 */
const loadCommands = async () => {
    if (commandsCache) return commandsCache;

    try {
        const data = await fs.readFile(DB_PATH, 'utf8');
        commandsCache = JSON.parse(data);
    } catch (error) {
        if (error.code !== 'ENOENT') throw error;
        // Se arquivo não existe, cria vazio
        commandsCache = {};
        await saveCommandsToDisk();
    }
    return commandsCache;
};

/**
 * Salva os comandos no disco
 */
const saveCommandsToDisk = async () => atomicJson(DB_PATH, commandsCache);

/**
 * Inicia o processo de criação de um comando
 */
export const startCreation = (message, commandName) => startFlow('make', message, { commandName: commandName.toLowerCase() });

/**
 * Verifica se o usuário está criando um comando e processa o conteúdo
 */
export const handleCreationStep = async (instance, remoteJid, message, messageId) => {
    const commandName = getFlow('make', message)?.commandName;
    
    if (!commandName || !isOwner(message)) return false; // Não está criando nada

    try {
        // Carrega comandos existentes
        await loadCommands();

        const isSticker = message.message?.stickerMessage;
        let commandData;

        if (isSticker) {
            // Processa Sticker
            try {
                const mediaData = await downloadMedia(instance, message);
                if (!mediaData || !mediaData.base64) {
                    throw new Error('Falha ao baixar sticker');
                }
                if ((message.message.stickerMessage.hasAudio || mediaData.hasAudio) && !mediaData.audio) throw new Error('O áudio não ficou disponível. Reenvie a figurinha com som.');
                // Preserva a figurinha e o áudio como uma única resposta.
                commandData = {
                    type: 'sticker',
                    content: mediaData.base64,
                    ...(mediaData.audio ? {audio:mediaData.audio} : {})
                };
            } catch (err) {
                console.error('Erro ao baixar sticker para custom command:', err);
                await sendReply(instance, remoteJid, '❌ Não consegui salvar a figurinha completa. Reenvie a figurinha; o áudio também será preservado.', messageId);
                return true; 
            }
        } else {
            // Processa Texto
            const textContent = message.message?.conversation || 
                               message.message?.extendedTextMessage?.text || '';
            
            if (!textContent) {
                await sendReply(instance, remoteJid, '❌ Conteúdo inválido. Envie texto ou um sticker.', messageId);
                return true;
            }

            commandData = {
                type: 'text',
                content: textContent
            };
        }

        // Salva o novo comando (sobrescreve se existir)
        commandsCache[commandName] = commandData;
        await saveCommandsToDisk();

        // Limpa o estado
        cancelFlow(message);

        await sendReply(
            instance,
            remoteJid,
            `✅ Comando *!${commandName}* criado/atualizado com sucesso!`,
            messageId
        );
        return true; // Processado com sucesso
    } catch (error) {
        console.error('Erro ao salvar custom command:', error);
        return false;
    }
};

/**
 * Busca o conteúdo de um comando personalizado
 */
export const getCustomCommand = async (commandName) => {
    await loadCommands();
    return Object.hasOwn(commandsCache,commandName.toLowerCase()) ? commandsCache[commandName.toLowerCase()] : null;
};

/**
 * Lista todos os comandos personalizados
 */
export const listCustomCommands = async () => {
    await loadCommands();
    return Object.keys(commandsCache);
};
