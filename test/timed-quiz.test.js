import test,{mock} from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';
import {spawnSync} from 'node:child_process';
process.env.BOT_DATA_DIR=await fs.mkdtemp(path.join(os.tmpdir(),'bot-timed-quiz-'));process.env.BOT_NO_LISTEN='true';
const sent=[];const send=async(_i,g,text)=>{sent.push(text);return {key:{id:crypto.randomUUID()}};};
mock.module('../src/services/evolutionApi.js',{namedExports:{sendMessage:send,sendReply:send,sendPoll:send,sendImage:send,sendSticker:send,downloadMedia:async()=>({}),fetchGroups:async()=>[],getGroupMetadata:async()=>({participants:[{jid:'111@s.whatsapp.net',lid:'900111@lid'},{jid:'557381324721@s.whatsapp.net',lid:'170312935182352@lid'}]})}});
const community=await import('../src/services/communityService.js');
const timed=await import('../src/services/timedQuizService.js');
const {communityStore,groupState}=await import('../src/services/communityStore.js');
const {prepareMessageIdentity}=await import('../src/services/messageIdentityService.js');
const {accuracyPenalty}=await import('../src/services/quizScoring.js');
const ops=await import('../src/services/operationsService.js');
const {processMessage}=await import('../src/index.js');
const {promoteQuizAdmin}=await import('../src/services/quizAdminStore.js');
promoteQuizAdmin('557381324721');
const now=Date.parse('2026-12-04T15:00:00Z');
const m=(user='111',group='timed@g.us')=>({key:{id:crypto.randomUUID(),remoteJid:group,participant:user.includes('@')?user:user+'@s.whatsapp.net'},pushName:'Pessoa '+user});
const state=async group=>(await communityStore.read()).groups[group];
test.after(async()=>{mock.restoreAll();await fs.rm(process.env.BOT_DATA_DIR,{recursive:true,force:true});});

test('aguarda o primeiro voto sem prazo e fecha exatamente seis segundos depois',async()=>{
    const group='clock@g.us',message=m('111',group);
    const {round}=await community.startQuiz(message,now,undefined,{timed:true});
    await assert.rejects(community.answerQuiz(message,'A',now+10),/Aguarde/);
    await timed.activateTimedQuiz(group,round.id,{id:'poll',options:community.quizPollOptions(round)},now+3000);
    assert.equal((await state(group)).round.expiresAt,null);
    assert.equal(await timed.settleTimedQuiz(group,now+60000),null,'sem votos não encerra');
    assert.equal(await community.quizPollVote(group,{pollCreationMessageKey:{id:'poll'},vote:{selectedOptions:['inexistente']}},now+60000),null);
    assert.equal((await state(group)).round.expiresAt,null,'voto inválido não inicia o prazo');
    assert.equal((await community.quizPollVote(group,{pollCreationMessageKey:{id:'poll'},vote:{selectedOptions:[community.quizPollOptions(round)[0]]}},now+60000)).letter,'A','enquete ainda aceita votos após espera longa');
    assert.match(community.formatQuestion((await state(group)).round,now+60000),/6 segundos a partir do primeiro voto/);
    await timed.recoverTimedQuizzes();assert.equal((await state(group)).round.status,'open','reinício preserva espera pelo primeiro voto');
    assert.equal(await timed.activateTimedQuiz(group,round.id,null,now+5000),false);
    await community.answerQuiz(message,'ABCD'[round.answer],now+60000);
    let r=(await state(group)).round;assert.equal(r.expiresAt,now+66000);
    assert.deepEqual((await state(group)).scores,{});
    await community.answerQuiz(m('222',group),'A',now+65999);
    assert.equal((await state(group)).round.expiresAt,now+66000,'outros votos não estendem');
    await assert.rejects(community.answerQuiz(m('333',group),'A',now+66000),/6 segundos/);
    assert.equal(await timed.settleTimedQuiz(group,now+65999),null);
    r=await timed.settleTimedQuiz(group,now+66000);assert.equal(r.results.length,2);
    assert.equal(r.results[0].awarded,[4,6,8].find(n=>n===r.results[0].awarded));
});

test('todos os acertos recebem metade sucessiva e erro usa precisão anterior; sem duplicar',async()=>{
    const group='prizes@g.us';
    const {round}=await community.startQuiz(m('111',group),now,{difficulty:'dificil'},{timed:true});
    await timed.activateTimedQuiz(group,round.id,null,now);
    await communityStore.update(s=>{const g=groupState(s,group);g.stats['999@s.whatsapp.net']={name:'Erro',attempts:20,correct:9,byTheme:{}};g.scores['999@s.whatsapp.net']={name:'Erro',points:100,wins:9};});
    for(const [i,user] of ['111','222','333','444','555'].entries())await community.answerQuiz(m(user,group),'ABCD'[round.answer],now+100+i);
    await community.answerQuiz(m('999',group),'ABCD'[(round.answer+1)%4],now+200);
    await communityStore.update(s=>{const stats=s.groups[group].stats['999@s.whatsapp.net'];stats.attempts=100;stats.correct=100;});
    await assert.rejects(community.answerQuiz(m('999',group),'ABCD'[round.answer],now+300),/primeiro voto/);
    const result=await timed.settleTimedQuiz(group,now+10000);
    assert.deepEqual(result.results.filter(r=>r.correct).map(r=>r.awarded),[8,4,2,1,1]);
    const wrong=result.results.find(r=>!r.correct);assert.equal(wrong.lost,5);assert.equal(wrong.accuracyExtra,2);assert.equal(wrong.points,95);
    assert.equal(await timed.settleTimedQuiz(group,now+10001),null);
    const scores=(await state(group)).scores;
    const child=spawnSync(process.execPath,['--input-type=module','-e',`import {settleTimedQuiz} from './src/services/timedQuizService.js';console.log(await settleTimedQuiz('${group}',${now+13000}));`],{env:process.env,encoding:'utf8'});
    assert.equal(child.status,0);assert.match(child.stdout,/null/);assert.deepEqual((await state(group)).scores,scores);
});

