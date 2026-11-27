import test,{mock} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
process.env.BOT_DATA_DIR=await fs.mkdtemp(path.join(os.tmpdir(),'bot-duel-identity-'));
const replies=[];let metadataFails=false;
const members=[{jid:'551111@s.whatsapp.net',lid:'900001@lid'},{jid:'552222@s.whatsapp.net',lid:'900002@lid'},{jid:'553333@s.whatsapp.net',lid:'900003@lid'}];
mock.module('../src/services/evolutionApi.js',{namedExports:{
    getGroupMetadata:async()=>{if(metadataFails)throw Error('offline');return {participants:members};},
    sendReply:async(_i,_g,text)=>replies.push(text),downloadMedia:async()=>{},sendImage:async()=>{}
}});
const cards=await import('../src/services/imageRankService.js');
const handlers=await Promise.all(['duel','parimpar','dueldado','jokenpo'].map(async(name)=>({name,handler:(await import('../src/commands/'+name+'.js')).default})));
const file=path.join(process.env.BOT_DATA_DIR,'imageRank.json');
const read=async()=>JSON.parse(await fs.readFile(file,'utf8'));
const message=(group,participant,mention)=>({key:{remoteJid:group,id:crypto.randomUUID(),participant},contextInfo:{mentionedJid:mention?[mention]:[]}});
test.after(async()=>{mock.restoreAll();await fs.rm(process.env.BOT_DATA_DIR,{recursive:true,force:true});});
test('quatro comandos aceitam a pessoa marcada por LID quando ela responde com telefone',async()=>{
    for(const {name,handler} of handlers){
        const group=name+'@g.us';
        const choices={duel:['cara'],parimpar:['par','impar'],dueldado:['1','2'],jokenpo:['pedra','papel']}[name];
        await handler(message(group,'551111@s.whatsapp.net','900002@lid'),'general',['@pessoa',choices[0],'random','1']);
        assert.match(replies.at(-1),/DUELO INICIADO/,name);
        await handler(message(group,'553333@s.whatsapp.net'),'general',['aceitar',choices[1]]);
        assert.match(replies.at(-1),/não é para você/,name);
        await handler(message(group,'552222:7@s.whatsapp.net'),'general',['aceitar',choices[1]]);
        assert.match(replies.at(-1),/RESULTADO/,name);
        assert.equal((await read()).groups[group].activeDuels[group],undefined);
    }
});
test('menção por telefone e aceite por LID usam o mesmo saldo real do grupo',async t=>{
    t.mock.method(Math,'random',()=>0);
    const group='reverse@g.us';
    await cards.getUserProfile('552222','',group);
    const state=await read();state.groups[group].randomUsage['552222']={date:new Date(Date.now()-3*3600000).toISOString().slice(0,10),count:2};await fs.writeFile(file,JSON.stringify(state));
    assert.equal(await cards.startDuel(group,'900001','552222','cara','random','1'),null);
    const result=await cards.acceptDuel(group,'900002');assert.equal(typeof result,'object');
    const db=await read();assert.equal(db.groups[group].randomUsage['552222'].count,3);
    assert.equal(db.groups[group].randomUsage['900002'],undefined);
});
test('desafio antigo salvo com LID pode ser aceito sem recriar',async()=>{
    const group='legacy-duel@g.us';
    await cards.startDuel(group,'551111','552222','cara','random','1');
    const state=await read();state.groups[group].activeDuels[group].challenged='900002';await fs.writeFile(file,JSON.stringify(state));
    assert.equal(typeof await cards.acceptDuel(group,'552222'),'object');
});
test('bloqueia auto desafio por identificador alternativo e aceite de outro jogo',async()=>{
    const group='safe@g.us';
    assert.match(await cards.startDuel(group,'551111','900001','cara','random','1'),/consigo mesmo/);
    assert.equal(await cards.startDuel(group,'551111','900002','cara','random','1'),null);
    assert.match(await cards.acceptDuel(group,'552222','papel','jokenpo'),/outro jogo/);
    assert.ok((await read()).groups[group].activeDuels[group]);
});
test('falha de consulta não libera terceiros nem apaga o desafio',async()=>{
    metadataFails=true;
    assert.match(await cards.acceptDuel('safe@g.us','553333'),/Não consegui conferir/);
    assert.ok((await read()).groups['safe@g.us'].activeDuels['safe@g.us']);
    metadataFails=false;
    assert.equal(typeof await cards.acceptDuel('safe@g.us','552222'),'object');
});
