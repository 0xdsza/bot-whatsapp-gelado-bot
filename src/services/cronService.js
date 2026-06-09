import { sendReply, sendMessage, sendSticker, downloadMedia } from './evolutionApi.js';

const SETUP_TTL_MS = 10 * 60 * 1000; // 10 minutes

// { remoteJid: { minutes, expiresAt } }
const activeCronSetups = {};

// Track all scheduled timers for graceful shutdown
const scheduledTimers = new Set();

const scheduleTimeout = (fn, ms) => {
    const id = setTimeout(() => {
        scheduledTimers.delete(id);
        fn();
    }, ms);
    scheduledTimers.add(id);
    return id;
};

export const cancelAllTimers = () => {
    for (const id of scheduledTimers) {
        clearTimeout(id);
    }
    scheduledTimers.clear();
    console.log('[cronService] All scheduled timers cancelled.');
};

export const startCronSetup = (remoteJid, minutes) => {
    activeCronSetups[remoteJid] = { minutes, expiresAt: Date.now() + SETUP_TTL_MS };
};

export const handleCronStep = async (instance, remoteJid, message, messageId) => {
    const setupData = activeCronSetups[remoteJid];

    if (!setupData) return false;

    if (setupData.expiresAt < Date.now()) {
        delete activeCronSetups[remoteJid];
        return false;
    }

    try {
        const isSticker = message.message?.stickerMessage;
        let contentData;

        if (isSticker) {
            try {
                const mediaData = await downloadMedia(instance, message);
                if (!mediaData?.base64) throw new Error('Falha ao baixar sticker');
                contentData = { type: 'sticker', content: mediaData.base64 };
            } catch (err) {
                console.error('Error downloading sticker for cron:', err);
                await sendReply(instance, remoteJid, '❌ Erro ao processar o sticker. Tente novamente.', messageId);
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
            contentData = { type: 'text', content: textContent };
        }

        const { minutes } = setupData;
        const msDelay = minutes * 60 * 1000;

        await sendReply(
            instance,
            remoteJid,
            `⏰ Agendado! Sua mensagem será enviada em ${minutes} minuto(s).`,
            messageId
        );

        scheduleTimeout(async () => {
            try {
                if (contentData.type === 'sticker') {
                    await sendSticker(instance, remoteJid, contentData.content);
                } else {
                    await sendMessage(instance, remoteJid, contentData.content);
                }
            } catch (error) {
                console.error('Error executing cron job:', error);
            }
        }, msDelay);

        delete activeCronSetups[remoteJid];
        return true;
    } catch (error) {
        console.error('Error handling cron step:', error);
        delete activeCronSetups[remoteJid];
        return false;
    }
};
