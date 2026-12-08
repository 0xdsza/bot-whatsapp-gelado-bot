import test,{mock} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';
process.env.BOT_DATA_DIR=await fs.mkdtemp(path.join(os.tmpdir(),'bot-quiz-admin-'));process.env.BOT_NO_LISTEN='true';
const admin='557381324721',owner='5522991013760',target='111';const sent=[];
const send=async(_instance,group,text)=>{sent.push(text);return {key:{id:crypto.randomUUID()}};};
mock.module('../src/services/evolutionApi.js',{namedExports:{sendReply:send,sendMessage:send,sendImage:send,sendPoll:send,sendSticker:send,downloadMedia:async()=>({}),fetchGroups:async()=>[],getGroupMetadata:async()=>({participants:[
    {jid:admin+'@s.whatsapp.net',lid:'90001@lid'},{jid:owner+'@s.whatsapp.net',lid:'90002@lid'},
    {jid:target+'@s.whatsapp.net',lid:'90003@lid'},{jid:'222@s.whatsapp.net',lid:'90004@lid'}]})}});
const service=await import('../src/services/communityService.js');
const {learningProfile,brazilDay}=await import('../src/services/learningService.js');
const {communityStore,groupState}=await import('../src/services/communityStore.js');
const {prepareMessageIdentity}=await import('../src/services/messageIdentityService.js');
const {isOwner,authorizeCommand}=await import('../src/services/permissions.js');
const {isQuizAdmin}=await import('../src/services/quizAccessService.js');
const {quizWallet,creditQuizUses,debitQuizUses}=await import('../src/services/quizWalletService.js');
const {default:command}=await import('../src/commands/index.js');
const {formatAdminList}=await import('../src/commands/admin.js');
const {promoteQuizAdmin}=await import('../src/services/quizAdminStore.js');
promoteQuizAdmin(admin);
const now=Date.parse('2026-12-04T15:00:00Z');
const m=(phone=admin,group='admin@g.us',id=crypto.randomUUID())=>({key:{remoteJid:group,participant:phone.includes('@')?phone:phone+'@s.whatsapp.net',id},pushName:'Teste'});
test.after(async()=>{mock.restoreAll();await fs.rm(process.env.BOT_DATA_DIR,{recursive:true,force:true});});

test('admin ganha cota do elo +20 e pode usar extras além da cota diária',async()=>{
    const message=m(admin,'quota@g.us');
    assert.equal((await learningProfile(message,now)).quizDailyLimit,25);
    for(let i=0;i<25;i++){await service.startQuiz(message,now+i);await service.stopQuiz(message.key.remoteJid);}
    await assert.rejects(service.startQuiz(message,now+30),/25 de 25/);
    await service.grantQuizUses(message.key.remoteJid,[admin+'@s.whatsapp.net'],100,now);
    assert.equal((await learningProfile(message,now)).quizRemaining,100);
    await service.startQuiz(message,now+31);await service.stopQuiz(message.key.remoteJid);
    assert.equal((await learningProfile(message,now)).quizRemaining,99);
    assert.equal((await learningProfile(message,now+86400000)).quizRemaining,25);
    await communityStore.update(s=>{const g=groupState(s,'elo-admin@g.us');g.scores[admin+'@s.whatsapp.net']={points:151,wins:1,name:'Admin'};});
    const elo=await learningProfile(m(admin,'elo-admin@g.us'),now);assert.equal(elo.quizDailyLimit,elo.elo.dailyLimit+20);
});

test('orçamento de 50 livremente distribuído entre grupos, com deduplicação e persistência',async()=>{
    const grantor=m(),actors=[target+'@s.whatsapp.net'];
    await assert.rejects(service.grantQuizUses('grants1@g.us',actors,51,now,{grantor,requestId:'too-many'}),/50/);
    for(let i=0;i<4;i++)await service.grantQuizUses('grants'+i+'@g.us',actors,10,now,{grantor,requestId:'grant-'+i});
    const results=await Promise.all(Array.from({length:2},(_,i)=>service.grantQuizUses('race'+i+'@g.us',actors,10,now,{grantor,requestId:'race-'+i}).then(()=>true,()=>false)));
    assert.equal(results.filter(Boolean).length,1);
    assert.equal(await service.grantQuizUses('grants0@g.us',actors,10,now,{grantor,requestId:'grant-0'}),10);
    const persisted=JSON.parse(await fs.readFile(path.join(process.env.BOT_DATA_DIR,'community.json'),'utf8'));
    assert.equal(persisted.quizGrants.actors[admin].count,5);
    assert.equal(persisted.quizGrants.actors[admin].used,50);
    assert.equal((await learningProfile(m(),now)).quizGrantRemaining,0);
    await assert.rejects(service.grantQuizUses('another@g.us',actors,1,now,{grantor,requestId:'sixth'}),/restante é 0/);
    assert.equal(await service.grantQuizUses('another@g.us',actors,5,Date.parse('2026-12-05T03:00:00Z'),{grantor,requestId:'tomorrow'}),5);
});

