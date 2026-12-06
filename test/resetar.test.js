import test,{mock} from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import {spawnSync} from 'node:child_process';
process.env.BOT_DATA_DIR=await fs.mkdtemp(path.join(os.tmpdir(),'bot-resetar-'));process.env.BOT_NO_LISTEN='true';process.env.BOT_OWNER_IDS='5511777700000';
const owner='5511777700000',alice='5511777700001@s.whatsapp.net',bob='5511777700002@s.whatsapp.net',aliceLid='970001@lid',sent=[];
const send=async(_instance,group,text)=>{sent.push({group,text});return {key:{id:crypto.randomUUID()}};};
mock.module('../src/services/evolutionApi.js',{namedExports:{sendReply:send,sendMessage:send,sendImage:send,sendPoll:send,sendSticker:send,downloadMedia:async()=>({}),fetchGroups:async()=>[],getGroupMetadata:async()=>({participants:[{jid:owner+'@s.whatsapp.net',lid:'970000@lid'},{jid:alice,lid:aliceLid},{jid:bob,lid:'970002@lid',isAdmin:true}]})}});
const {resetGroupQuizScores}=await import('../src/services/quizScoreResetService.js');
const {communityStore,groupState}=await import('../src/services/communityStore.js');
const {learningProfile,awardQuizPoints,monthKey}=await import('../src/services/learningService.js');
const {snapshotQuizRanking,previousQuizRank}=await import('../src/services/quizScoreHistory.js');
const {prepareMessageIdentity}=await import('../src/services/messageIdentityService.js');
const {eloFor}=await import('../src/services/quizScoring.js');
const {promoteQuizAdmin}=await import('../src/services/quizAdminStore.js');
const {processMessage}=await import('../src/index.js');const {default:dispatch}=await import('../src/commands/index.js');
const ops=await import('../src/services/operationsService.js');
const now=Date.parse('2026-12-06T18:00:00Z');
const message=(group,user=owner+'@s.whatsapp.net',id=crypto.randomUUID(),text='!resetar')=>({key:{remoteJid:group,participant:user,id,fromMe:false},message:{conversation:text},pushName:'Ana'});
const state=async group=>(await communityStore.read()).groups[group];
const seed=async(group,scores)=>communityStore.update(s=>{const g=groupState(s,group);g.scores=scores;g.seasons[monthKey(now)]={scores:structuredClone(scores),startedAt:now-5000};});
test.after(async()=>{mock.restoreAll();await fs.rm(process.env.BOT_DATA_DIR,{recursive:true,force:true});});

test('snapshot completo com posição, elo congelado e pontos; reset atômico só do grupo solicitado',async()=>{
 const group='snapshot@g.us',scores={
  [alice]:{name:'Ana',points:930,wins:20},[bob]:{name:'Bia',points:450,wins:10},'5511777700003@s.whatsapp.net':{name:'Caio',points:450,wins:12},
 };
 await seed(group,scores);await seed('untouched@g.us',{[alice]:{name:'Ana',points:3000,wins:100}});
 await communityStore.update(s=>{
  const g=s.groups[group];g.stats[alice]={attempts:30,correct:20,byTheme:{Matemática:{attempts:30,correct:20}}};
  g.reviews[alice]={wrongIds:['v11-matematica-001'],round:{status:'open'}};
  g.achievements={keep:{title:'primeiro'}};g.quizDaily={date:'2026-12-06',counts:{[alice]:5},extras:{[alice]:2},extraAliases:{[aliceLid]:alice}};
  g.quizQuestionHistory={keep:{lastAskedAt:now-100,timesAsked:3}};g.recent=['keep'];
  g.seasons['2026-11']={scores:{old:{name:'Antigo',points:123,wins:5}},closedAt:now-100,winners:[{actor:'old',medal:'🥇'}]};
  g.round={id:'active',status:'open',timed:true,phase:'collecting',expiresAt:now+1,responses:[]};g.challenge={status:'playing'};
 });
 const before=await communityStore.read(),result=await resetGroupQuizScores(message(group),'general',now);
 const after=await communityStore.read(),g=after.groups[group],archive=g.quizScoreResetHistory[0];
 assert.equal(result.players,3);assert.equal(result.cancelled,2);assert.deepEqual(g.scores,{});assert.deepEqual(g.seasons['2026-12'].scores,{});
 assert.equal(archive.ranking[0].actor,alice);assert.equal(archive.ranking[0].position,1);assert.equal(archive.ranking[0].points,930);assert.equal(archive.ranking[0].elo.label,'Ouro 3');
 assert.equal(archive.ranking[1].name,'Caio');assert.equal(archive.ranking[2].actor,bob);assert.deepEqual(archive.season.scores,scores);
 assert.equal(archive.accuracy[alice].attempts,30);assert.equal(archive.accuracy[alice].correct,20);assert.deepEqual(g.stats,{});
 for(const key of ['reviews','achievements','quizDaily','quizQuestionHistory','recent'])assert.deepEqual(g[key],before.groups[group][key]);
 assert.deepEqual(g.seasons['2026-11'],before.groups[group].seasons['2026-11']);assert.deepEqual(after.groups['untouched@g.us'],before.groups['untouched@g.us']);
 assert.equal(g.round.status,'cancelled');assert.equal(g.challenge.status,'cancelled');
 const p=await learningProfile(message(group,alice,'PROFILE'),now+1);assert.equal(p.score.points,0);assert.equal(p.elo.label,'Ferro 3');assert.equal(p.position,null);assert.equal(p.previousRank.points,930);assert.equal(p.previousRank.elo.label,'Ouro 3');assert.equal(p.stats,null);
 const disk=JSON.parse(await fs.readFile(path.join(process.env.BOT_DATA_DIR,'community.json'),'utf8'));assert.equal(disk.groups[group].quizScoreResetHistory[0].ranking[0].points,930);
});