test('telefone e LID só têm um primeiro voto e votos removidos/múltiplos não viram tentativas',async()=>{
    const group='one-vote@g.us',phone=m('111',group),lid=m('900111@lid',group);
    await prepareMessageIdentity(lid,'general',{enrich:true});
    const {round}=await community.startQuiz(phone,now,undefined,{timed:true});await timed.activateTimedQuiz(group,round.id,{id:'v',options:community.quizPollOptions(round)},now);
    await community.answerQuiz(phone,'A',now+1);
    await assert.rejects(community.answerQuiz(lid,'B',now+2),/primeiro voto/);
    assert.equal(await community.quizPollVote(group,{pollCreationMessageKey:{id:'v'},vote:{selectedOptions:[]}},now+3),null);
    assert.equal(await community.quizPollVote(group,{pollCreationMessageKey:{id:'v'},vote:{selectedOptions:['A','B']}},now+4),null);
    assert.equal((await state(group)).round.responses.length,1);
});

test('resultado é enviado uma vez, com recuperação e respeito à pausa',async()=>{
    const group='recover@g.us';await ops.rememberGroup(group);
    const {round}=await community.startQuiz(m('111',group),now,undefined,{timed:true});await timed.activateTimedQuiz(group,round.id,null,now);
    await community.answerQuiz(m('111',group),'ABCD'[round.answer],now+10);
    await ops.updateGroup(group,{enabled:false,disabledCommands:[]});let count=0;
    const send=async(_i,g)=>{if(g===group)count++;};await community.runCommunityTimers({now:now+10000,send});assert.equal(count,0);
    await ops.updateGroup(group,{enabled:true,disabledCommands:[]});await community.runCommunityTimers({now:now+11000,send});await community.runCommunityTimers({now:now+12000,send});assert.equal(count,1);
    assert.equal((await state(group)).round.resultDelivery,'sent');
});

test('penalidade por precisão respeita limites, primeira tentativa e degraus de 10%',()=>{
    assert.equal(accuracyPenalty(0,0),0);assert.equal(accuracyPenalty(80,100),0);assert.equal(accuracyPenalty(79,100),1);
    assert.equal(accuracyPenalty(71,100),1);assert.equal(accuracyPenalty(70,100),1);assert.equal(accuracyPenalty(60,100),2);
    assert.equal(accuracyPenalty(50,100),2);assert.equal(accuracyPenalty(40,100),3);assert.equal(accuracyPenalty(30,100),3);
    assert.equal(accuracyPenalty(20,100),4);assert.equal(accuracyPenalty(10,100),4);assert.equal(accuracyPenalty(0,100),5);
    assert.equal(accuracyPenalty(8,10),0);assert.equal(accuracyPenalty(7,10),1);assert.equal(accuracyPenalty(6,10),2);
});

test('temporizador agenda o fechamento aos 6 segundos do primeiro voto, sem esperar o intervalo periódico',async t=>{
    t.mock.timers.enable({apis:['Date','setTimeout'],now});
    let calls=0;timed.installQuizScheduler(async()=>{calls++;});
    try{
        const group='timer@g.us';const {round}=await community.startQuiz(m('111',group),now,undefined,{timed:true});
        await timed.activateTimedQuiz(group,round.id,null,now);
        t.mock.timers.tick(20000);await new Promise(setImmediate);assert.equal(calls,0);
        await community.answerQuiz(m('111',group),'A',Date.now());
        t.mock.timers.tick(5999);await new Promise(setImmediate);assert.equal(calls,0);
        t.mock.timers.tick(1);await new Promise(setImmediate);assert.equal(calls,1);
    }finally{timed.installQuizScheduler(undefined);t.mock.timers.reset();}
});

test('envio interrompido fica incerto e não repete pontuação nem anúncio após reinício',async()=>{
    const group='uncertain@g.us';const {round}=await community.startQuiz(m('111',group),now,undefined,{timed:true});await timed.activateTimedQuiz(group,round.id,null,now);
    await community.answerQuiz(m('111',group),'ABCD'[round.answer],now+1);await timed.settleTimedQuiz(group,now+10000);
    await timed.claimTimedResult(group,round.id);assert.equal(await timed.recoverTimedQuizzes(),1);
    let sends=0;await community.runCommunityTimers({now:now+11000,send:async(_i,g)=>{if(g===group)sends++;}});
    assert.equal(sends,0);assert.equal((await state(group)).round.resultDelivery,'uncertain');
    assert.ok((await state(group)).lastQuizResult.text.includes('QUEM ACERTOU'));
});

test('admin do quiz retoma grupo pausado mesmo com comandos desativados',async()=>{
    const group='admin-resume@g.us';await ops.rememberGroup(group);await ops.updateGroup(group,{enabled:false,disabledCommands:['continuar','pausar']});
    const incoming=(text,user)=>({...m(user,group),message:{conversation:text}});
    await processMessage(incoming('!continuar','170312935182352@lid'),'general');assert.equal(await ops.groupAllows(group),true);
    await processMessage(incoming('!pausar','170312935182352@lid'),'general');assert.equal(await ops.groupAllows(group),false);
    await processMessage(incoming('!continuar','111'),'general');assert.equal(await ops.groupAllows(group),false);
});
