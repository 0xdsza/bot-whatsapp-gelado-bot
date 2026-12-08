import test,{mock} from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';
process.env.BOT_DATA_DIR=await fs.mkdtemp(path.join(os.tmpdir(),'quiz-pinned-'));process.env.BOT_NO_LISTEN='true';process.env.BOT_OWNER_IDS='5511666600000';
const phone='5511666600000',jid=phone+'@s.whatsapp.net',lid='960000@lid',sent=[];
const participants=[{jid,lid,name:'Dono'},...Array.from({length:21},(_,i)=>({jid:`55116666001${String(i).padStart(2,'0')}@s.whatsapp.net`,name:'Pessoa '+String(i).padStart(2,'0')}))];
const reply=async(_instance,_group,text)=>{sent.push(text);return {key:{id:crypto.randomUUID()}};};
mock.module('../src/services/evolutionApi.js',{namedExports:{sendReply:reply,sendMessage:reply,sendImage:reply,sendPoll:reply,sendSticker:reply,downloadMedia:async()=>({}),fetchGroups:async()=>[],getGroupMetadata:async()=>({subject:'Grupo',participants})}});
const {communityStore,groupState}=await import('../src/services/communityStore.js');
const {quizRanking}=await import('../src/services/communityService.js');
const {learningProfile}=await import('../src/services/learningService.js');
const {snapshotQuizRanking}=await import('../src/services/quizScoreHistory.js');
const {resetGroupQuizScores}=await import('../src/services/quizScoreResetService.js');
const {presentedQuizRanking}=await import('../src/services/quizPinnedRank.js');
const {buildQuizReport,formatAccuracyReport}=await import('../src/services/quizReportService.js');
const {default:dispatch}=await import('../src/commands/index.js');
const group='pinned@g.us';
const message=(participant=jid,fromMe=false)=>({key:{remoteJid:group,participant,fromMe,id:crypto.randomUUID()},pushName:'Dono',message:{conversation:'!perfil'}});
const pin={actor:'owner',phone,aliases:['owner',jid,lid],name:'Dono'};
const seed=async()=>communityStore.update(s=>{const g=groupState(s,group);g.quizPinnedRank=pin;g.scores={owner:{name:'Dono',points:3049394,wins:53}};g.stats={owner:{name:'Dono',attempts:53,correct:53,byTheme:{Bíblia:{attempts:53,correct:53}}}};for(const [i,p]of participants.slice(1).entries()){g.scores[p.jid]={name:p.name,points:4000000-i*10,wins:20-i};g.stats[p.jid]={name:p.name,attempts:100,correct:99-i};}});
test.after(async()=>{mock.restoreAll();await fs.rm(process.env.BOT_DATA_DIR,{recursive:true,force:true});});

test('posição 0 é adicional aos dez colocados normais e não depende de ter a maior pontuação',async()=>{
 await seed();const list=await quizRanking(group);assert.equal(list.length,11);assert.equal(list[0].position,0);assert.equal(list[0].points,3049394);
 assert.deepEqual(list.slice(1).map(row=>row.position),[1,2,3,4,5,6,7,8,9,10]);assert.equal(list[1].points,4000000);assert.equal(list[1].name,'Pessoa 00');
 await dispatch(message(),'quiz ranking','general');assert.match(sent.at(-1),/👑 0\. Dono/);assert.match(sent.at(-1),/1\. Pessoa 00/);
});

test('precisão destaca 0 acima da classificação normal sem consumir vaga ou duplicar aliases',async()=>{
 const g=(await communityStore.read()).groups[group],before=structuredClone(g);
 const report=buildQuizReport(g,{subject:'Grupo',participants});const owner=report.rows.find(r=>r.key===jid);
 assert.equal(owner.position,0);assert.equal(owner.accuracy,1);assert.equal(owner.correct,53);assert.equal(owner.attempts,53);
 const first=formatAccuracyReport(report),second=formatAccuracyReport(report,'2');
 for(const text of [first,second]){assert.match(text,/👑 0\. \*Dono\* — \*100%\*/);assert.match(text,/53\/53 acertos • ❌ 0 erros/);assert.equal(text.match(/\*Dono\*/g).length,1);}
 assert.match(first,/🥇 \*Pessoa 00\*/);assert.match(second,/11\. \*Pessoa 10\*/);assert.deepEqual(g,before);
});

