import {quizPoints} from '../src/services/quizScoring.js';
import {quizQuestions} from '../src/content/quizQuestions.js';
import test,{mock} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
process.env.BOT_DATA_DIR=await fs.mkdtemp(path.join(os.tmpdir(),'bot-community-test-'));
process.env.BOT_NO_LISTEN='true';
const send=async()=>({key:{id:'offline-test'}});
mock.module('../src/services/evolutionApi.js',{namedExports:{sendMessage:send,sendReply:send,sendSticker:send,sendPoll:send,getGroupMetadata:async()=>({participants:[]}),downloadMedia:async()=>({})}});
const community=await import('../src/services/communityService.js');
const cron=await import('../src/services/cronService.js');
const ops=await import('../src/services/operationsService.js');
const message=(group='g@g.us',actor='111')=>({key:{remoteJid:group,participant:actor+'@s.whatsapp.net'},pushName:'Pessoa '+actor});
test.after(async()=>{mock.restoreAll();await fs.rm(process.env.BOT_DATA_DIR,{recursive:true,force:true});});
test('enquete valida opções e não aceita entradas vazias ou repetidas',()=>{
    assert.deepEqual(community.parsePoll('Qual jogo? | Valorant | CS'),{name:'Qual jogo?',values:['Valorant','CS']});
    for(const text of ['Pergunta | Sim','Pergunta | Sim | sim','Pergunta | | Não'])assert.throws(()=>community.parsePoll(text),community.InputError);
});
test('durações usam minutos, horas e dias com limites definidos',()=>{
    assert.equal(community.parseDuration('30m'),1800000);assert.equal(community.parseDuration('2h'),7200000);assert.equal(community.parseDuration('1d'),86400000);
    for(const value of ['0m','-1h','1.5h','2x','366d','99999999999999999999d'])assert.throws(()=>community.parseDuration(value));
});
test('lembretes persistem, respeitam o comando próprio e só o autor ou dono pode cancelar',async()=>{
    await ops.rememberGroup('reminder@g.us','Teste');await ops.updateGroup('reminder@g.us',{enabled:true,disabledCommands:['cron']});
    const id=await cron.createSchedule({instance:'general',group:'reminder@g.us',owner:'111',type:'text',content:'Lembrete',dueAt:Date.now()+60000,command:'lembrete'});
    assert.equal((await cron.listReminders('reminder@g.us','111')).length,1);
    await assert.rejects(()=>cron.cancelReminder('reminder@g.us','222',id.slice(0,8)),/não encontrado/);
    let sent=0;await cron.runDueJobs({now:Date.now()+70000,sendText:async()=>{sent++;}});assert.equal(sent,1,'cron desativado não pode bloquear lembrete ativo');
    const next=await cron.createSchedule({instance:'general',group:'reminder@g.us',owner:'111',type:'text',content:'Lembrete2',dueAt:Date.now()+60000,command:'lembrete'});
    await cron.cancelReminder('reminder@g.us','111',next.slice(0,8));assert.equal((await cron.listReminders('reminder@g.us','111')).length,0);
});
test('aniversário é por pessoa e grupo, com 29/02 válido e datas impossíveis rejeitadas',async()=>{
    assert.deepEqual(community.validateBirthday('29/02'),{day:29,month:2});
    for(const value of ['31/04','00/12','15/13','1/1','10/10/2000'])assert.throws(()=>community.validateBirthday(value));
    await community.setBirthday(message('birth@g.us','111'),'26/11');
    assert.equal((await community.listBirthdays('other@g.us')).length,0);
    assert.equal((await community.listBirthdays('birth@g.us')).length,1);
    assert.equal(community.birthdayMatches({day:29,month:2},{day:28,month:2,year:2027}),true);
    assert.equal(community.birthdayMatches({day:29,month:2},{day:28,month:2,year:2028}),false);
});
test('aniversário envia a partir das 9h de Brasília, uma vez por ano, e respeita grupo pausado',async()=>{
    const sends=[];const send=async(...args)=>sends.push(args);
    const beforeNine=Date.parse('2026-11-26T11:59:00Z');await community.runCommunityTimers({now:beforeNine,send});assert.equal(sends.length,0);
    const atNine=Date.parse('2026-11-26T12:00:00Z');await community.runCommunityTimers({now:atNine,send});await community.runCommunityTimers({now:atNine+60000,send});assert.equal(sends.length,1);assert.deepEqual(sends[0][3],['111@s.whatsapp.net']);
    await ops.rememberGroup('birth@g.us');await ops.updateGroup('birth@g.us',{enabled:false,disabledCommands:[]});
    await community.runCommunityTimers({now:Date.parse('2027-11-26T12:00:00Z'),send});assert.equal(sends.length,1);
    await ops.updateGroup('birth@g.us',{enabled:true,disabledCommands:[]});await community.runCommunityTimers({now:Date.parse('2027-11-26T12:01:00Z'),send});assert.equal(sends.length,2);
    await community.removeBirthday(message('birth@g.us','111'));assert.equal((await community.listBirthdays('birth@g.us')).length,0);
});
test('sorteio elimina menções duplicadas e usa apenas os participantes informados',()=>{
    const msg={key:{},contextInfo:{mentionedJid:['111@s.whatsapp.net','111@s.whatsapp.net','222@lid']}};
    const mentions=community.messageMentions(msg);assert.equal(mentions.length,2);assert.equal(community.drawWinner(mentions,()=>1),'222@lid');assert.throws(()=>community.drawWinner(['111@lid']));
});
test('quiz mantém rodada aberta, dá uma tentativa e premia um único vencedor com ranking isolado',async()=>{
    const now=Date.now();const first=await community.startQuiz(message('quiz@g.us'),now);const second=await community.startQuiz(message('quiz@g.us','222'),now+1);assert.equal(second.round.id,first.round.id);
    const correct='ABCD'[first.round.answer],wrong='ABCD'[(first.round.answer+1)%4];
    assert.equal((await community.answerQuiz(message('quiz@g.us','111'),wrong,now+1000)).correct,false);
    await assert.rejects(()=>community.answerQuiz(message('quiz@g.us','111'),correct,now+2000),/já respondeu/);
    const results=await Promise.allSettled([community.answerQuiz(message('quiz@g.us','222'),correct,now+3000),community.answerQuiz(message('quiz@g.us','333'),correct,now+3000)]);
    assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
    const ranking=await community.quizRanking('quiz@g.us');assert.equal(ranking.length,2);assert.equal(ranking[0].points,quizPoints(first.round.difficulty));assert.equal((await community.quizRanking('other@g.us')).length,0);
    const child=spawnSync(process.execPath,['--input-type=module','-e',"import {quizRanking} from './src/services/communityService.js'; console.log((await quizRanking('quiz@g.us'))[0].points);"],{encoding:'utf8',env:process.env});assert.equal(child.status,0,child.stderr);assert.equal(child.stdout.trim(),String(quizPoints(first.round.difficulty)));
});
test('quiz expirado anuncia resposta uma única vez e não concede pontos',async()=>{
    const now=Date.now();await community.startQuiz(message('timeout@g.us'),now);
    const sent=[];const send=async(...args)=>sent.push(args);
    await community.runCommunityTimers({now:now+61000,send});await community.runCommunityTimers({now:now+62000,send});
    assert.equal(sent.filter(args=>args[1]==='timeout@g.us').length,1);assert.equal((await community.quizRanking('timeout@g.us')).length,0);
});
test('reinício marca aniversário em envio como incerto sem repetir parabéns',async()=>{
    const file=path.join(process.env.BOT_DATA_DIR,'community.json');const state=JSON.parse(await fs.readFile(file,'utf8'));
    state.groups['birth@g.us'].birthdayDelivery['2030:111']={state:'sending',at:Date.now()};await fs.writeFile(file,JSON.stringify(state));
    assert.equal(await community.recoverCommunityTimers(),1);
    const recovered=JSON.parse(await fs.readFile(file,'utf8'));assert.equal(recovered.groups['birth@g.us'].birthdayDelivery['2030:111'].state,'uncertain');
});
test('banco variado tem 2060 perguntas únicas e alterna temas sem repetir antes de esgotar',async()=>{
    const {quizQuestions}=await import('../src/content/quizQuestions.js');
    assert.equal(quizQuestions.length,2060);
    assert.equal(new Set(quizQuestions.map(q=>q.id)).size,2060);
    assert.equal(new Set(quizQuestions.map(q=>q.text)).size,2060);
    assert.equal(new Set(quizQuestions.map(q=>q.category)).size,25);
    for(const q of quizQuestions){assert.equal(q.options.length,4);assert.equal(new Set(q.options).size,4);assert.ok(q.options[q.answer]);assert.ok(['Fácil','Médio','Difícil'].includes(q.difficulty));}
    const seen=[];let last;
    for(let i=0;i<quizQuestions.length;i++){
        const q=community.selectQuizQuestion(seen,last,()=>0);
        assert.ok(!seen.includes(q.id));
        const alternativeExists=quizQuestions.some(other=>!seen.includes(other.id)&&other.category!==last);
        if(alternativeExists)assert.notEqual(q.category,last);
        seen.push(q.id);last=q.category;
    }
    assert.ok(community.selectQuizQuestion(seen,last,()=>0));
});
test('rodadas persistem tema e só repetem questões após esgotar seu tema, mantendo pontuação',async()=>{
    let now=Date.now();const seen=new Set();let expected=0;
    for(let i=0;i<=quizQuestions.length;i++){
        const {round}=await community.startQuiz(message('varied@g.us'),now,undefined,{unlimited:true});
        if(seen.has(round.questionId))assert.ok(quizQuestions.filter(q=>q.category===round.category).every(q=>seen.has(q.id)));
        seen.add(round.questionId);
        assert.match(community.formatQuestion(round,now),/Fácil|Médio|Difícil/);
        expected+=quizPoints(round.difficulty);
        await community.answerQuiz(message('varied@g.us','111'),'ABCD'[round.answer],now+1000);
        now+=2000;
    }
    assert.equal((await community.quizRanking('varied@g.us'))[0].points,expected);
});
