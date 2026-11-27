import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
process.env.BOT_DATA_DIR=await fs.mkdtemp(path.join(os.tmpdir(),'bot-transport-test-'));
const requests=[];
const server=http.createServer(async(req,res)=>{let body='';for await(const chunk of req)body+=chunk;requests.push({path:req.url,body:JSON.parse(body)});res.setHeader('Content-Type','application/json');res.end('{"key":{"id":"test-only"}}');});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
process.env.EVOLUTION_API_URL=`http://127.0.0.1:${server.address().port}`;
process.env.EVOLUTION_INSTANCE='general';
const {sendSticker,sendPoll}=await import('../src/services/evolutionApi.js');
test.after(async()=>{await new Promise(resolve=>server.close(resolve));await fs.rm(process.env.BOT_DATA_DIR,{recursive:true,force:true});});
test('figurinha com som envia WebP e áudio juntos para a mesma instância',async()=>{
    const audio='data:audio/ogg;codecs=opus;base64,T2dnUw==';
    await sendSticker('ignored','test@g.us','UklGRg==',{audio});
    const {path,body}=requests[0];assert.equal(path,'/v1/message/sendSticker/general');assert.equal(body.sticker,'data:image/webp;base64,UklGRg==');assert.equal(body.audio,audio);assert.equal(body.number,'test@g.us');
});

test('enquete usa rota nativa e as opções do WhatsMiau',async()=>{
    await sendPoll('ignored','test@g.us','Escolha',['A','B']);
    const request=requests.at(-1);assert.equal(request.path,'/v1/message/sendPoll/general');assert.deepEqual(request.body,{number:'test@g.us',name:'Escolha',values:['A','B'],selectableCount:1});
});