test('telefone/LID confirmado compartilha cargo, cota e concessões; não ganha outros poderes',async()=>{
    const lid=m('90001@lid','lid@g.us');await prepareMessageIdentity(lid,'general',{enrich:true});
    assert.equal(isQuizAdmin(lid),true);assert.equal(isOwner(lid),false);
    assert.equal(await authorizeCommand('ban',lid,'general'),true);
    assert.equal(await authorizeCommand('config',lid,'general'),false);
    for(let i=0;i<25;i++){await service.startQuiz(i%2?lid:m(admin,'lid@g.us'),now+i);await service.stopQuiz('lid@g.us');}
    await assert.rejects(service.startQuiz(lid,now+31),/25 de 25/);
    const fake=m('557381324721@lid');assert.equal(isQuizAdmin(fake),false);
    const nobody=m('222');await assert.rejects(service.grantQuizUses('none@g.us',[target+'@s.whatsapp.net'],1,now,{grantor:nobody,requestId:'bad'}),/permissão/);
});

test('superadmin tem quiz ilimitado no perfil, nas aberturas e no saldo dos jogos',async()=>{
    const message=m(owner,'owner@g.us');
    await communityStore.update(s=>{const g=groupState(s,'owner@g.us');g.quizDaily={date:brazilDay(now),counts:{[owner+'@s.whatsapp.net']:10000}};});
    await service.startQuiz(message,now);await service.stopQuiz('owner@g.us');
    const p=await learningProfile(message,now);assert.equal(p.quizUnlimited,true);assert.equal(p.quizRemaining,Infinity);
    await communityStore.update(s=>{const g=groupState(s,'owner@g.us');debitQuizUses(g,owner+'@s.whatsapp.net',100000);assert.equal(quizWallet(g,owner+'@s.whatsapp.net').available,Infinity);});
    assert.equal(await service.grantQuizUses('owner-grants@g.us',[target+'@s.whatsapp.net'],5000,now,{grantor:message}),5000);
    assert.equal(isOwner(m(admin)),false);
});

test('comando !quiz dar permite admin distribuir o orçamento e não promove outro contato',async()=>{
    const message=m(admin,'command@g.us');message.message={extendedTextMessage:{text:'!quiz dar @pessoa 5',contextInfo:{mentionedJid:[target+'@s.whatsapp.net']}}};
    await command(message,'quiz dar @pessoa 5','general');assert.match(sent.at(-1),/recebeu 5 usos extras/);
    await command({...message,key:{...message.key,id:crypto.randomUUID()}},'quiz dar @pessoa 6','general');assert.match(sent.at(-1),/recebeu 6/);
    await command({...message,key:{...message.key,id:crypto.randomUUID()}},'quiz dar @pessoa 51','general');assert.match(sent.at(-1),/50 usos/);
    const profile=m(admin,'command@g.us');await command(profile,'perfil','general');assert.match(sent.at(-1),/\(\+20 do admin\)/);
    await command(m(owner,'command@g.us'),'perfil','general');assert.match(sent.at(-1),/Superadmin: quiz ilimitado/);
});

test('!admin separa cargos, usa só membros presentes e mantém !adm distinto',async()=>{
    const data={subject:'Grupo *Teste*',owner:'333@s.whatsapp.net',participants:[
        {id:'333@s.whatsapp.net',admin:'superadmin'},
        {id:'444@lid',phoneNumber:'222@s.whatsapp.net',isAdmin:true},
        {jid:admin+'@s.whatsapp.net',lid:'90001@lid'},
        {id:owner+'@s.whatsapp.net'},
        {id:'111@s.whatsapp.net'}]};
    const list=formatAdminList(data);
    assert.doesNotMatch(list.text,/WhatsApp/);
    assert.match(list.text,/🎓 @557381324721/);assert.match(list.text,/👑 @5522991013760/);
    assert.deepEqual(new Set(list.mentions),new Set([admin+'@s.whatsapp.net',owner+'@s.whatsapp.net']));
    assert.ok(!list.mentions.includes('111@s.whatsapp.net'));
    const absent=formatAdminList({participants:[{id:'111@s.whatsapp.net'}]});
    assert.ok(!absent.text.includes('@'+admin));assert.ok(!absent.text.includes('@'+owner));
    assert.throws(()=>formatAdminList({}),/indisponíveis/);
    await command(m(admin,'list@g.us'),'admin','general');assert.match(sent.at(-1),/ADMINISTRAÇÃO DO BOT/);
    assert.match(sent.at(-1),/ADMINS DO QUIZ/);
});

test('admin de quiz bane e desbane usuários comuns, mas não modera superadmin',async()=>{
    const {checkBan}=await import('../src/services/imageRankService.js');
    const message=m(admin,'ban-admin@g.us');message.contextInfo={mentionedJid:[target+'@s.whatsapp.net']};
    await command(message,'ban @pessoa perm teste','general');assert.ok(await checkBan(target));
    await command({...message,key:{...message.key,id:crypto.randomUUID()}},'unban @pessoa','general');assert.equal(await checkBan(target),null);
    await command({...message,key:{...message.key,id:crypto.randomUUID()},contextInfo:{mentionedJid:[owner+'@s.whatsapp.net']}},'ban @pessoa perm teste','general');
    assert.match(sent.at(-1),/superadmin não pode ser banido/);assert.equal(await checkBan(owner),null);
    await command({...message,key:{...message.key,id:crypto.randomUUID()},contextInfo:{mentionedJid:[admin+'@s.whatsapp.net']}},'ban @pessoa perm teste','general');
    assert.match(sent.at(-1),/Apenas o superadmin/);assert.equal(await checkBan(admin),null);
});
