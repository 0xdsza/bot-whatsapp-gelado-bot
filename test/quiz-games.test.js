import test,{mock} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';
process.env.BOT_DATA_DIR=await fs.mkdtemp(path.join(os.tmpdir(),'bot-quiz-games-'));process.env.BOT_NO_LISTEN='true';
const sent=[];let metadataFails=false;
const reply=async(_instance,group,text)=>{sent.push({group,text});return {key:{id:crypto.randomUUID()}};};
mock.module('../src/services/evolutionApi.js',{namedExports:{sendReply:reply,sendMessage:reply,sendImage:reply,sendPoll:reply,sendSticker:reply,downloadMedia:async()=>({}),fetchGroups:async()=>[],getGroupMetadata:async()=>{if(metadataFails)throw Error('offline');return {participants:[{jid:'111@s.whatsapp.net',lid:'900111@lid'},{jid:'222@s.whatsapp.net',lid:'900222@lid'},{jid:'333@s.whatsapp.net',lid:'900333@lid'}]};}}});
const games=await import('../src/services/quizGamesService.js');
const {communityStore,groupState}=await import('../src/services/communityStore.js');
const {quizWallet}=await import('../src/services/quizWalletService.js');
const community=await import('../src/services/communityService.js');
const learning=await import('../src/services/learningService.js');
const {default:dispatch}=await import('../src/commands/index.js');
const cards=await import('../src/services/imageRankService.js');
const a=['111@s.whatsapp.net','900111@lid'],b=['222@s.whatsapp.net','900222@lid'];
const now=Date.parse('2026-12-02T14:00:00Z'),id=()=>crypto.randomUUID();
const state=async group=>(await communityStore.read()).groups[group];
const balance=async(group,actor=a[0])=>quizWallet(await state(group),actor,now).available;
const solo=(group,options={})=>games.playQuizSolo({group,actors:a,game:'dado',choice:'1',amount:1,id:id(),now,pick:()=>2,...options});
const challenge=(group,options={})=>games.startQuizDuel({group,actors:a,targetActors:b,game:'jokenpo',choice:'pedra',amount:2,id:id(),now,...options});
const finish=(group,options={})=>games.finishQuizDuel({group,actors:b,game:'jokenpo',id:id(),now:now+1,pick:()=>1,...options});
const message=(group,text,user=a[0],mentions=[])=>({key:{remoteJid:group,participant:user,id:id(),fromMe:false},message:{conversation:'!'+text},contextInfo:{mentionedJid:mentions},pushName:'Teste'});
const run=async(group,text,user=a[0],mentions=[])=>dispatch(message(group,text,user,mentions),text,'general');
test.after(async()=>{mock.restoreAll();await fs.rm(process.env.BOT_DATA_DIR,{recursive:true,force:true});});
test('derrota reduz usos reais, vitória credita extras e não altera pontos',async()=>{
    const group='solo-wallet@g.us';await solo(group,{amount:2});assert.equal(await balance(group),3);
    let p=await learning.learningProfile(message(group,'perfil'),now);assert.equal(p.quizGameSpent,2);assert.equal(p.quizzesToday,0);assert.equal(p.quizRemaining,3);assert.equal(p.score.points,0);
    await solo(group,{pick:()=>1});assert.equal(await balance(group),8,'acertar dado rende lucro de cinco vezes a aposta');
    const json=JSON.parse(await fs.readFile(path.join(process.env.BOT_DATA_DIR,'community.json'),'utf8'));assert.equal(json.groups[group].quizDaily.extras[a[0]],5,'ganho persiste em disco');
    await solo(group,{amount:3});assert.equal(await balance(group),5);assert.equal((await state(group)).quizDaily.extras[a[0]],2,'extras são debitados primeiro');
    for(let i=0;i<5;i++){await community.startQuiz(message(group,'quiz'),now+i);await community.stopQuiz(group);}
    await assert.rejects(community.startQuiz(message(group,'quiz'),now+6),/quizzes hoje/);assert.equal(await balance(group),0);
});
test('mesma mensagem não resolve aposta duas vezes e apostas concorrentes não ficam negativas',async()=>{
    const group='replay-wallet@g.us',same=id();await solo(group,{amount:4,id:same});await solo(group,{amount:4,id:same,pick:()=>1});assert.equal(await balance(group),1);
    const results=await Promise.allSettled([solo(group),solo(group)]);assert.equal(results.filter(r=>r.status==='fulfilled').length,1);assert.equal(await balance(group),0);
    await assert.rejects(solo(group),/Saldo insuficiente/);assert.equal(await balance(group),0);
});
test('telefone e LID compartilham cota; concessão posterior preserva perdas e não duplica cota',async()=>{
    const group='identity-wallet@g.us';await solo(group,{amount:4});await solo(group,{actors:[a[1],a[0]]});assert.equal(await balance(group,a[1]),0);
    await community.grantQuizUses(group,a,3,now);assert.equal(await balance(group),3);
    await community.startQuiz(message(group,'quiz',a[1]),now);await community.stopQuiz(group);assert.equal(await balance(group),2);
    await solo(group,{actors:[a[1],a[0]],amount:2});assert.equal(await balance(group),0);
    const next=now+86400000;await solo(group,{now:next});assert.equal(await balance(group),4,'dia seguinte renova cota e zera extras/perdas');
    const other='another-wallet@g.us';await solo(other);assert.equal(await balance(other),4);assert.equal(await balance(group),4);
});
test('duelo só transfere ao aceitar; vitória conserva o total entre os dois participantes',async()=>{
    const group='duel-wallet@g.us';const announcement=await challenge(group);assert.doesNotMatch(announcement,/Escolha.*pedra/);assert.equal(await balance(group),5);assert.equal(await balance(group,b[0]),5);
    await assert.rejects(finish(group,{actors:['333@s.whatsapp.net']}),/não é para você/);
    const receipt=id();assert.match(await finish(group,{id:receipt}),/recebeu 2/);assert.equal(await balance(group),3);assert.equal(await balance(group,b[0]),7);
    await finish(group,{id:receipt});assert.equal(await balance(group,b[0]),7);assert.equal((await state(group)).quizDuel,undefined);
});
test('dois aceites simultâneos liquidam o duelo apenas uma vez',async()=>{
    const group='concurrent-duel@g.us';await challenge(group);
    const results=await Promise.allSettled([finish(group),finish(group)]);
    assert.equal(results.filter(r=>r.status==='fulfilled').length,1);assert.equal(await balance(group),3);assert.equal(await balance(group,b[0]),7);
});
test('empate, cancelamento, expiração e saldo gasto após convite não transferem',async()=>{
    for(const mode of ['draw','cancel','expiry','midnight','spent']){
        const group=mode+'-wallet@g.us';await challenge(group);
        if(mode==='spent')await solo(group,{amount:4});
        const before=[await balance(group),await balance(group,b[0])];
        const options=mode==='draw'?{pick:()=>0}:mode==='cancel'?{cancel:true,actors:a}:mode==='expiry'?{now:now+300001}:mode==='midnight'?{now:now+86400000}:{};
        const result=await finish(group,options);assert.match(result,/Empate|cancelado|expirado/);
        if(mode==='midnight'){assert.equal(await balance(group),5);assert.equal(await balance(group,b[0]),5);}else assert.deepEqual([await balance(group),await balance(group,b[0])],before);
        assert.equal((await state(group)).quizDuel,undefined);
    }
});
test('validação de apostas e escolhas não grava débitos',async()=>{
    const group='invalid-wallet@g.us';for(const amount of [0,-1,1.2,21,NaN,Infinity])await assert.rejects(solo(group,{amount}),/1 a 20/);
    await assert.rejects(solo(group,{choice:'7'}),/Escolha/);assert.equal(await state(group),undefined);
    await assert.rejects(challenge(group,{targetActors:a}),/consigo/);
    await challenge(group,{game:'dueldado',choice:'2'});await assert.rejects(finish(group,{game:'dueldado',choice:'2'}),/diferente/);assert.equal(await balance(group),5);
});
test('resolução de todos os jogos tem vitória/derrota/empate coerentes com o resultado',()=>{
    assert.equal(games.resolveQuizSolo('adm','42',1,()=>42).delta,99);
    assert.equal(games.resolveQuizSolo('caraoucoroa','cara',2,()=>0).delta,2);
    assert.equal(games.resolveQuizSolo('caraoucoroa','cara',2,()=>1).delta,-2);
    for(const [bot,delta]of [[0,0],[1,-2],[2,2]])assert.equal(games.resolveQuizSolo('ppt','pedra',2,()=>bot).delta,delta);
    assert.equal(games.resolveQuizDuel('duel','cara',null,()=>0).winner,0);
    assert.equal(games.resolveQuizDuel('duel','cara',null,()=>1).winner,1);
    assert.equal(games.resolveQuizDuel('dueldado','1','2',()=>3).winner,null);
    assert.equal(games.resolveQuizDuel('dueldado','1','2',()=>2).winner,1);
    assert.equal(games.resolveQuizDuel('parimpar','par','impar',()=>1).winner,0);
    for(const game of ['roleta','roulette','caixa','raspadinha','tesouro','meteoro']){
        for(const [roll,multiple]of [[0,-1],[44,-1],[45,0],[69,0],[70,1],[94,1],[95,['tesouro','meteoro'].includes(game)?5:3]])assert.equal(games.resolveQuizSolo(game,null,2,()=>roll).delta,2*multiple,`${game}: ${roll}`);
    }
    for(const [values,delta]of [[[0,0,0],10],[[0,0,1],2],[[0,1,2],-2]]){let i=0;assert.equal(games.resolveQuizSolo('slot',null,2,()=>values[i++]).delta,delta);}
});
test('dispatcher aceita modo quiz em todos os jogos e preserva o modo antigo',async()=>{
    const commands=['adm 42','dado 2','dice 2','caraoucoroa cara','ppt pedra','roleta','roulette','caixa','raspadinha','tesouro','slot','meteoro'];
    for(const [i,command]of commands.entries()){await run(`dispatch-${i}@g.us`,command+' quiz 1');assert.match(sent.at(-1).text,/uso\(s\) de quiz/);assert.doesNotMatch(sent.at(-1).text,/Ocorreu um erro/);}
    await run('quiz-help@g.us','jogosquiz');assert.match(sent.at(-1).text,/Jogos valendo usos/);assert.match(sent.at(-1).text,/45%/);
    await run('legacy-dado@g.us','dado');assert.match(sent.at(-1).text,/Você tirou/);
    for(const [i,[game,choice,accept]]of [['duel','cara',''],['dueldado','1','2'],['jokenpo','pedra',''],['parimpar','par','impar']].entries()){
        const group=`dispatch-duel-${i}@g.us`;await run(group,`${game} @pessoa ${choice} quiz 1`,a[1],[b[1]]);assert.match(sent.at(-1).text,/Duelo valendo/);
        await run(group,`${game} aceitar ${accept} quiz`,b[1]);assert.match(sent.at(-1).text,/venceu|Empate/);assert.equal((await state(group)).quizDuel,undefined);
    }
});
test('participante banido, contato externo e metadata indisponível não podem apostar',async()=>{
    const group='security-wallet@g.us';await run(group,'jokenpo @pessoa pedra quiz 1',a[0],['999@s.whatsapp.net']);assert.match(sent.at(-1).text,/precisa estar neste grupo/);assert.equal(await state(group),undefined);
    metadataFails=true;await run(group,'dado 1 quiz 1');metadataFails=false;assert.match(sent.at(-1).text,/conferir os participantes/);assert.equal(await state(group),undefined);
    await run(group,'jokenpo @pessoa pedra quiz 1',a[0],[b[0]]);await cards.banUser('111','teste','permanent',['900111']);
    await run(group,'jokenpo aceitar quiz',b[0]);assert.match(sent.at(-1).text,/banido/);assert.equal(await balance(group),5);assert.equal(await balance(group,b[0]),5);
    await cards.unbanUser('111',['900111']);
});

test('modo quiz respeita bloqueio do quiz e pausa do grupo',async()=>{
    const ops=await import('../src/services/operationsService.js');const group='disabled-wallet@g.us';
    await ops.rememberGroup(group);await ops.updateGroup(group,{enabled:true,disabledCommands:['quiz']});
    await run(group,'dado 1 quiz 1');assert.match(sent.at(-1).text,/quiz está desativado/);assert.equal(await state(group),undefined);
    await ops.updateGroup(group,{enabled:false,disabledCommands:[]});const count=sent.length;
    await run(group,'dado 1 quiz 1');assert.equal(sent.length,count);assert.equal(await state(group),undefined);
});
