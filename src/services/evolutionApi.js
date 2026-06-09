import axios from 'axios';

const API_TIMEOUT = 30_000;
const MAX_RETRIES = 3;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let _api = null;

const getApi = () => {
    if (!_api) {
        _api = axios.create({
            baseURL: process.env.EVOLUTION_API_URL,
            timeout: API_TIMEOUT,
            headers: {
                'Content-Type': 'application/json',
                'apikey': process.env.EVOLUTION_API_KEY
            }
        });
    }
    return _api;
};

const withRetry = async (fn) => {
    let lastError;
    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
        try {
            return await fn();
        } catch (err) {
            lastError = err;
            const isNetworkError = !err.response;
            if (!isNetworkError || attempt >= MAX_RETRIES) throw err;
            await sleep(2 ** attempt * 1000);
        }
    }
    throw lastError;
};

export const sendMessage = async (instance, remoteJid, text, mentions = []) => {
    try {
        const payload = { number: remoteJid, text };
        if (mentions.length > 0) payload.mentioned = mentions;
        const response = await withRetry(() => getApi().post(`/message/sendText/${instance}`, payload));
        return response.data;
    } catch (error) {
        console.error('Erro ao enviar mensagem:', error.response?.data || error.message);
        throw error;
    }
};

export const sendReply = async (instance, remoteJid, text, messageId) => {
    try {
        const response = await withRetry(() =>
            getApi().post(`/message/sendText/${instance}`, {
                number: remoteJid,
                text,
                quoted: { key: { remoteJid, fromMe: false, id: messageId } }
            })
        );
        return response.data;
    } catch (error) {
        console.error('Erro ao enviar reply:', error.response?.data || error.message);
        throw error;
    }
};

export const sendImage = async (instance, remoteJid, imageUrl, caption = '') => {
    try {
        const response = await withRetry(() =>
            getApi().post(`/message/sendMedia/${instance}`, {
                number: remoteJid,
                mediatype: 'image',
                media: imageUrl,
                caption
            })
        );
        return response.data;
    } catch (error) {
        console.error('Erro ao enviar imagem:', error.response?.data || error.message);
        throw error;
    }
};

export const sendSticker = async (instance, remoteJid, stickerData, options = {}) => {
    try {
        const response = await withRetry(() =>
            getApi().post(`/message/sendSticker/${instance}`, {
                number: remoteJid,
                sticker: stickerData,
                ...options
            })
        );
        return response.data;
    } catch (error) {
        console.error('Erro ao enviar sticker:', JSON.stringify(error.response?.data || error.message, null, 2));
        throw error;
    }
};

export const getGroupMetadata = async (instance, groupJid) => {
    try {
        const response = await withRetry(() =>
            getApi().get(`/group/findGroupInfos/${instance}`, { params: { groupJid } })
        );
        return response.data;
    } catch (error) {
        console.error('Erro ao buscar metadata do grupo:', error.response?.data || error.message);
        throw error;
    }
};

export const downloadMedia = async (instance, messageData, convertToMp4 = false) => {
    try {
        const response = await withRetry(() =>
            getApi().post(`/chat/getBase64FromMediaMessage/${instance}`, {
                message: messageData,
                convertToMp4
            })
        );
        return response.data;
    } catch (error) {
        console.error('Erro ao converter mídia:', error.response?.data || error.message);
        throw error;
    }
};

export default { sendMessage, sendReply, sendImage, sendSticker, getGroupMetadata, downloadMedia };
