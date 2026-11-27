import {quotedMediaSource} from '../services/mediaService.js';
import {sendSticker,sendReply,downloadMedia} from '../services/evolutionApi.js';
import {toSoundSticker} from '../services/mediaService.js';
import {groupAllows} from '../services/operationsService.js';
export default async function soundStickerCommand(message,instance){
    if(!(await groupAllows(message.key.remoteJid,'stickersom')))return;
    try{
        const source=quotedMediaSource(message);
        const media=await downloadMedia(instance,source);
        const result=await toSoundSticker(media.base64,media.mimetype);
        await sendSticker(instance,message.key.remoteJid,result.sticker,{audio:result.audio});
    }catch(error){
        console.error('Figurinha com som:',error.message);
        const useful=error.message.startsWith('Envie ')||error.message.startsWith('Esse vídeo')||error.message.startsWith('O vídeo')||error.message.startsWith('Mídia não disponível');
        await sendReply(instance,message.key.remoteJid,useful?error.message:'Não consegui criar a figurinha com som. Envie um vídeo com áudio de até 12 MB. O bot usa até seis segundos.',message.key.id);
    }
}
