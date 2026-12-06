import test,{mock} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';
import {quizPoints,quizDifficulty} from '../src/services/quizScoring.js';
import {quizQuestions} from '../src/content/quizQuestions.js';
import {quizExplanations} from '../src/content/quizExplanations.js';
process.env.BOT_DATA_DIR=await fs.mkdtemp(path.join(os.tmpdir(),'bot-scoring-'));
mock.module('../src/services/evolutionApi.js',{namedExports:{sendMessage:async()=>{},getGroupMetadata:async()=>({participants:[]})}});
const {communityStore,groupState}=await import('../src/services/communityStore.js');
const learning=await import('../src/services/learningService.js');
const community=await import('../src/services/communityService.js');
const m=group=>({key:{remoteJid:group,participant:'111@s.whatsapp.net'},pushName:'Teste'});
test.after(async()=>{mock.restoreAll();await fs.rm(process.env.BOT_DATA_DIR,{recursive:true,force:true});});
test('100 perguntas novas cumprem as cotas e têm alternativas e explicações completas',()=>{
    const added=quizQuestions.filter(q=>q.id.startsWith('v5-'));
    assert.equal(added.length,100);assert.equal(quizQuestions.length,2060);
    for(const [category,count]of [['Geografia',20],['League of Legends',15],['Valorant',15],['Conhecimentos gerais',40]])assert.equal(added.filter(q=>q.category===category).length,count);
    assert.ok(added.filter(q=>q.difficulty==='Médio').length>=60);
    for(const q of added){assert.equal(q.options.length,4);assert.equal(new Set(q.options).size,4);assert.ok(q.options[q.answer]);assert.ok(quizExplanations[q.id]?.length>20);}
    assert.equal(new Set(quizQuestions.map(q=>q.id)).size,2060);
});
test('pontuação é 4/6/8, mantém o nome antigo de nível e filtros aceitam fácil e médio',()=>{
    assert.equal(quizPoints('Fácil'),4);assert.equal(quizPoints('medio'),6);assert.equal(quizPoints('Intermediário'),6);assert.equal(quizPoints('Difícil'),8);
    assert.equal(quizDifficulty('intermediario'),'Médio');assert.throws(()=>quizPoints('inventado'));
    assert.equal(learning.quizFilter({theme:'lol',difficulty:'medio'}).category,'League of Legends');
    assert.equal(learning.quizFilter({theme:'valorant',difficulty:'facil'}).difficulty,'Fácil');
    assert.equal(learning.quizFilter({theme:'geral',difficulty:'medio'}).category,'Conhecimentos gerais');
});
test('quiz normal credita e mostra o valor correto no geral e na temporada',async()=>{
    let now=Date.now();
    for(const [level,points]of [['facil',4],['medio',6],['dificil',8]]){
        const group=level+'@g.us';const {round}=await community.startQuiz(m(group),now,{theme:'geral',difficulty:level});
        assert.match(community.formatQuestion(round,now),new RegExp('\\+'+points+' pontos'));
        const answer=await community.answerQuiz(m(group),'ABCD'[round.answer],now+1);
        assert.equal(answer.awarded,points);assert.equal(answer.points,points);
        assert.equal((await learning.seasonRanking(group,learning.monthKey(now),now)).scores[0].points,points);now+=1000;
    }
});
test('filtro salvo com Intermediário continua selecionando perguntas médias',async()=>{
    await communityStore.update(s=>{const g=groupState(s,'old-filter@g.us');g.quizFilter={category:'Introdução ao cálculo',difficulty:'Intermediário'};});
    assert.equal((await community.startQuiz(m('old-filter@g.us'))).round.difficulty,'Médio');
});
test('reset global é explícito, idempotente e preserva estudo, cartas e história fechada',async()=>{
    const now=Date.parse('2026-11-30T15:00:00Z');
    await communityStore.update(s=>{for(const group of ['reset-a@g.us','reset-b@g.us']){const g=groupState(s,group);g.scores={'111':{name:'A',points:100,wins:10},'222':{name:'B',points:50,wins:5}};g.seasons['2026-11']={scores:{111:{name:'A',points:100,wins:10}}};g.seasons['2026-10']={scores:{111:{name:'A',points:50,wins:5}},closedAt:1,winners:[{actor:'111',name:'A',points:50,medal:'🥇'}]};g.stats={111:{attempts:12,correct:10}};g.reviews={111:{wrongIds:['v5-geo-01'],round:{status:'open'}}};g.round={status:'open'};g.challenge={status:'playing'};g.birthdays={111:{day:1,month:1}};}});
    const result=await learning.resetQuizScores({id:'test-new-scoring',now});assert.ok(result.players>=4);
    const state=await communityStore.read();
    for(const group of ['reset-a@g.us','reset-b@g.us']){const g=state.groups[group];assert.deepEqual(g.scores,{});assert.deepEqual(g.seasons['2026-11'].scores,{});assert.equal(g.seasons['2026-10'].winners[0].medal,'🥇');assert.equal(g.stats['111'].correct,10);assert.equal(g.reviews['111'].wrongIds.length,1);assert.equal(g.round.status,'cancelled');assert.equal(g.challenge.status,'cancelled');assert.equal(g.birthdays['111'].day,1);}
    await communityStore.update(s=>{s.groups['reset-a@g.us'].scores['111']={name:'A',points:7,wins:1};});
    assert.equal((await learning.resetQuizScores({id:'test-new-scoring',now:now+1000})).alreadyDone,true);
    assert.equal((await communityStore.read()).groups['reset-a@g.us'].scores['111'].points,7);
});
test('erro desconta 5/4/3 uma única vez; o elo para em 0 e a temporada pode ficar negativa',async()=>{
    const {quizPenalty}=await import('../src/services/quizScoring.js');
    let now=Date.now();
    for(const [level,loss]of [['facil',5],['medio',4],['dificil',3]]){
        const group='penalty-'+level+'@g.us';const {round}=await community.startQuiz(m(group),now,{theme:'geral',difficulty:level});
        assert.equal(quizPenalty(round.difficulty),loss);
        const wrong='ABCD'[(round.answer+1)%4];
        const result=await community.answerQuiz(m(group),wrong,now+1);assert.equal(result.correct,false);assert.equal(result.lost,loss);assert.equal(result.points,0);
        await assert.rejects(community.answerQuiz(m(group),wrong,now+2),/já respondeu/);
        await assert.rejects(community.answerQuiz(m(group),'Z',now+2),/Responda/);
        const score=(await community.quizRanking(group))[0];assert.equal(score.points,0);assert.equal(score.wins,0);
        assert.equal((await learning.seasonRanking(group,learning.monthKey(now),now)).scores[0].points,-loss);
        const review=await learning.startReview(m(group),now+3);await learning.answerReview(m(group),'ABCD'[(review.round.answer+1)%4],now+4);
        assert.equal((await community.quizRanking(group))[0].points,0);now+=1000;
    }
});
test('elo segue as faixas pedidas e o limite diário sobe 1 por elo',async()=>{
    const {eloFor}=await import('../src/services/quizScoring.js');
    const cases=[[-10,'Ferro 3',5],[0,'Ferro 3',5],[100,'Ferro 3',5],[101,'Ferro 2',5],[300,'Ferro 1',5],[301,'Bronze 3',6],[900,'Prata 1',7],[901,'Ouro 3',8],[1040,'Ouro 3',8],[1041,'Ouro 2',8],[1740,'Platina 1',9],[1741,'Diamante 3',10],[1940,'Diamante 3',10],[1941,'Diamante 2',10],[3540,'Imortal 1',12],[3541,'Desafiante 3',13],[3940,'Desafiante 2',13],[3941,'Desafiante 1',13],[99999,'Desafiante 1',13]];
    for(const [points,label,limit]of cases){const elo=eloFor(points);assert.equal(elo.label,label,String(points));assert.equal(elo.dailyLimit,limit,String(points));}
    assert.equal(eloFor(40).toNext,61);assert.equal(eloFor(40).next,'Ferro 2');assert.equal(eloFor(5000).next,null);
});
test('limite diário bloqueia o 6º quiz no Ferro, não conta rodada já aberta e renova no dia seguinte',async()=>{
    const group='daily-limit@g.us';let now=Date.parse('2026-12-01T13:00:00Z');
    for(let i=0;i<5;i++){
        const {round}=await community.startQuiz(m(group),now);
        assert.equal((await community.startQuiz(m(group),now+1)).existing,true,'rodada aberta não gasta limite');
        await community.stopQuiz(group);now+=1000;void round;
    }
    await assert.rejects(community.startQuiz(m(group),now),/5 de 5 quizzes hoje \(Ferro 3\)/);
    const other={...m(group),key:{...m(group).key,participant:'999@s.whatsapp.net'}};
    assert.equal((await community.startQuiz(other,now)).existing,false,'limite é por pessoa');await community.stopQuiz(group);
    assert.equal((await community.startQuiz(m(group),now,undefined,{unlimited:true})).existing,false,'superadmin não tem limite');await community.stopQuiz(group);
    const profile=await learning.learningProfile(m(group),now);assert.equal(profile.quizzesToday,6);assert.equal(profile.elo.dailyLimit,5);
    const tomorrow=Date.parse('2026-12-02T03:01:00Z');// 00:01 em Brasília
    assert.equal((await community.startQuiz(m(group),tomorrow)).existing,false,'renova à meia-noite de Brasília');
});
test('atualização de 30/11 adiciona 192 perguntas com explicação e temas direito e farmácia',async()=>{
    const {quizExplanations}=await import('../src/content/quizExplanations.js');
    const added=quizQuestions.filter(q=>q.id.startsWith('v6-'));assert.equal(added.length,192);
    for(const [category,count]of [['Conhecimentos gerais',100],['Valorant',20],['League of Legends',12],['Direito e Constituição',30],['Farmácia',30]])assert.equal(added.filter(q=>q.category===category).length,count,category);
    for(const q of added){assert.equal(q.options.length,4);assert.equal(new Set(q.options).size,4);assert.ok(q.options[q.answer]);assert.ok(['Fácil','Médio','Difícil'].includes(q.difficulty));assert.ok(quizExplanations[q.id]?.length>20,q.id);assert.ok(q.options.every(o=>o.length<=97),q.id);}
    assert.equal(learning.quizFilter({theme:'direito'}).category,'Direito e Constituição');assert.equal(learning.quizFilter({theme:'constituição'}).category,'Direito e Constituição');
    assert.equal(learning.quizFilter({theme:'farmacia',difficulty:'dificil'}).category,'Farmácia');
});
test('atualização de pop e futebol adiciona 200 perguntas com explicação e temas próprios',async()=>{
    const {quizExplanations}=await import('../src/content/quizExplanations.js');
    const added=quizQuestions.filter(q=>q.id.startsWith('v7-'));assert.equal(added.length,200);
    assert.equal(added.filter(q=>q.category==='Mundo Pop').length,50);assert.equal(added.filter(q=>q.category==='Futebol').length,150);
    for(const q of added){assert.equal(q.options.length,4);assert.equal(new Set(q.options).size,4);assert.ok(['Fácil','Médio','Difícil'].includes(q.difficulty));assert.ok(quizExplanations[q.id]?.length>20,q.id);assert.ok(q.options.every(o=>o.length<=97),q.id);}
    for(const [theme,category]of [['pop','Mundo Pop'],['divas','Mundo Pop'],['futebol','Futebol']])assert.equal(learning.quizFilter({theme}).category,category);
    assert.equal(learning.quizFilter({theme:'futebol',difficulty:'dificil'}).difficulty,'Difícil');
});
test('doações são aditivas, usadas primeiro e respeitam identidade e virada do dia',async()=>{
    const group='quiz-extras@g.us',now=Date.parse('2026-12-01T13:00:00Z'),actors=['111@s.whatsapp.net','900111@lid'];
    await communityStore.update(s=>{const g=groupState(s,group);g.quizDaily={date:learning.brazilDay(now),counts:{[actors[0]]:5}};});
    assert.equal(await community.grantQuizUses(group,actors,2,now),2);
    assert.equal(await community.grantQuizUses(group,[actors[1],actors[0]],1,now),3);
    let profile=await learning.learningProfile(m(group),now);assert.equal(profile.quizzesToday,5);assert.equal(profile.quizExtras,3);
    await community.startQuiz(m(group),now);assert.equal((await learning.learningProfile(m(group),now)).quizExtras,2);
    await community.startQuiz(m(group),now+1);assert.equal((await learning.learningProfile(m(group),now)).quizExtras,2,'rodada já aberta não gasta extra');
    await community.stopQuiz(group);
    const lid={...m(group),key:{...m(group).key,participant:actors[1]}};
    await community.startQuiz(lid,now+2);await community.stopQuiz(group);
    await community.startQuiz(m(group),now+3);await community.stopQuiz(group);
    await assert.rejects(community.startQuiz(m(group),now+4),/quizzes hoje/);
    await community.grantQuizUses(group,actors,2,now);
    await community.startQuiz({...m(group),key:{...m(group).key,participant:'999@s.whatsapp.net'}},now+5);await community.stopQuiz(group);
    assert.equal((await learning.learningProfile(m(group),now)).quizExtras,2,'não transfere para outra pessoa');
    const fresh='extra-before-limit@g.us';await community.grantQuizUses(fresh,actors,2,now);await community.startQuiz(m(fresh),now);await community.stopQuiz(fresh);
    assert.equal((await learning.learningProfile(m(fresh),now)).quizExtras,1,'usa primeiro o saldo doado para renovar seu prazo');
    for(const invalid of [0,-1,1.5,101,NaN])await assert.rejects(community.grantQuizUses(group,actors,invalid,now),/1 a 100/);
    assert.equal((await learning.learningProfile(m(group),now)).quizExtras,2,'entrada inválida não altera o saldo');
    const tomorrow=Date.parse('2026-12-02T03:01:00Z');assert.equal((await learning.learningProfile(m(group),tomorrow)).quizExtras,0);
    await community.startQuiz(m(group),tomorrow);assert.equal((await learning.learningProfile(m(group),tomorrow)).quizzesToday,1);
});
test('todas as 27 divisões têm limites dobrados sem dobrar os pontos informados',async()=>{
    const {eloFor,eloDivisions}=await import('../src/services/quizScoring.js');
    const oldMax=[50,100,150,200,250,300,350,400,450,520,590,660,730,800,870,970,1070,1170,1270,1370,1470,1570,1670,1770,1870,1970,null];
    const divisions=eloDivisions();assert.equal(divisions.length,27);
    for(const [i,d] of divisions.entries()){
        assert.equal(d.min,i===0?0:oldMax[i-1]*2+1,d.label);
        assert.equal(d.max,oldMax[i]===null?null:oldMax[i]*2,d.label);
        assert.equal(eloFor(d.min).label,d.label);
        if(d.max!==null)assert.equal(eloFor(d.max).label,d.label);
    }
    for(let points=0;points<=6000;points++)assert.equal(eloFor(points).points,points);
});
test('perfil e ranking reclassificam sem alterar pontos, vitórias ou pontuação das temporadas',async()=>{
    const group='double-elo@g.us',now=Date.parse('2026-12-06T15:00:00Z');
    const scores={'111@s.whatsapp.net':{name:'A',points:450,wins:12},'222@s.whatsapp.net':{name:'B',points:1971,wins:70},'333@s.whatsapp.net':{name:'C',points:0,wins:0}};
    const seasons={'2026-12':{scores:structuredClone(scores)}};
    await communityStore.update(s=>{const g=groupState(s,group);g.scores=structuredClone(scores);g.seasons=structuredClone(seasons);});
    const ranking=await community.quizRanking(group);assert.deepEqual(ranking.map(r=>r.points),[1971,450,0]);
    assert.equal(ranking.find(r=>r.name==='A').elo,'Bronze 2');
    const p=await learning.learningProfile(m(group),now);assert.equal(p.elo.label,'Bronze 2');assert.equal(p.score.points,450);
    const g=(await communityStore.read()).groups[group];assert.deepEqual(g.scores,scores);assert.deepEqual(g.seasons,seasons);
});