test('perfil mostra posição zero e pontuação correta por telefone, LID e owner, mesmo sem aliases diários',async()=>{
 for(const m of [message(),message(lid),message(jid,true)]){
  const p=await learningProfile(m);assert.equal(p.position,0);assert.equal(p.score.points,3049394);assert.equal(p.elo.points,3049394);assert.equal(p.stats.correct,p.stats.attempts);
  await dispatch(m,'perfil','general');assert.match(sent.at(-1),/3049394 pts • Posição: 0º/);assert.match(sent.at(-1),/Precisão 100%/);
 }
 const regular=await learningProfile(message(participants[1].jid));assert.equal(regular.position,1);
});

test('pin fica restrito ao grupo configurado e a lista comum mantém posições e formato anteriores',async()=>{
 const other='ordinary@g.us';await communityStore.update(s=>{const g=groupState(s,other);g.scores={[jid]:{name:'Dono',points:3,wins:1},normal:{name:'Normal',points:100,wins:2}};});
 const list=await quizRanking(other);assert.equal(list[0].name,'Normal');assert.equal(list[0].position,undefined);
 assert.deepEqual(presentedQuizRanking({},[{actor:'normal',points:100},{actor:'owner',points:3}]).map(r=>r.position),[1,2]);
});

test('pontos e precisão futuros continuam no registro destacado por telefone e LID',async()=>{
 const {awardQuizPoints,recordQuizAttempt}=await import('../src/services/learningService.js');
 await communityStore.update(s=>{const g=s.groups[group];recordQuizAttempt(g,jid,'Dono',{id:'PIN-ANSWER',category:'Bíblia',questionId:'example'},true);awardQuizPoints(g,jid,'Dono',Date.now(),{difficulty:'Difícil'});});
 const g=(await communityStore.read()).groups[group];assert.equal(g.scores.owner.points,3049402);assert.equal(g.stats.owner.attempts,54);assert.equal(g.stats.owner.correct,54);assert.equal(g.scores[jid],undefined);
 await seed();
});

test('rank anterior preserva o zero; reset explícito continua zerando os pontos sem apagar a preferência',async()=>{
 const g=(await communityStore.read()).groups[group];const archive=snapshotQuizRanking(g.scores,g);assert.equal(archive[0].position,0);assert.equal(archive[1].position,1);
 await resetGroupQuizScores(message(),'general');const after=(await communityStore.read()).groups[group];assert.deepEqual(after.scores,{});assert.equal(after.quizPinnedRank.phone,phone);assert.equal(after.quizScoreResetHistory.at(-1).ranking[0].points,3049394);
 const p=await learningProfile(message());assert.equal(p.position,0);assert.equal(p.score.points,0);assert.equal(p.previousRank.position,0);
 const second=await resetGroupQuizScores(message(),'general');assert.equal(second.empty,true);assert.equal((await communityStore.read()).groups[group].quizScoreResetHistory.length,1);
});
test('resposta de rodada comum usa o registro destacado sem criar pontuação paralela',async()=>{
 await seed();const {startQuiz,answerQuiz}=await import('../src/services/communityService.js');
 const now=Date.now(),{round}=await startQuiz(message(),now,undefined,{unlimited:true});
 const result=await answerQuiz(message(), 'ABCD'[round.answer],now+1);
 assert.equal(result.correct,true);const g=(await communityStore.read()).groups[group];
 assert.equal(g.stats.owner.correct,54);assert.equal(g.scores[jid],undefined);
});
