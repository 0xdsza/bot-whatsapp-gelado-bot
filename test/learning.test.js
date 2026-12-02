import {quizPoints,quizPenalty} from '../src/services/quizScoring.js';
import test,{mock} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
process.env.BOT_DATA_DIR=await fs.mkdtemp(path.join(os.tmpdir(),'bot-learning-'));
process.env.BOT_NO_LISTEN='true';
mock.module('../src/services/evolutionApi.js',{namedExports:{sendMessage:async()=>{},sendReply:async()=>{},sendImage:async()=>{},downloadMedia:async()=>{},getGroupMetadata:async()=>({participants:[{jid:'111@s.whatsapp.net',lid:'9001@lid'},{jid:'222@s.whatsapp.net',lid:'9002@lid'},{jid:'333@s.whatsapp.net',lid:'9003@lid'}]})}});
const learning=await import('../src/services/learningService.js');
const community=await import('../src/services/communityService.js');
const ops=await import('../src/services/operationsService.js');
const {quizQuestions}=await import('../src/content/quizQuestions.js');
const {quizExplanations}=await import('../src/content/quizExplanations.js');
const file=path.join(process.env.BOT_DATA_DIR,'community.json');
const read=async()=>JSON.parse(await fs.readFile(file,'utf8'));
const message=(group='learning@g.us',user='111')=>({key:{remoteJid:group,participant:user+'@s.whatsapp.net'},pushName:'Pessoa '+user});
test.after(async()=>{mock.restoreAll();await fs.rm(process.env.BOT_DATA_DIR,{recursive:true,force:true});});
test('todos os gabaritos têm explicações e filtros respeitam tema e dificuldade',async()=>{
    for(const q of quizQuestions)assert.ok(quizExplanations[q.id]?.length>20,q.id);
    const filter=learning.quizFilter({theme:'cálculo',difficulty:'intermediário'});
    for(let i=0;i<30;i++){const q=learning.selectLearningQuestion([],undefined,filter);assert.equal(q.category,'Introdução ao cálculo');assert.equal(q.difficulty,'Médio');}
    assert.throws(()=>learning.quizFilter({theme:'inexistente'}));assert.throws(()=>learning.quizFilter({theme:'astronomia',difficulty:'inexistente'}));
    const astronomy=learning.quizFilter({theme:'astronomia',difficulty:'facil'});assert.equal(learning.selectLearningQuestion([],undefined,astronomy).difficulty,'Fácil');
    const now=Date.now();const first=await community.startQuiz(message(),now,{theme:'calculo',difficulty:'intermediario'});
    const unchanged=await community.startQuiz(message(),now+1,{theme:'programacao'});assert.equal(unchanged.round.id,first.round.id);
    const result=await community.answerQuiz(message(),'ABCD'[first.round.answer],now+1000);assert.ok(result.explanation.length>20);
    const next=await community.startQuiz(message(),now+2000);assert.equal(next.round.category,first.round.category);assert.equal(next.round.difficulty,'Médio');
    await community.stopQuiz('learning@g.us');
    const different=await community.startQuiz(message(),now+3000,{theme:'programacao',difficulty:'dificil'});assert.equal(different.round.category,'Introdução à programação');assert.equal(different.round.difficulty,'Difícil');
});
test('erros geram revisão individual, acerto remove a questão e treino não dá pontos',async()=>{
    const m=message('review@g.us');const now=Date.now();const {round}=await community.startQuiz(m,now);
    await community.answerQuiz(m,'ABCD'[(round.answer+1)%4],now+1);
    assert.equal((await learning.learningProfile(m)).reviewCount,1);
    await assert.rejects(learning.startReview(message('review@g.us','222')),/não tem questões/);
    await assert.rejects(learning.startReview(message('other@g.us')),/não tem questões/);
    const r=await learning.startReview(m,now+10);assert.equal(r.round.questionId,round.questionId);
    await assert.rejects(learning.answerReview(message('review@g.us','222'),'A',now+11),/Não há revisão/);
    const result=await learning.answerReview(m,'ABCD'[r.round.answer],now+20);assert.equal(result.correct,true);assert.equal(result.remaining,0);assert.ok(result.explanation);
    await assert.rejects(learning.answerReview(m,'A',now+21),/Não há revisão/);
    assert.equal((await learning.learningProfile(m)).score.points,0,'elo não fica negativo');
});
test('temporadas viram no mês de Brasília e preservam ranking geral e medalhas sem duplicar',async()=>{
    const m=message('seasons@g.us');const may=Date.parse('2027-06-01T02:59:00Z'),june=Date.parse('2027-06-01T03:01:00Z');
    const {round}=await community.startQuiz(m,may);await community.answerQuiz(m,'ABCD'[round.answer],may+1000);
    const result=await learning.seasonRanking(m.key.remoteJid,'2027-05',june);assert.equal(result.winners[0].medal,'🥇');assert.equal(result.winners[0].points,quizPoints(round.difficulty));
    const next=await community.startQuiz(m,june);await community.answerQuiz(m,'ABCD'[next.round.answer],june+1000);
    assert.equal((await learning.seasonRanking(m.key.remoteJid,'2027-06',june+1000)).scores[0].points,quizPoints(next.round.difficulty));
    const profile=await learning.learningProfile(m,june+2000);assert.equal(profile.score.points,quizPoints(round.difficulty)+quizPoints(next.round.difficulty));assert.equal(profile.medals.length,1);
    assert.equal((await learning.seasonHistory(m.key.remoteJid,june+3000)).length,1);
});
test('desafio reconhece telefone/LID, rejeita terceiros e premia os cinco rounds uma única vez',async()=>{
    const group='challenge@g.us';let now=Date.now();await learning.inviteChallenge(message(group),'9002@lid',now);
    await assert.rejects(learning.acceptChallenge(message(group,'333'),now+1),/não é para você/);
    await learning.acceptChallenge(message(group,'222'),now+2);
    let final;let expected=0;
    for(let i=0;i<5;i++){
        const c=(await read()).groups[group].challenge;const letter='ABCD'[c.round.answer];expected+=quizPoints(c.round.difficulty);
        assert.equal(c.index,i);assert.equal(c.questionIds.length,5);assert.equal(new Set(c.questionIds).size,5);
        await assert.rejects(learning.answerChallenge(message(group,'333'),letter,now+10),/Só os dois/);
        const first=await learning.answerChallenge(message(group),letter,now+11);assert.doesNotMatch(first,/Resposta:/);
        await assert.rejects(learning.answerChallenge(message(group),letter,now+12),/já foi registrada/);
        final=await learning.answerChallenge(message(group,'222'),'ABCD'[(c.round.answer+1)%4],now+13);assert.match(final,/💡/);now+=1000;
    }
    assert.match(final,/Resultado final/);const g=(await read()).groups[group];assert.equal(g.challenge.status,'finished');assert.equal(g.scores['111@s.whatsapp.net'].points,expected);assert.equal(g.stats['111@s.whatsapp.net'].challengeWins,1);assert.equal(g.stats['222@s.whatsapp.net'].challengePlayed,1);assert.equal(g.reviews['222@s.whatsapp.net'].wrongIds.length,5);
    await assert.rejects(learning.answerChallenge(message(group),'A',now),/Não há desafio/);
    assert.match(await learning.challengeStatusText(group),/concluído/);
});
test('timers avançam desafio expirado uma vez e respeitam grupo pausado',async()=>{
    const group='timer-challenge@g.us',now=Date.now(),sent=[];
    await learning.inviteChallenge(message(group),'222@s.whatsapp.net',now);await learning.acceptChallenge(message(group,'222'),now+1);
    await ops.rememberGroup(group);await ops.updateGroup(group,{enabled:false,disabledCommands:[]});
    await learning.runLearningTimers({now:now+62000,send:async(...args)=>sent.push(args),instance:'general'});assert.equal((await read()).groups[group].challenge.index,0);
    await ops.updateGroup(group,{enabled:true,disabledCommands:[]});
    await learning.runLearningTimers({now:now+62000,send:async(...args)=>sent.push(args),instance:'general'});
    await learning.runLearningTimers({now:now+62001,send:async(...args)=>sent.push(args),instance:'general'});
    assert.equal((await read()).groups[group].challenge.index,1);assert.equal(sent.length,1);
    await assert.rejects(learning.cancelChallenge(message(group,'333')),/Apenas os participantes/);
    await learning.cancelChallenge(message(group));assert.equal((await read()).groups[group].challenge.status,'cancelled');
});
test('duas respostas simultâneas fecham uma única pergunta e creditam cada jogador uma vez',async()=>{
    const group='parallel@g.us',now=Date.now();await learning.inviteChallenge(message(group),'222@s.whatsapp.net',now);await learning.acceptChallenge(message(group,'222'),now+1);
    const q=(await read()).groups[group].challenge.round;const letter='ABCD'[q.answer];
    const results=await Promise.all([learning.answerChallenge(message(group),letter,now+10),learning.answerChallenge(message(group,'222'),letter,now+10)]);
    assert.equal(results.filter(text=>text.includes('Resposta:')).length,1);
    const g=(await read()).groups[group];assert.equal(g.challenge.index,1);assert.equal(g.scores['111@s.whatsapp.net'].points,quizPoints(q.difficulty));assert.equal(g.scores['222@s.whatsapp.net'].points,quizPoints(q.difficulty));
});
test('desafio mantém cinco perguntas distintas mesmo com todo o banco já visitado',async()=>{
    const group='exhausted@g.us';await learning.inviteChallenge(message(group),'222@s.whatsapp.net');
    const state=await read();state.groups[group].recent=quizQuestions.map(q=>q.id);await fs.writeFile(file,JSON.stringify(state));
    await learning.acceptChallenge(message(group,'222'));assert.equal(new Set((await read()).groups[group].challenge.questionIds).size,5);
});
test('desafio desconta erro ao fechar a rodada, sem duplicar nem penalizar ausência',async()=>{
    const group='challenge-penalty@g.us',now=Date.now();await learning.inviteChallenge(message(group),'222@s.whatsapp.net',now);await learning.acceptChallenge(message(group,'222'),now+1);
    const q=(await read()).groups[group].challenge.round;const wrong='ABCD'[(q.answer+1)%4];
    await learning.answerChallenge(message(group),wrong,now+2);
    assert.equal((await read()).groups[group].scores['111@s.whatsapp.net'],undefined);
    await learning.runLearningTimers({now:now+62000,send:async()=>{},instance:'general'});
    let g=(await read()).groups[group];assert.equal(g.scores['111@s.whatsapp.net'].points,0);assert.equal(g.challenge.players[0].points,-quizPenalty(q.difficulty));assert.equal(g.scores['222@s.whatsapp.net'],undefined);
    await learning.runLearningTimers({now:now+62001,send:async()=>{},instance:'general'});
    g=(await read()).groups[group];assert.equal(g.scores['111@s.whatsapp.net'].points,0);assert.equal(g.challenge.players[0].points,-quizPenalty(q.difficulty));
});