test('mesma mensagem é idempotente e reset vazio não sobrescreve o rank anterior',async()=>{
 const group='idempotent@g.us';await seed(group,{[alice]:{name:'Ana',points:450,wins:5}});
 const m=message(group);await resetGroupQuizScores(m,'general',now);
 await communityStore.update(s=>{s.groups[group].scores[alice]={name:'Ana',points:8,wins:1};});
 const repeated=await resetGroupQuizScores(m,'general',now+1);assert.equal(repeated.alreadyDone,true);assert.equal((await state(group)).scores[alice].points,8);assert.equal((await state(group)).quizScoreResetHistory.length,1);
 await resetGroupQuizScores(message(group),'general',now+2);assert.equal((await state(group)).quizScoreResetHistory.length,2);
 await resetGroupQuizScores(message(group),'general',now+3);assert.equal((await state(group)).quizScoreResetHistory.length,2);
 assert.equal((await learningProfile(message(group,alice),now+4)).previousRank.points,8);
});

test('telefone e LID encontram o mesmo arquivo mesmo depois de perder aliases da cota diária',async()=>{
 const group='identity-history@g.us';await seed(group,{[aliceLid]:{name:'Ana',points:700,wins:15}});
 await communityStore.update(s=>{s.groups[group].quizDaily={date:'2026-12-06',counts:{},extraAliases:{[aliceLid]:alice}};});
 await resetGroupQuizScores(message(group),'general',now);
 await communityStore.update(s=>{s.groups[group].quizDaily={date:'2026-12-07',counts:{}};});
 const pn=message(group,alice),lid=message(group,aliceLid);await prepareMessageIdentity(lid,'general',{enrich:true});
 const a=await learningProfile(pn,now+86400000),b=await learningProfile(lid,now+86400000);
 assert.equal(a.previousRank.points,700);assert.equal(b.previousRank.points,700);assert.equal(a.previousRank.elo.label,'Prata 3');
 const stranger=await learningProfile(message(group,'5511777700099@s.whatsapp.net'),now+86400000);assert.equal(stranger.previousRank,null);
});

test('somente superadmin pode resetar: serviços, dispatcher, grupo pausado e LID verificado',async()=>{
 const group='permissions@g.us';await seed(group,{[alice]:{name:'Ana',points:1200,wins:30}});const before=await communityStore.read();
 promoteQuizAdmin('557381324721');
 for(const actor of [alice,bob,'557381324721@s.whatsapp.net']){
  await assert.rejects(resetGroupQuizScores(message(group,actor),'general',now),/superadmin/);
  await dispatch(message(group,actor),'resetar','general');assert.match(sent.at(-1).text,/permissão/);
 }
 assert.deepEqual(await communityStore.read(),before);
 await ops.rememberGroup(group);await ops.updateGroup(group,{enabled:false,disabledCommands:['resetar']});
 await processMessage(message(group,'970000@lid'),'general');assert.match(sent.at(-1).text,/RANKING DO QUIZ REINICIADO/);assert.deepEqual((await state(group)).scores,{});
 assert.equal(await ops.groupAllows(group),false);
});

