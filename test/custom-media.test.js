import test,{mock} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
process.env.BOT_DATA_DIR=await fs.mkdtemp(path.join(os.tmpdir(),'bot-custom-sound-'));
process.env.BOT_NO_LISTEN='true';
const media=await import('../src/services/mediaService.js');
const sent=[];
const send=async(...args)=>{sent.push(args);return {key:{id:'custom-response'}};};
mock.module('../src/services/evolutionApi.js',{namedExports:{sendReply:send,sendMessage:send,sendImage:send,sendSticker:send,sendPoll:send,downloadMedia:async(i,m)=>media.readIncomingMedia(m),getGroupMetadata:async()=>({participants:[]}),fetchGroups:async()=>[]}});
const custom=await import('../src/services/customCommandService.js');
const {default:handleCommand}=await import('../src/commands/index.js');
const message={key:{id:'incoming-sound',remoteJid:'custom@g.us',fromMe:true},message:{stickerMessage:{mimetype:'image/webp',hasAudio:true,audio:'data:audio/ogg;base64,T2dnUw=='},base64:'UklGRg=='}};
test.after(async()=>{mock.restoreAll();await fs.rm(process.env.BOT_DATA_DIR,{recursive:true,force:true});});
test('make salva e reenvia a figurinha com seu áudio e persiste após reinício',async()=>{
    custom.startCreation(message,'somteste');
    assert.equal(await custom.handleCreationStep('general',message.key.remoteJid,message,message.key.id),true);
    const saved=await custom.getCustomCommand('somteste');assert.equal(saved.type,'sticker');assert.equal(saved.audio,message.message.stickerMessage.audio);
    await handleCommand({...message,message:{conversation:'!somteste'}},'somteste','general');
    assert.equal(sent.at(-1)[2],message.message.base64);assert.equal(sent.at(-1)[3].audio,message.message.stickerMessage.audio);
    const child=spawnSync(process.execPath,['--input-type=module','-e',"import {getCustomCommand} from './src/services/customCommandService.js'; console.log((await getCustomCommand('somteste')).audio);"],{encoding:'utf8',env:process.env});assert.equal(child.status,0);assert.equal(child.stdout.trim(),saved.audio);
});
test('som incompleto não é salvo como figurinha silenciosa',async()=>{
    custom.startCreation(message,'incompleta');
    const incomplete={...message,message:{stickerMessage:{hasAudio:true},base64:'UklGRg=='}};
    await custom.handleCreationStep('general',message.key.remoteJid,incomplete,message.key.id);
    assert.equal(await custom.getCustomCommand('incompleta'),null);
    assert.match(sent.at(-1)[2],/completa/);
});
test('referência de mídia reconhece contexto de resposta do WhatsMiau',()=>{
    const source=media.quotedMediaSource({key:{remoteJid:'custom@g.us'},message:{conversation:'!sticker'},contextInfo:{stanzaId:'quoted-id',quotedMessage:{videoMessage:{mimetype:'video/mp4'}}}});
    assert.equal(source.key.id,'quoted-id');assert.ok(source.message.videoMessage);
});
