import test,{mock} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
process.env.BOT_DATA_DIR=await fs.mkdtemp(path.join(os.tmpdir(),'bot-card-groups-'));
const sent=[];let seq=0;
mock.module('../src/services/evolutionApi.js',{namedExports:{getGroupMetadata:async()=>({participants:[]}),
    sendReply:async()=>{},
    downloadMedia:async()=>({base64:'dGVzdA=='}),
    sendImage:async(instance,group,media,caption)=>{await new Promise(r=>setTimeout(r,2));const id='image-'+(++seq);sent.push({id,group,media,caption});return {key:{id}};}
}});
const cards=await import('../src/services/imageRankService.js');
const file=path.join(process.env.BOT_DATA_DIR,'imageRank.json');
const read=async()=>JSON.parse(await fs.readFile(file,'utf8'));
const register=async(group,name)=>{
    const m={key:{remoteJid:group,participant:'111@s.whatsapp.net',id:name},message:{imageMessage:{caption:name}}};
    cards.startImageRegistration(m);
    assert.equal(await cards.handleImageRegistrationStep('general',group,m,name),true);
};
const react=(group,id,emoji='❤️',user='111')=>cards.handleReaction({key:{remoteJid:group,participant:user+'@s.whatsapp.net'},message:{reaction:{key:{id},text:emoji}}},'general');
test.after(async()=>{mock.restoreAll();await fs.rm(process.env.BOT_DATA_DIR,{recursive:true,force:true});});
test('migração preserva cartas só na origem e arquiva os dados globais sem copiar saldos',async()=>{
    const legacy={images:[{id:'old-a',sender:'a@g.us',name:'Antiga A',score:8,base64:'QQ=='},{id:'old-b',sender:'b@g.us',name:'Antiga B',score:2,base64:'Qg=='},{id:'unassigned',name:'Sem origem',score:1}],randomUsage:{111:{date:'2026-11-27',count:10}},messageMap:{old:'old-a'},bannedUsers:{bad:{reason:'teste',until:null}}};
    await fs.writeFile(file,JSON.stringify(legacy));
    const [a,b,c]=await Promise.all(['a@g.us','b@g.us','c@g.us'].map(g=>cards.getLeaderboard(g)));
    assert.equal(a.topImage.id,'old-a');assert.equal(a.topImage.score,8);
    assert.equal(b.topImage.id,'old-b');assert.equal(c.topImage,null);
    const state=await read();assert.equal(state.version,2);assert.deepEqual(state.legacy,legacy);
    assert.deepEqual(state.groups['a@g.us'].randomUsage,{});
    assert.deepEqual(state.groups['a@g.us'].messageMap,{});
    assert.equal((await cards.checkBan('bad')).reason,'teste');
    await cards.getLeaderboard('a@g.us');
    assert.equal((await read()).groups['a@g.us'].images.length,1);
});
test('cadastro, ranking, carta e votos ficam separados mesmo com mensagens concorrentes',async()=>{
    await Promise.all([register('new-a@g.us','Carta A'),register('new-b@g.us','Carta B')]);
    const a=await cards.getLeaderboard('new-a@g.us'),b=await cards.getLeaderboard('new-b@g.us');
    assert.equal(a.topImage.name,'Carta A');assert.equal(b.topImage.name,'Carta B');
    await Promise.all([cards.sendRandomImage('general','new-a@g.us','111'),cards.sendRandomImage('general','new-b@g.us','111')]);
    const msgA=sent.find(s=>s.group==='new-a@g.us'),msgB=sent.find(s=>s.group==='new-b@g.us');
    await react('new-b@g.us',msgA.id);
    await Promise.all([react('new-a@g.us',msgA.id),react('new-b@g.us',msgB.id)]);
    assert.equal((await cards.getLeaderboard('new-a@g.us')).topImage.score,1);
    assert.equal((await cards.getLeaderboard('new-b@g.us')).topImage.score,1);
    await react('new-a@g.us',msgA.id,'');
    assert.equal((await cards.getLeaderboard('new-a@g.us')).topImage.score,0);
    assert.equal((await cards.getLeaderboard('new-b@g.us')).topImage.score,1);
    await cards.sendImageCard('general','new-a@g.us','1');
    assert.match(sent.at(-1).caption,/Carta A/);
    assert.equal((await read()).groups['new-a@g.us'].randomUsage['111'].count,1);
});
test('limites exatos de cinco random e três reações são por pessoa e grupo',async()=>{
    await Promise.all([register('limits-a@g.us','A'),register('limits-b@g.us','B')]);
    const results=await Promise.all(Array.from({length:6},()=>cards.sendRandomImage('general','limits-a@g.us','111')));
    assert.match(results[5],/limite de 5/);
    const messages=sent.filter(s=>s.group==='limits-a@g.us');assert.equal(messages.length,5);
    await Promise.all(messages.slice(0,4).map(m=>react('limits-a@g.us',m.id)));
    const state=await read();
    assert.equal(state.groups['limits-a@g.us'].reactionUsage['111'].count,3);
    assert.equal(state.groups['limits-a@g.us'].images[0].score,3);
    assert.match(await cards.getUserProfile('111','','limits-a@g.us'),/!random: 0\/5 restantes/);
    assert.match(await cards.getUserProfile('111','','limits-a@g.us'),/Reações: 0\/3 restantes/);
    assert.match(await cards.getUserProfile('111','','limits-b@g.us'),/!random: 5\/5 restantes/);
    await cards.sendRandomImage('general','limits-b@g.us','111');
    await react('limits-b@g.us',sent.at(-1).id);
    assert.equal((await read()).groups['limits-b@g.us'].reactionUsage['111'].count,1);
    assert.equal(await cards.sendRandomImage('general','empty@g.us','111'),'Nenhuma imagem cadastrada.');
    assert.match(await cards.getUserProfile('111','','empty@g.us'),/!random: 5\/5 restantes/);
});
test('jogos, presentes, apostas e reset mexem só no saldo do grupo atual',async()=>{
    await register('games-a@g.us','A');await register('games-b@g.us','B');
    await cards.sendRandomImage('general','games-a@g.us','222');
    await cards.sendRandomImage('general','games-b@g.us','222');
    await cards.playLuckyBox('111','games-a@g.us');
    assert.match(await cards.playLuckyBox('111','games-a@g.us'),/já abriu/);
    assert.match(await cards.getUserProfile('111','','games-b@g.us'),/✅ Disponível — !caixa/);
    assert.equal(await cards.giftToUser('111','222','games-a@g.us'),null);
    assert.equal((await read()).groups['games-a@g.us'].randomUsage['222'].count,0);
    assert.equal((await read()).groups['games-b@g.us'].randomUsage['222'].count,1);
    assert.match(await cards.startDuel('games-a@g.us','222','333','cara','random','6'),/máxima.*5/);
    assert.match(await cards.startDuel('games-a@g.us','222','333','cara','reacao','4'),/máxima.*3/);
    assert.equal(await cards.startDuel('games-a@g.us','222','333','cara','random','1'),null);
    assert.match(await cards.acceptDuel('games-b@g.us','333'),/Não há duelo/);
    assert.equal(typeof await cards.acceptDuel('games-a@g.us','333'),'object');
    await cards.clearAllUsage('games-a@g.us');
    const state=await read();
    assert.deepEqual(state.groups['games-a@g.us'].randomUsage,{});
    assert.equal(state.groups['games-b@g.us'].randomUsage['222'].count,1);
    assert.equal(state.groups['games-a@g.us'].images.length,1);
});
test('uma chamada sem grupo falha sem acessar um saldo global',async()=>{
    await assert.rejects(cards.getUserProfile('111'),/Grupo obrigatório/);
    await assert.rejects(cards.playLuckyBox('111'),/Grupo obrigatório/);
});
test('reabre os saldos separados após reiniciar o processo',async()=>{
    const {spawnSync}=await import('node:child_process');
    const child=spawnSync(process.execPath,['--input-type=module','-e',"import {getUserProfile} from './src/services/imageRankService.js'; console.log(await getUserProfile('111','','limits-a@g.us')); console.log('---'); console.log(await getUserProfile('111','','limits-b@g.us'));"],{encoding:'utf8',env:process.env});
    assert.equal(child.status,0,child.stderr);
    const [a,b]=child.stdout.split('---');
    assert.match(a,/!random: 0\/5 restantes/);assert.match(a,/Reações: 0\/3 restantes/);
    assert.match(b,/!random: 4\/5 restantes/);assert.match(b,/Reações: 2\/3 restantes/);
});
