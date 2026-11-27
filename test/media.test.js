import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
process.env.BOT_DATA_DIR=await fs.mkdtemp(path.join(os.tmpdir(),'bot-media-test-'));
const {cacheIncomingMedia,readIncomingMedia,toSticker}=await import('../src/services/mediaService.js');
test.after(async()=>fs.rm(process.env.BOT_DATA_DIR,{recursive:true,force:true}));
test('imagem recebida pelo WhatsMiau fica disponível para responder a uma mídia citada',async()=>{
    const image=await sharp({create:{width:64,height:32,channels:3,background:'red'}}).png().toBuffer();
    const message={key:{id:'media-1',remoteJid:'g@g.us'},message:{imageMessage:{mimetype:'image/png'},base64:image.toString('base64')}};
    await cacheIncomingMedia(message);
    const result=await readIncomingMedia({key:message.key,message:{}});
    assert.equal(result.mimetype,'image/png');assert.deepEqual(Buffer.from(result.base64,'base64'),image);
    await assert.rejects(()=>readIncomingMedia({key:{id:'media-1',remoteJid:'other@g.us'}}),/Mídia não disponível/);
    const sticker=await toSticker(result.base64,result.mimetype);
    const meta=await sharp(Buffer.from(sticker,'base64')).metadata();assert.equal(meta.format,'webp');assert.equal(meta.width,512);assert.equal(meta.height,512);
});
test('vídeo curto gera WebP animado com FFmpeg',async()=>{
    const {execFile}=await import('node:child_process');const {promisify}=await import('node:util');const exec=promisify(execFile);
    const dir=await fs.mkdtemp(path.join(os.tmpdir(),'bot-video-test-'));const file=path.join(dir,'input.mp4');
    try{
        await exec('ffmpeg',['-v','error','-f','lavfi','-i','color=c=red:s=320x240:d=1','-c:v','mpeg4','-y',file],{timeout:15000});
        const output=await toSticker((await fs.readFile(file)).toString('base64'),'video/mp4');
        const meta=await sharp(Buffer.from(output,'base64'),{animated:true}).metadata();
        assert.equal(meta.format,'webp');assert.equal(meta.width,512);assert.ok(meta.pages>1);
    }finally{await fs.rm(dir,{recursive:true,force:true});}
});
test('figurinha com som mantém áudio Opus e duração da animação',async()=>{
    const {execFile}=await import('node:child_process');const {promisify}=await import('node:util');const exec=promisify(execFile);
    const {toSoundSticker,webpDuration}=await import('../src/services/mediaService.js');
    const dir=await fs.mkdtemp(path.join(os.tmpdir(),'bot-sound-test-'));const file=path.join(dir,'input.mp4');
    try{
        await exec('ffmpeg',['-v','error','-f','lavfi','-i','color=c=blue:s=320x240:d=1','-f','lavfi','-i','sine=frequency=440:duration=1','-c:v','mpeg4','-c:a','aac','-shortest','-y',file],{timeout:15000});
        const result=await toSoundSticker((await fs.readFile(file)).toString('base64'),'video/mp4');
        const sticker=Buffer.from(result.sticker,'base64');assert.ok(sticker.length<=500*1024);assert.equal(webpDuration(sticker),result.seconds);
        const ogg=Buffer.from(result.audio.split(',')[1],'base64');assert.equal(ogg.toString('ascii',0,4),'OggS');assert.ok(ogg.includes(Buffer.from('OpusHead')));
        const audioFile=path.join(dir,'sound.ogg');await fs.writeFile(audioFile,ogg);
        const {stdout}=await exec('ffprobe',['-v','error','-show_format','-of','json',audioFile]);const duration=Number(JSON.parse(stdout).format.duration);
        assert.ok(Math.abs(duration-result.seconds)<.15);
        await assert.rejects(()=>toSoundSticker(result.sticker,'image/webp'),/Envie um vídeo/);
    }finally{await fs.rm(dir,{recursive:true,force:true});}
});
