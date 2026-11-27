import { jsonStore } from './storage.js';
import sharp from 'sharp';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const exec = promisify(execFile);
const cache = jsonStore('media-cache.json', { items: {} });
export function inlineMedia(message) {
    const content = message?.message || {};
    const node = content.imageMessage || content.stickerMessage || content.videoMessage || content.documentMessage || content.audioMessage || {};
    const base64 = message?.base64 || content.base64 || node.base64;
    if (!base64) return null;
    if (typeof base64 !== 'string' || base64.length > 28*1024*1024) throw new Error('Mídia excede o limite de 20 MB');
    return { base64: base64.replace(/^data:[^;]+;base64,/,''), mimetype: node.mimetype || (content.stickerMessage ? 'image/webp' : 'image/jpeg'), ...(node.audio ? {audio:node.audio} : {}), ...(node.hasAudio ? {hasAudio:true} : {}) };
}
export async function cacheIncomingMedia(message) {
    const media = inlineMedia(message);
    if (!media || !message.key?.id) return;
    await cache.update(s => {
        s.items[message.key.id] = { ...media, group:message.key.remoteJid, at:Date.now() };
        const entries = Object.entries(s.items).filter(([,v]) => v.at > Date.now()-86400000).sort((a,b)=>b[1].at-a[1].at);
        let size = 0;
        s.items = Object.fromEntries(entries.filter(([,v],i) => { size += v.base64.length; return i<30 && size<60*1024*1024; }));
    });
}
export async function readIncomingMedia(message) {
    const inline=inlineMedia(message);
    if(inline) return inline;
    const cached=(await cache.read()).items[message.key?.id];
    if(cached && cached.group===message.key?.remoteJid && cached.at>Date.now()-86400000) return {base64:cached.base64,mimetype:cached.mimetype,...(cached.audio?{audio:cached.audio}:{}),...(cached.hasAudio?{hasAudio:true}:{})};
    throw new Error('Mídia não disponível. Envie novamente a foto/vídeo com !sticker na legenda; mensagens antigas não ficam disponíveis.');
}
export async function toSticker(base64, mimetype='image/jpeg') {
    const input=Buffer.from(base64.replace(/^data:[^;]+;base64,/,''),'base64');
    if(input.length>12*1024*1024) throw new Error('Figurinhas aceitam mídia de até 12 MB.');
    if(mimetype.startsWith('video/')) {
        const dir=await fs.mkdtemp(path.join(os.tmpdir(),'bot-sticker-'));
        try {
            const source=path.join(dir,'input');const dest=path.join(dir,'sticker.webp');
            await fs.writeFile(source,input);
            await exec('ffmpeg',['-v','error','-i',source,'-t','6','-vf','fps=10,scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000','-c:v','libwebp','-lossless','0','-q:v','55','-loop','0','-an','-y',dest],{timeout:25000,maxBuffer:1024*1024});
            return (await fs.readFile(dest)).toString('base64');
        } finally { await fs.rm(dir,{recursive:true,force:true}); }
    }
    return (await sharp(input,{animated:mimetype==='image/gif',limitInputPixels:40000000}).resize(512,512,{fit:'contain',background:{r:0,g:0,b:0,alpha:0}}).webp({quality:75,effort:3}).toBuffer()).toString('base64');
}

export function webpDuration(buffer) {
    if(buffer.length<12||buffer.toString('ascii',0,4)!=='RIFF'||buffer.toString('ascii',8,12)!=='WEBP')throw new Error('WebP inválido');
    let duration=0;
    for(let at=12;at+8<=buffer.length;){
        const size=buffer.readUInt32LE(at+4);const end=at+8+size;
        if(end>buffer.length)throw new Error('WebP incompleto');
        if(buffer.toString('ascii',at,at+4)==='ANMF'){
            if(size<16)throw new Error('Frame WebP inválido');
            duration+=buffer.readUIntLE(at+20,3);
        }
        at=end+(size%2);
    }
    return duration/1000;
}
export async function toSoundSticker(base64,mimetype) {
    if(!mimetype?.startsWith('video/'))throw new Error('Envie um vídeo com áudio e !stickersom na legenda.');
    const input=Buffer.from(base64.replace(/^data:[^;]+;base64,/,''),'base64');
    if(input.length>12*1024*1024)throw new Error('O vídeo deve ter até 12 MB.');
    const dir=await fs.mkdtemp(path.join(os.tmpdir(),'bot-sound-sticker-'));
    try{
        const source=path.join(dir,'input');const visual=path.join(dir,'sticker.webp');const audio=path.join(dir,'sound.ogg');
        await fs.writeFile(source,input);
        const {stdout}=await exec('ffprobe',['-v','error','-show_streams','-show_format','-of','json',source],{timeout:15000,maxBuffer:1024*1024});
        const probe=JSON.parse(stdout);
        if(!probe.streams?.some(s=>s.codec_type==='audio'))throw new Error('Esse vídeo não tem áudio. Use !sticker para criar a figurinha sem som.');
        const sourceDuration=Number(probe.format?.duration);
        if(!Number.isFinite(sourceDuration)||sourceDuration<=0)throw new Error('Não consegui identificar a duração do vídeo.');
        const clip=Math.min(6,sourceDuration);
        let sticker;
        for(const [fps,quality]of [[10,60],[10,40],[8,25],[6,20]]){
            await exec('ffmpeg',['-v','error','-i',source,'-t',String(clip),'-vf',`fps=${fps},scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000`,'-c:v','libwebp','-lossless','0','-q:v',String(quality),'-loop','0','-an','-y',visual],{timeout:25000,maxBuffer:1024*1024});
            sticker=await fs.readFile(visual);
            if(sticker.length<=500*1024)break;
        }
        if(!sticker||sticker.length>500*1024)throw new Error('Esse vídeo gera uma figurinha muito grande. Envie um trecho mais simples.');
        const seconds=webpDuration(sticker);
        if(!seconds||seconds>10)throw new Error('O vídeo é curto demais ou a animação ficou inválida.');
        await exec('ffmpeg',['-v','error','-i',source,'-vn','-map','0:a:0','-af','aresample=48000:async=1:first_pts=0,apad','-t',String(seconds),'-ac','1','-ar','48000','-c:a','libopus','-b:a','48k','-f','ogg','-y',audio],{timeout:20000,maxBuffer:1024*1024});
        const ogg=await fs.readFile(audio);
        if(ogg.length>512*1024)throw new Error('Áudio grande demais.');
        return {sticker:sticker.toString('base64'),audio:`data:audio/ogg;codecs=opus;base64,${ogg.toString('base64')}`,seconds};
    }finally{await fs.rm(dir,{recursive:true,force:true});}
}

export function quotedMediaSource(message) {
    const context=message.contextInfo?.quotedMessage ? message.contextInfo : message.message?.extendedTextMessage?.contextInfo;
    return context?.quotedMessage ? {key:{remoteJid:message.key.remoteJid,id:context.stanzaId},message:context.quotedMessage} : message;
}
