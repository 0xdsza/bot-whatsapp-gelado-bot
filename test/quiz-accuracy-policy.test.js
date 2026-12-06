import test,{mock} from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import {spawnSync} from 'node:child_process';
process.env.BOT_DATA_DIR=await fs.mkdtemp(path.join(os.tmpdir(),'quiz-accuracy-'));process.env.BOT_NO_LISTEN='true';
const owner='5511999999999',ordinary='111',lid='900001@lid';
process.env.QUIZ_ACCURACY_SURCHARGE_EXEMPT_JIDS=owner+'@s.whatsapp.net';
const send=async()=>({key:{id:crypto.randomUUID()}});
mock.module('../src/services/evolutionApi.js',{namedExports:{sendMessage:send,sendReply:send,sendPoll:send,getGroupMetadata:async()=>({participants:[{jid:owner+'@s.whatsapp.net',lid},{jid:ordinary+'@s.whatsapp.net'}]})}});
const {appliedAccuracyPenalty}=await import('../src/services/quizAccuracyPolicy.js');
const {accuracyPenalty,quizPenalty}=await import('../src/services/quizScoring.js');
const {communityStore,groupState}=await import('../src/services/communityStore.js');
const {startQuiz,answerQuiz}=await import('../src/services/communityService.js');
const {activateTimedQuiz,settleTimedQuiz}=await import('../src/services/timedQuizService.js');
const {inviteChallenge,acceptChallenge,answerChallenge}=await import('../src/services/learningService.js');
const {prepareMessageIdentity}=await import('../src/services/messageIdentityService.js');
const {updateNotes}=await import('../src/commands/update.js');
const now=Date.parse('2026-12-06T15:00:00Z');
const m=(group,user=ordinary)=>({key:{id:crypto.randomUUID(),remoteJid:group,participant:user.includes('@')?user:user+'@s.whatsapp.net'},pushName:'Pessoa'});
const seed=async(group,actor)=>communityStore.update(s=>{const g=groupState(s,group);g.scores[actor]={points:1000,wins:0,name:'Pessoa'};g.stats[actor]={correct:0,attempts:10,byTheme:{}};});
const state=async group=>(await communityStore.read()).groups[group];
test.after(async()=>{mock.restoreAll();await fs.rm(process.env.BOT_DATA_DIR,{recursive:true,force:true});});
test('faixas têm limites exatos sem erro de arredondamento e primeira resposta sem adicional',()=>{
    for(const [correct,attempts,extra] of [[0,0,0],[8000,10000,0],[7999,10000,1],[7000,10000,1],[6000,10000,2],[4000,10000,3],[2000,10000,4],[0,100,5]])assert.equal(accuracyPenalty(correct,attempts),extra);
});
test('política interna usa apenas telefone ou vínculo confirmado e não amplia outros cargos',()=>{
    assert.equal(appliedAccuracyPenalty({},owner+'@s.whatsapp.net',0,10),0);
    assert.equal(appliedAccuracyPenalty({},owner+':7@s.whatsapp.net',0,10),0);
    assert.equal(appliedAccuracyPenalty({},owner+'@lid',0,10),5);
    assert.equal(appliedAccuracyPenalty({},'557381324721@s.whatsapp.net',0,10),5);
    assert.equal(appliedAccuracyPenalty({},lid,0,10,owner+'@s.whatsapp.net'),0);
    const g={quizDaily:{extraAliases:{[lid]:owner+'@s.whatsapp.net'}}};
    assert.equal(appliedAccuracyPenalty(g,lid,0,10),0);
    assert.equal(appliedAccuracyPenalty(g,lid,0,10,ordinary+'@s.whatsapp.net'),5);
});
test('erro normal mantém desconto base na identidade configurada e adicional nos demais',async()=>{
    for(const [user,extra] of [[owner,0],[ordinary,5]]){
        const group='normal-'+user+'@g.us',message=m(group,user);
        const {round}=await startQuiz(message,now,{difficulty:'dificil'},{unlimited:true});await seed(group,message.key.participant);
        const result=await answerQuiz(message,'ABCD'[(round.answer+1)%4],now+1);
        assert.equal(result.lost,3+extra);assert.equal(result.points,1000-3-extra);
    }
});
test('sinalizadores de mensagem e nome não concedem política interna',async()=>{
    const group='flags@g.us',message={...m(group),fromMe:true,precisionExempt:true,pushName:owner};message.key.fromMe=true;
    const {round}=await startQuiz(message,now,{difficulty:'dificil'},{unlimited:true});await seed(group,'owner');
    assert.equal((await answerQuiz(message,'ABCD'[(round.answer+1)%4],now+1)).lost,8);
});
test('rodada cronometrada conserva identidade verificada do LID após reinício',async()=>{
    const group='timed-lid@g.us',message=m(group,lid);await prepareMessageIdentity(message,'general',{enrich:true});
    const {round}=await startQuiz(message,now,{difficulty:'dificil'},{timed:true,unlimited:true});await activateTimedQuiz(group,round.id,null,now);await seed(group,lid);
    await answerQuiz(message,'ABCD'[(round.answer+1)%4],now+1);
    const child=spawnSync(process.execPath,['--input-type=module','-e',`import {settleTimedQuiz} from './src/services/timedQuizService.js';const r=await settleTimedQuiz('${group}',${now+7000});console.log(JSON.stringify({lost:r.results[0].lost,extra:r.results[0].accuracyExtra}));`],{env:process.env,encoding:'utf8'});
    assert.equal(child.status,0,child.stderr);assert.deepEqual(JSON.parse(child.stdout.trim()),{lost:3,extra:0});
    assert.equal(await settleTimedQuiz(group,now+8000),null);
});
test('desafio e Estrela usam a mesma política sem alterar desconto base',async()=>{
    const group='challenge-policy@g.us',first=m(group,owner),second=m(group);
    await inviteChallenge(first,ordinary+'@s.whatsapp.net',now);await acceptChallenge(second,now+1);
    let g=await state(group);const round=g.challenge.round,base=quizPenalty(round.difficulty);await seed(group,first.key.participant);
    await answerChallenge(first,'ABCD'[(round.answer+1)%4],now+2);await answerChallenge(second,'ABCD'[round.answer],now+3);
    assert.equal((await state(group)).scores[first.key.participant].points,1000-base);
    const {queueStar,openStarRound}=await import('../src/services/starService.js');
    const starGroup='star-policy@g.us';await queueStar(starGroup,'manual',now);const star=await openStarRound(starGroup,now);await seed(starGroup,first.key.participant);
    const result=await answerQuiz(m(starGroup,owner),'ABCD'[(star.answer+1)%4],now+1);assert.equal(result.lost,3);
});
test('avisos públicos descrevem somente a regra geral, sem identificar política interna',()=>{
    const section=updateNotes.split('🎯 *PENALIDADE POR PRECISÃO*')[1].split('🎖️')[0];
    assert.match(section,/80%/);assert.match(section,/60%: \+2/);assert.match(section,/40%: \+3/);
    assert.doesNotMatch(section,/isen|exce|superadmin|dono|\b\d{11,15}\b/i);
});
