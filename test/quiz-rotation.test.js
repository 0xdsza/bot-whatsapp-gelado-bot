import test,{mock} from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import {spawnSync} from 'node:child_process';
process.env.BOT_DATA_DIR=await fs.mkdtemp(path.join(os.tmpdir(),'quiz-rotation-'));process.env.BOT_NO_LISTEN='true';
const send=async()=>({key:{id:crypto.randomUUID()}});
mock.module('../src/services/evolutionApi.js',{namedExports:{sendReply:send,sendMessage:send,sendPoll:send,getGroupMetadata:async()=>({participants:[{jid:'111@s.whatsapp.net'},{jid:'222@s.whatsapp.net'}]})}});
const {ensureQuizQuestionHistory,recordQuizQuestionAsked,rotationPriorityPool}=await import('../src/services/quizRotationService.js');
const {quizQuestions}=await import('../src/content/quizQuestions.js');
const {selectLearningQuestion,inviteChallenge,acceptChallenge,answerChallenge,cancelChallenge}=await import('../src/services/learningService.js');
const {startQuiz,stopQuiz}=await import('../src/services/communityService.js');
const {queueStar,openStarRound}=await import('../src/services/starService.js');
const {communityStore,groupState}=await import('../src/services/communityStore.js');
const now=Date.parse('2026-12-05T15:00:00Z');
const m=(group,user='111')=>({key:{id:crypto.randomUUID(),remoteJid:group,participant:user+'@s.whatsapp.net'},pushName:user});
const state=async group=>(await communityStore.read()).groups[group];
const known=at=>({lastAskedAt:at,timesAsked:1});
test.after(async()=>{mock.restoreAll();await fs.rm(process.env.BOT_DATA_DIR,{recursive:true,force:true});});
test('migra IDs do histórico antigo sem inventar datas e não reimporta a lista depois',()=>{
    const g={recent:['a','b','a'],round:{questionId:'b',openedAt:now}};
    const h=ensureQuizQuestionHistory(g);assert.equal(h.a.legacySeen,true);assert.equal(h.a.lastAskedAt,null);assert.equal(h.b.lastAskedAt,now);
    assert.equal(h.a.timesAsked,0);g.recent.push('c');assert.equal(ensureQuizQuestionHistory(g).c,undefined);
    recordQuizQuestionAsked(g,'a',now+1);assert.equal(h.a.lastAskedAt,now+1);assert.equal(h.a.timesAsked,1);
});
test('prioridade estrita para inéditas, depois última utilização mais antiga',()=>{
    const all=[{id:'a'},{id:'b'},{id:'c'}],history={a:known(10),b:known(20)};
    assert.deepEqual(rotationPriorityPool(all,history),[{id:'c'}]);
    history.c=known(30);assert.deepEqual(rotationPriorityPool(all,history),[{id:'a'}]);
    history.a=known(40);assert.deepEqual(rotationPriorityPool(all,history),[{id:'b'}]);
    history.b={lastAskedAt:null,legacySeen:true};assert.deepEqual(rotationPriorityPool(all,history),[{id:'b'}]);
});
test('tema/dificuldade são respeitados e temas esgotados continuam na rotação',()=>{
    const history=Object.fromEntries(quizQuestions.map(q=>[q.id,known(now)]));
    const unseen=quizQuestions.filter(q=>q.category==='Direito Penal');for(const q of unseen)delete history[q.id];
    const q=selectLearningQuestion([], 'Direito Penal',{},()=>0,[],{category:'Direito Penal',count:2},history);
    assert.notEqual(q.category,'Direito Penal');
    const hard=quizQuestions.find(q=>q.category==='Direito Penal'&&q.difficulty==='Difícil');
    for(const q of unseen)history[q.id]=known(now);history[hard.id]=known(1);
    const oldest=selectLearningQuestion([],undefined,{category:'Direito Penal',difficulty:'Difícil'},()=>0,[],undefined,history);
    assert.equal(oldest.id,hard.id);
});
test('sem filtro, o nível espelha o acervo em vez de servir só o que sobrou de difícil',()=>{
    // Grupo já viu quase tudo de Direito Penal; só restam 10 médias e 30 difíceis inéditas.
    const dp=quizQuestions.filter(q=>q.category==='Direito Penal');
    const kept=[...dp.filter(q=>q.difficulty==='Médio').slice(0,10),...dp.filter(q=>q.difficulty==='Difícil').slice(0,30)];
    const history=Object.fromEntries(dp.filter(q=>!kept.includes(q)).map(q=>[q.id,known(now)]));
    let medium=0;
    for(let i=0;i<400;i++){
        const q=selectLearningQuestion([],undefined,{category:'Direito Penal'},undefined,[],undefined,history);
        if(q.difficulty==='Médio')medium++;
    }
    // Sorteio uniforme sobre as 40 inéditas daria ~100 médias; espelhando o acervo (62% médio) daria ~300.
    assert.ok(medium>240,`esperava maioria média, saiu ${medium}/400`);
    assert.ok(medium>400-medium,'a média deve superar a difícil');
});
test('abertura registra timestamp/contagem atomicamente, não duplica rodada aberta e persiste após reinício',async()=>{
    const group='persist@g.us';
    const first=await startQuiz(m(group),now,{theme:'penal'},{unlimited:true});
    assert.deepEqual((await state(group)).quizQuestionHistory[first.round.questionId],{lastAskedAt:now,timesAsked:1,legacySeen:false,lastMode:'quiz'});
    const same=await startQuiz(m(group),now+1,undefined,{unlimited:true});assert.equal(same.existing,true);
    assert.equal((await state(group)).quizQuestionHistory[first.round.questionId].timesAsked,1);
    await stopQuiz(group);
    const second=await startQuiz(m(group),now+2,undefined,{unlimited:true});assert.notEqual(second.round.questionId,first.round.questionId);
    const child=spawnSync(process.execPath,['--input-type=module','-e',`import {communityStore} from './src/services/communityStore.js';console.log(JSON.stringify((await communityStore.read()).groups['${group}'].quizQuestionHistory));`],{env:process.env,encoding:'utf8'});
    assert.equal(child.status,0,child.stderr);assert.equal(JSON.parse(child.stdout.trim())[first.round.questionId].lastAskedAt,now);
    const other=await startQuiz(m('other@g.us'),now,undefined,{unlimited:true});assert.equal(Object.keys((await state('other@g.us')).quizQuestionHistory).length,1);
});
test('esgotamento usa a mais antiga e pergunta recém-adicionada volta à frente, sem apagar histórico',async()=>{
    const group='oldest@g.us',all=quizQuestions.filter(q=>q.category==='Direito Penal');
    await communityStore.update(s=>{const g=groupState(s,group);g.quizQuestionHistoryVersion=1;g.quizQuestionHistory=Object.fromEntries(all.map((q,i)=>[q.id,known(now+i)]));g.recent=all.map(q=>q.id);});
    let result=await startQuiz(m(group),now+10000,{theme:'penal'},{unlimited:true});assert.equal(result.round.questionId,all[0].id);
    assert.equal((await state(group)).quizQuestionHistory[all[0].id].timesAsked,2);await stopQuiz(group);
    result=await startQuiz(m(group),now+10001,undefined,{unlimited:true});assert.equal(result.round.questionId,all[1].id);await stopQuiz(group);
    await communityStore.update(s=>{delete s.groups[group].quizQuestionHistory[all.at(-1).id];});
    result=await startQuiz(m(group),now+10002,undefined,{unlimited:true});assert.equal(result.round.questionId,all.at(-1).id);
    assert.equal(Object.keys((await state(group)).quizQuestionHistory).length,all.length);
});
test('Estrela usa o mesmo histórico e registra a abertura como estrela',async()=>{
    const group='star-rotation@g.us';await queueStar(group,'teste',now);const r=await openStarRound(group,now);
    assert.equal((await state(group)).quizQuestionHistory[r.questionId].lastMode,'star');
    assert.equal((await state(group)).quizQuestionHistory[r.questionId].lastAskedAt,now);
});
test('desafio registra só cada questão aberta, sem marcar as quatro futuras como apresentadas',async()=>{
    const group='challenge-rotation@g.us';await inviteChallenge(m(group),'222@s.whatsapp.net',now);
    await acceptChallenge(m(group,'222'),now+1);let g=await state(group);
    assert.equal(Object.keys(g.quizQuestionHistory).length,1);const first=g.challenge.round.questionId;
    const answer='ABCD'[g.challenge.round.answer];await answerChallenge(m(group),answer,now+2);await answerChallenge(m(group,'222'),answer,now+3);
    g=await state(group);assert.equal(Object.keys(g.quizQuestionHistory).length,2);assert.equal(g.quizQuestionHistory[first].lastAskedAt,now+1);
    assert.equal(g.quizQuestionHistory[g.challenge.round.questionId].lastAskedAt,now+3);await cancelChallenge(m(group),now+4);
    assert.equal(Object.keys((await state(group)).quizQuestionHistory).length,2);
});
test('percorre todos os temas disponíveis antes de repetir e não repete perguntas inéditas',()=>{
    const history={},categories=new Set(quizQuestions.map(q=>q.category));
    const chosen=[];
    for(let i=0;i<categories.size*3;i++){
        const q=selectLearningQuestion([],chosen.at(-1)?.category,{},()=>0,[],undefined,history);
        assert.ok(!history[q.id]);
        history[q.id]=known(now+i);chosen.push(q);
        if(i>=categories.size-1)assert.equal(new Set(chosen.slice(-categories.size).map(q=>q.category)).size,categories.size);
    }
});

test('tema sem inéditas volta pelo histórico mais antigo sem ser excluído do rodízio',()=>{
 const history=Object.fromEntries(quizQuestions.map(q=>[q.id,known(now)]));
 const old=quizQuestions.filter(q=>q.category==='Cultura');
 for(const q of old)history[q.id]=known(1);
 const unseen=quizQuestions.find(q=>q.category==='Bíblia');delete history[unseen.id];
 const first=selectLearningQuestion([],undefined,{},()=>0,[],undefined,history);
 // Bíblia nunca utilizada no registro escolhido pode competir; ambos os temas serão servidos antes dos recentes.
 assert.ok(['Cultura','Bíblia'].includes(first.category));
 const repeated=selectLearningQuestion([],undefined,{category:'Cultura'},()=>0,[],undefined,history);
 assert.equal(repeated.category,'Cultura');assert.equal(history[repeated.id].lastAskedAt,1);
});
