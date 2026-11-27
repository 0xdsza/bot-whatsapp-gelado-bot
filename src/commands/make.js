import { sendReply } from '../services/evolutionApi.js';
import { quotedMediaSource } from '../services/mediaService.js';
import { commands } from './index.js';
import { startCreation, getCustomCommand, handleCreationStep } from '../services/customCommandService.js';

const makeCommand = async (message, instance) => {
    try {
        const messageContent = message.message?.conversation || 
                              message.message?.extendedTextMessage?.text || '';
        
        const args = messageContent.trim().split(/\s+/);
        const commandName = args[1]?.toLowerCase();

        if (!commandName || !/^[a-z0-9_-]{1,30}$/.test(commandName) || ['__proto__','constructor','prototype'].includes(commandName)) {
            await sendReply(
                instance,
                message.key.remoteJid,
                '⚠️ Uso correto: !make <nome_do_comando>\nExemplo: !make morf',
                message.key.id
            );
            return;
        }

        if (Object.hasOwn(commands,commandName)) {
            await sendReply(instance,message.key.remoteJid,'Esse nome já é um comando do bot. Escolha outro nome.',message.key.id);return;
        }
        // Verifica se já existe
        const existing = await getCustomCommand(commandName);
        
        // Inicia o estado de criação
        startCreation(message, commandName);
        const quoted=quotedMediaSource(message);
        if (quoted !== message && quoted.message?.stickerMessage) {
            await handleCreationStep(instance,message.key.remoteJid,{...message,key:{...message.key,id:quoted.key.id},message:quoted.message},message.key.id);
            return;
        }

        const msg = existing 
            ? `O comando !${commandName} já existe. Envie a nova resposta para sobrescrevê-lo.`
            : `Ok! Agora envie o texto ou a figurinha (inclusive com som) que o bot deve responder quando alguém digitar !${commandName}.`;

        await sendReply(
            instance,
            message.key.remoteJid,
            msg,
            message.key.id
        );

    } catch (error) {
        console.error('Erro no make command:', error);
    }
};

export default makeCommand;