test('perfil renderiza rank anterior, data e classificação atual sem depender de memória do processo',async()=>{
 const group='profile-history@g.us';await seed(group,{[alice]:{name:'Ana',points:930,wins:20},[bob]:{name:'Bia',points:1200,wins:30}});
 await resetGroupQuizScores(message(group),'general',now);
 await dispatch(message(group,alice,undefined,'!perfil'),'perfil','general');
 const text=sent.at(-1).text;assert.match(text,/Elo: \*Ferro 3\* • 0 pts/);assert.match(text,/Rank anterior/);assert.match(text,/Ouro 3 • 930 pts • Posição: 2º/);assert.match(text,/Salvo em 06\/12\/2026/);
 const child=spawnSync(process.execPath,['--input-type=module','-e',`import {learningProfile} from './src/services/learningService.js';const p=await learningProfile({key:{remoteJid:'${group}',participant:'${alice}'}});console.log(JSON.stringify(p.previousRank));`],{env:process.env,encoding:'utf8'});
 assert.equal(child.status,0,child.stderr);assert.equal(JSON.parse(child.stdout.trim()).points,930);
});

test('reset não roda no import e pontos novos continuam entrando com o histórico preservado',async()=>{
 const group='fresh-points@g.us';await seed(group,{[alice]:{name:'Ana',points:500,wins:10}});
 const child=spawnSync(process.execPath,['--input-type=module','-e',"await import('./src/services/quizScoreResetService.js');"],{env:process.env,encoding:'utf8'});assert.equal(child.status,0,child.stderr);assert.equal((await state(group)).scores[alice].points,500);
 await resetGroupQuizScores(message(group),'general',now);
 await communityStore.update(s=>awardQuizPoints(s.groups[group],alice,'Ana',now+1,{difficulty:'Difícil'}));
 const p=await learningProfile(message(group,alice),now+2);assert.equal(p.score.points,8);assert.equal(p.previousRank.points,500);assert.equal(p.previousRank.elo.label,eloFor(500).label);
});

test('arquivo guarda todos os lugares, incluindo fora do top 10, e não recalcula o elo salvo',()=>{
 const scores=Object.fromEntries(Array.from({length:20},(_,i)=>['player-'+i,{name:'Pessoa '+i,points:1000-i*10,wins:20-i}]));
 const ranking=snapshotQuizRanking(scores);assert.equal(ranking.length,20);assert.equal(ranking.at(-1).position,20);
 ranking[0].elo.label='Elo histórico congelado';
 const g={quizScoreResetHistory:[{id:'history',at:now,ranking,aliases:[]}]};assert.equal(previousQuizRank(g,['player-0']).elo.label,'Elo histórico congelado');
});

test('respostas pendentes do quiz anterior não concedem pontos após resetar',async()=>{
 const {startQuiz,answerQuiz,runCommunityTimers}=await import('../src/services/communityService.js');
 const {activateTimedQuiz}=await import('../src/services/timedQuizService.js');
 const group='pending-answer@g.us';await seed(group,{[alice]:{name:'Ana',points:400,wins:10}});
 const {round}=await startQuiz(message(group,alice),now,undefined,{timed:true,unlimited:true});
 await activateTimedQuiz(group,round.id,undefined,now);
 await answerQuiz(message(group,alice),'ABCD'[round.answer],now+1);
 assert.equal((await state(group)).round.responses.length,1);
 await resetGroupQuizScores(message(group),'general',now+2);
 await runCommunityTimers({now:now+10000,send:async()=>{throw Error('Não deve anunciar uma rodada cancelada');}});
 assert.deepEqual((await state(group)).scores,{});
 assert.equal((await learningProfile(message(group,alice),now+10001)).previousRank.points,400);
});

test('reset vazio também tem recibo e comando fica visível só para superadmin',async()=>{
 const group='empty-receipt@g.us',m=message(group);
 assert.equal((await resetGroupQuizScores(m,'general',now)).empty,true);
 await communityStore.update(s=>awardQuizPoints(s.groups[group],alice,'Ana',now+1,{difficulty:'Difícil'}));
 assert.equal((await resetGroupQuizScores(m,'general',now+2)).alreadyDone,true);
 assert.equal((await state(group)).scores[alice].points,8);
 const {visibleHelpCategories}=await import('../src/commands/help.js');
 assert.ok(visibleHelpCategories({owner:true}).flatMap(c=>c.entries).some(([key])=>key==='resetar'));
 assert.ok(!visibleHelpCategories({admin:true,quizAdmin:true}).flatMap(c=>c.entries).some(([key])=>key==='resetar'));
});
