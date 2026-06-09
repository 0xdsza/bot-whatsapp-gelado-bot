import { GoogleGenAI } from '@google/genai';
import { sendReply } from '../services/evolutionApi.js';

let _ai = null;

const getAI = () => {
    if (!_ai) {
        if (!process.env.GOOGLE_API_KEY) {
            throw new Error('GOOGLE_API_KEY não está configurada.');
        }
        _ai = new GoogleGenAI({ apiKey: process.env.GOOGLE_API_KEY });
    }
    return _ai;
};

const chatCommand = async (message, instance) => {
    try {
        const messageContent =
            message.message?.conversation ||
            message.message?.extendedTextMessage?.text ||
            '';

        const userMessage = messageContent.split(' ').slice(1).join(' ').trim();

        if (!userMessage) {
            await sendReply(
                instance,
                message.key.remoteJid,
                'Por favor, digite sua mensagem após o comando !chat\nExemplo: !chat Olá, como você está?',
                message.key.id
            );
            return;
        }

        let ai;
        try {
            ai = getAI();
        } catch {
            await sendReply(
                instance,
                message.key.remoteJid,
                '❌ O comando !chat não está configurado. Contate o administrador.',
                message.key.id
            );
            return;
        }

        const completion = await ai.models.generateContent({
            model: 'gemini-2.0-flash',
            contents: userMessage
        });

        await sendReply(instance, message.key.remoteJid, completion.text, message.key.id);
    } catch (error) {
        console.error('Erro ao processar mensagem:', error);
        await sendReply(
            instance,
            message.key.remoteJid,
            'Desculpe, ocorreu um erro ao processar sua mensagem. Tente novamente.',
            message.key.id
        );
    }
};

export default chatCommand;
