import {quotedMediaSource} from '../services/mediaService.js';
import soundStickerCommand from './soundSticker.js';
import { sendSticker, sendReply, downloadMedia } from '../services/evolutionApi.js';
import { toSticker } from '../services/mediaService.js';
export default async function stickerCommand(message, instance, args = []) {
    if(args[0]?.toLowerCase()==='som') return soundStickerCommand(message,instance);
    try {
        const source=quotedMediaSource(message);
        const media=await downloadMedia(instance,source);
        if (!/^(image|video)\//.test(media.mimetype)) throw new Error('Envie uma imagem ou vídeo.');
        const sticker=await toSticker(media.base64,media.mimetype);
        await sendSticker(instance,message.key.remoteJid,sticker);
    } catch(error) {
        console.error('Falha na figurinha:',error.message);
        const text=error.message.startsWith('Mídia não disponível') || error.message.startsWith('Figurinhas aceitam') ? error.message : 'Não consegui converter. Envie uma foto ou vídeo curto (até 12 MB) com !sticker na legenda.';
        await sendReply(instance,message.key.remoteJid,text,message.key.id);
    }
}
