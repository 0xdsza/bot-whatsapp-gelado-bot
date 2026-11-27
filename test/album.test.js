import test,{mock} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
process.env.BOT_DATA_DIR=await fs.mkdtemp(path.join(os.tmpdir(),'bot-album-'));
let failingSend=false;
mock.module('../src/services/evolutionApi.js',{namedExports:{getGroupMetadata:async()=>({participants:[{jid:'111@s.whatsapp.net',lid:'9001@lid'},{jid:'222@s.whatsapp.net',lid:'9002@lid'},{jid:'333@s.whatsapp.net',lid:'9003@lid'}]}),sendReply:async()=>{},sendImage:async()=>{if(failingSend)throw Error('transport');return {key:{id:crypto.randomUUID()}};},downloadMedia:async()=>{}}});
const cards=await import('../src/services/imageRankService.js');
const file=path.join(process.env.BOT_DATA_DIR,'imageRank.json');
const A='aaaaaaaa-1111-4111-8111-111111111111',B='bbbbbbbb-2222-4222-8222-222222222222';
const read=async()=>JSON.parse(await fs.readFile(file,'utf8'));
async function seed(group){let state;try{state=await read();}catch{state={version:2,groups:{},bannedUsers:{}};}
    state.groups[group]={images:[{id:A,name:'A',base64:'QQ==',score:0},{id:B,name:'B',base64:'Qg==',score:0}],collections:{111:{[A]:1},222:{[B]:1},333:{[A]:1}},trades:{}};await fs.writeFile(file,JSON.stringify(state));}
test.after(async()=>{mock.restoreAll();await fs.rm(process.env.BOT_DATA_DIR,{recursive:true,force:true});});
test('random entrega um exemplar, raridade é estável e falha de envio não cria carta',async t=>{
    const group='drops@g.us';await seed(group);t.mock.method(Math,'random',()=>0);
    await cards.sendRandomImage('general',group,'111');let album=await cards.getAlbum('111',1,group);assert.equal(album.total,2);assert.equal(album.cards[0].quantity,2);assert.equal(album.cards[0].rarity,cards.cardRarity(A));
    failingSend=true;await assert.rejects(cards.sendRandomImage('general',group,'111'),/transport/);failingSend=false;
    album=await cards.getAlbum('111',1,group);assert.equal(album.total,2);
    assert.equal((await cards.getAlbum('111',1,'other@g.us')).total,0);
    await assert.rejects(cards.viewAlbumCard('general',group,'111','bbbbbbbb'),/não está no seu álbum/);
});
test('somente o destinatário aceita e dois aceites simultâneos não duplicam cartas',async()=>{
    const group='trade@g.us';await seed(group);const proposal=await cards.proposeTrade(group,'111','9002','aaaaaaaa','bbbbbbbb');
    await assert.rejects(cards.acceptTrade(group,'333',proposal.id.slice(0,8)),/Só a pessoa/);
    const results=await Promise.allSettled([cards.acceptTrade(group,'222',proposal.id),cards.acceptTrade(group,'9002',proposal.id)]);assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
    const g=(await read()).groups[group];assert.equal(g.collections['111'][A],0);assert.equal(g.collections['111'][B],1);assert.equal(g.collections['222'][A],1);assert.equal(g.collections['222'][B],0);assert.equal(g.collections['333'][A],1);
    await assert.rejects(cards.acceptTrade('other@g.us','222',proposal.id),/Troca não encontrada/);
});
test('troca expirada ou sem uma das cartas não transfere parcialmente',async()=>{
    const group='stale@g.us';await seed(group);const now=Date.now();const expired=await cards.proposeTrade(group,'111','222','aaaaaaaa','bbbbbbbb',now);
    await assert.rejects(cards.acceptTrade(group,'222',expired.id,now+600001),/expirou/);
    const p1=await cards.proposeTrade(group,'111','222','aaaaaaaa','bbbbbbbb',now+700000);
    const p2=await cards.proposeTrade(group,'111','222','aaaaaaaa','bbbbbbbb',now+700001);
    await cards.acceptTrade(group,'222',p1.id,now+700002);
    const before=JSON.stringify((await read()).groups[group].collections);
    await assert.rejects(cards.acceptTrade(group,'222',p2.id,now+700003),/não está mais disponível/);
    assert.equal(JSON.stringify((await read()).groups[group].collections),before);
});
test('cancelamento e saldo dos duelos permanecem no grupo',async t=>{
    const group='cancel@g.us';await seed(group);const p=await cards.proposeTrade(group,'111','222','aaaaaaaa','bbbbbbbb');
    await assert.rejects(cards.cancelTrade(group,'333',p.id),/Só os participantes/);await cards.cancelTrade(group,'111',p.id);
    await assert.rejects(cards.acceptTrade(group,'222',p.id),/encerrada/);
    t.mock.method(Math,'random',()=>0);assert.equal(await cards.startDuel(group,'111','222','cara','random','1'),null);await cards.acceptDuel(group,'222');
    const g=(await read()).groups[group];assert.equal(g.duelStats['111'].wins,1);assert.equal(g.duelStats['222'].losses,1);
    assert.equal((await cards.getAlbum('111',1,group)).total,1);
});
