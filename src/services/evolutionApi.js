import axios from 'axios';
import dotenv from 'dotenv';
import { readIncomingMedia, cacheIncomingMedia } from './mediaService.js';
import { publishNotification } from './notificationQueue.js';

dotenv.config();

const EVOLUTION_API_URL = process.env.EVOLUTION_API_URL;
const EVOLUTION_API_KEY = process.env.EVOLUTION_API_KEY;

// Cliente axios configurado
const api = axios.create({
    baseURL: EVOLUTION_API_URL,
    timeout: 15000,
    headers: {
        'Content-Type': 'application/json',
        'apikey': EVOLUTION_API_KEY
    }
});

/**
 * Envia uma mensagem de texto
 */
// direct: envia pela API em vez da fila, quando a ordem em relação a outra mensagem importa.
export const sendMessage = async (instance, remoteJid, text, mentions = [], { direct = false } = {}) => {
    if (!mentions.length && !direct) return publishNotification({ telefone: remoteJid, mensagem: text });
    try {
        const payload = {
            number: remoteJid,
            text: text
        };

        if (mentions && mentions.length > 0) {
            payload.mentioned = mentions;
        }

        const response = await api.post(`/v1/message/sendText/${encodeURIComponent(process.env.EVOLUTION_INSTANCE || "general")}`, payload);
        return response.data;
    } catch (error) {
        console.error('Erro ao enviar mensagem:', error.response?.data || error.message);
        throw error;
    }
};

/**
 * Envia uma resposta (reply) a uma mensagem específica
 */
export const sendReply = async (instance, remoteJid, text, messageId) => {
    // O contrato da fila não oferece citação; a resposta é enviada como texto.
    return publishNotification({ telefone: remoteJid, mensagem: text });
};

/**
 * Envia uma imagem
 */
export const sendImage = async (instance, remoteJid, imageUrl, caption = '') => {
    const response = await api.post(`/v1/message/sendMedia/${encodeURIComponent(process.env.EVOLUTION_INSTANCE || "general")}`, {
        number: remoteJid,
        mediatype: 'image',
        media: /^https?:|^data:/i.test(imageUrl) ? imageUrl : `data:${imageUrl.startsWith('iVBOR') ? 'image/png' : imageUrl.startsWith('R0lGOD') ? 'image/gif' : imageUrl.startsWith('UklGR') ? 'image/webp' : 'image/jpeg'};base64,${imageUrl}`,
        caption
    });
    return response.data;
};

/**
 * Envia um sticker
 */
export const sendSticker = async (instance, remoteJid, stickerData, options = {}) => {
    try {
        const payload = {
            number: remoteJid,
            sticker: /^https?:|^data:/i.test(stickerData) ? stickerData : `data:image/webp;base64,${stickerData}`,
            ...options
        };

        const response = await api.post(`/v1/message/sendSticker/${encodeURIComponent(process.env.EVOLUTION_INSTANCE || "general")}`, payload);
        if (response.data?.key?.id && !/^https?:/i.test(stickerData)) {
            try { await cacheIncomingMedia({key:{id:response.data.key.id,remoteJid},message:{base64:stickerData.replace(/^data:[^;]+;base64,/,''),stickerMessage:{mimetype:'image/webp',...(options.audio?{audio:options.audio,hasAudio:true}:{})}}}); }
            catch(error) { console.error('Falha ao guardar referência da figurinha enviada:',error); }
        }
        return response.data;
    } catch (error) {
        console.error('Erro ao enviar sticker:', JSON.stringify(error.response?.data || error.message, null, 2));
        throw error;
    }
};

/**
 * Pega informações do grupo
 */
export const getGroupMetadata = async (instance, groupJid) => {
    try {
        // Tenta o endpoint findGroupInfos (plural) que é o comum
        const response = await api.get(`/v1/group/findGroupInfos/${encodeURIComponent(process.env.EVOLUTION_INSTANCE || "general")}`, {
            params: { groupJid }
        });
        return response.data;
    } catch (error) {
        console.error('Erro ao buscar metadata do grupo:', error.response?.data || error.message);
        throw error;
    }
};

/**
 * Converte mídia de uma mensagem para Base64
 */
export const downloadMedia = async (instance, messageData, convertToMp4 = false) => {
    return readIncomingMedia(messageData);
};

export default {
    sendMessage,
    sendReply,
    sendImage,
    sendSticker,
    getGroupMetadata,
    downloadMedia
};

export const sendDocument = async (instance, remoteJid, media, fileName, caption = '', prioridade = 5) => {
    return publishNotification({ telefone: remoteJid, media, fileName, caption, prioridade }, true);
};

export async function fetchGroups() {
    const {data} = await api.get(`/v1/group/fetchAllGroups/${encodeURIComponent(process.env.EVOLUTION_INSTANCE || 'general')}`, {params:{getParticipants:'false'}});
    const groups = Array.isArray(data) ? data : data.groups || data.data;
    if (!Array.isArray(groups)) throw new Error('Lista de grupos em formato inesperado');
    return groups;
}

export async function sendPoll(instance,remoteJid,name,values,{hideParticipantName=false,messageVersion}={}) {
    const {data}=await api.post(`/v1/message/sendPoll/${encodeURIComponent(process.env.EVOLUTION_INSTANCE||'general')}`,{number:remoteJid,name,values,selectableCount:1,...(hideParticipantName?{hideParticipantName:true}:{}),...(messageVersion?{messageVersion}:{})});
    return data;
}

export async function sendButtons(instance,remoteJid,description,buttons){
    const {data}=await api.post(`/v1/message/sendButtons/${encodeURIComponent(process.env.EVOLUTION_INSTANCE||'general')}`,{number:remoteJid,description,buttons});
    return data;
}
