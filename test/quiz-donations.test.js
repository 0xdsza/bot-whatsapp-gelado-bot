import test,{mock} from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import {spawnSync} from 'node:child_process';
process.env.BOT_DATA_DIR=await fs.mkdtemp(path.join(os.tmpdir(),'quiz-donations-'));process.env.BOT_NO_LISTEN='true';
const send=async()=>({key:{id:crypto.randomUUID()}});
mock.module('../src/services/evolutionApi.js',{namedExports:{sendMessage:send,sendReply:send,sendPoll:send,getGroupMetadata:async()=>({participants:[]})}});
const {communityStore,groupState}=await import('../src/services/communityStore.js');
const {grantQuizUses,startQuiz,stopQuiz,runCommunityTimers}=await import('../src/services/communityService.js');
const {quizWallet,bindQuizWallet,creditQuizUses,debitQuizUses,QUIZ_DONATION_IDLE_MS}=await import('../src/services/quizWalletService.js');
const {learningProfile}=await import('../src/services/learningService.js');
const {resetDailyQuizUses}=await import('../src/services/quizResetService.js');
const {buildQuizReport}=await import('../src/services/quizReportService.js');
const now=Date.parse('2026-12-05T15:00:00Z'),minute=60000,actor='111@s.whatsapp.net';
const message=group=>({key:{id:crypto.randomUUID(),remoteJid:group,participant:actor},pushName:'Pessoa'});
const state=async group=>(await communityStore.read()).groups[group];
const wallet=async(group,at)=>quizWallet(await state(group),actor,at);
test.after(async()=>{mock.restoreAll();await fs.rm(process.env.BOT_DATA_DIR,{recursive:true,force:true});});
test('doação dura dez minutos; uso doado vem primeiro, renova o prazo e não gasta também a cota',async()=>{
    const group='idle@g.us',m=message(group);await grantQuizUses(group,[actor],10,now);
    let w=await wallet(group,now);assert.equal(w.normal,5);assert.equal(w.donated,10);assert.equal(w.available,15);
    assert.equal(w.donationExpiresAt,now+QUIZ_DONATION_IDLE_MS);
    await startQuiz(m,now+9*minute);w=await wallet(group,now+9*minute);
    assert.equal(w.donated,9);assert.equal(w.normal,5);assert.equal(w.used,1);assert.equal(w.available,14);
    assert.equal(w.donationExpiresAt,now+19*minute);
    const same=await startQuiz(m,now+9*minute+1);assert.equal(same.existing,true);
    assert.equal((await wallet(group,now+9*minute+1)).donationExpiresAt,now+19*minute);
    await stopQuiz(group);
    assert.equal((await wallet(group,now+19*minute-1)).donated,9);
    const p=await learningProfile(m,now+19*minute);assert.equal(p.quizDonated,0);assert.equal(p.quizRemaining,5);
    assert.equal((await state(group)).quizDaily.extras[actor],0);
});
test('sem uso expira exatamente no limite; perfil e relatório não renovam e prêmios ficam preservados',async()=>{
    const group='prizes@g.us';await grantQuizUses(group,[actor],6,now);
    await communityStore.update(s=>creditQuizUses(groupState(s,group),actor,3));
    assert.equal((await learningProfile(message(group),now+9*minute)).quizExtras,9);
    assert.equal((await wallet(group,now+9*minute)).donationExpiresAt,now+10*minute);
    const g=await state(group),report=buildQuizReport(g,{participants:[{jid:actor}]},now+10*minute);
    assert.equal(report.rows[0].extras,3);assert.equal(report.rows[0].available,8);
    assert.equal(g.quizDaily.extras[actor],9,'relatório não altera o objeto original');
    assert.equal((await wallet(group,now+10*minute)).extras,3,'saldo já exclui a doação vencida antes do timer');
    await runCommunityTimers({now:now+10*minute,send});assert.equal((await state(group)).quizDaily.extras[actor],3);
});
test('nova doação elimina saldo vencido antes de creditar e retry não renova nem duplica',async()=>{
    const group='retry@g.us',owner={key:{participant:'5522991013760@s.whatsapp.net'}};
    await grantQuizUses(group,[actor],10,now,{grantor:owner,requestId:'first'});
    assert.equal(await grantQuizUses(group,[actor],10,now+9*minute,{grantor:owner,requestId:'first'}),10);
    assert.equal((await wallet(group,now+9*minute)).donationExpiresAt,now+10*minute);
    await grantQuizUses(group,[actor],2,now+10*minute,{grantor:owner,requestId:'second'});
    const w=await wallet(group,now+10*minute);assert.equal(w.extras,2);assert.equal(w.donated,2);assert.equal(w.donationExpiresAt,now+20*minute);
});
test('telefone/LID compartilham uso e prazo; outros grupos têm saldo independente',async()=>{
    const group='alias@g.us';await grantQuizUses(group,[actor,'900111@lid'],4,now);
    await communityStore.update(s=>bindQuizWallet(groupState(s,group),[actor,'900111@lid'],now+minute));
    const a=quizWallet(await state(group),actor,now+minute),b=quizWallet(await state(group),'900111@lid',now+minute);
    assert.equal(a.donated,4);assert.deepEqual(a,b);
    await grantQuizUses('other@g.us',[actor],2,now+5*minute);
    assert.equal((await wallet(group,now+10*minute)).donated,0);assert.equal((await wallet('other@g.us',now+10*minute)).donated,2);
});
test('apostas não renovam o prazo; débitos retiram doados antes de extras ganhos',async()=>{
    const group='bet@g.us';await grantQuizUses(group,[actor],4,now);
    await communityStore.update(s=>{const g=groupState(s,group);creditQuizUses(g,actor,3);debitQuizUses(g,actor,2,now+minute);});
    assert.equal((await wallet(group,now+minute)).donated,2);assert.equal((await wallet(group,now+minute)).extras,5);
    assert.equal((await wallet(group,now+minute)).donationExpiresAt,now+10*minute);
    assert.equal((await wallet(group,now+10*minute)).extras,3);
});
test('reinício mantém vencimento persistido; virada do dia zera os extras e a renovação da cota não revalida doação',async()=>{
    const group='restart@g.us';await grantQuizUses(group,[actor],3,now);
    const child=spawnSync(process.execPath,['--input-type=module','-e',`import {communityStore} from './src/services/communityStore.js';import {quizWallet} from './src/services/quizWalletService.js';const g=(await communityStore.read()).groups['${group}'];console.log(JSON.stringify(quizWallet(g,'${actor}',${now+10*minute})));`],{env:process.env,encoding:'utf8'});
    assert.equal(child.status,0,child.stderr);assert.equal(JSON.parse(child.stdout.trim().split('\n').at(-1)).donated,0);
    const owner={key:{...message(group).key,fromMe:true}};
    await startQuiz(message(group),now+minute);await stopQuiz(group);
    await resetDailyQuizUses(owner,'general',now+2*minute);
    const w=await wallet(group,now+2*minute);assert.equal(w.normal,5);assert.equal(w.donated,2);assert.equal(w.donationExpiresAt,now+11*minute);
    const p=await learningProfile(message(group),now+86400000);assert.equal(p.quizExtras,0);assert.equal(p.quizRemaining,5);
});
test('validade é limitada à meia-noite e extras antigos sem origem não recebem expiração retroativa',async()=>{
    const nearMidnight=Date.parse('2026-12-06T02:57:00Z'),midnight=Date.parse('2026-12-06T03:00:00Z'),group='midnight@g.us';
    await grantQuizUses(group,[actor],2,nearMidnight);assert.equal((await wallet(group,nearMidnight)).donationExpiresAt,midnight);
    await startQuiz(message(group),nearMidnight+minute);assert.equal((await wallet(group,nearMidnight+minute)).donationExpiresAt,midnight);
    await communityStore.update(s=>{const g=groupState(s,'legacy@g.us');g.quizDaily={date:'2026-12-05',counts:{},extras:{[actor]:7}};});
    assert.equal((await wallet('legacy@g.us',now+20*minute)).extras,7);
});
test('requisição inválida não renova prazo e grupos pausados também perdem doações vencidas',async()=>{
    const group='invalid@g.us';await grantQuizUses(group,[actor],3,now);
    await assert.rejects(startQuiz(message(group),now+minute,{theme:'tema inexistente'}),/Tema desconhecido/);
    assert.equal((await wallet(group,now+minute)).donationExpiresAt,now+10*minute);
    const {rememberGroup,updateGroup}=await import('../src/services/operationsService.js');
    await rememberGroup(group);await updateGroup(group,{enabled:false,disabledCommands:[]});
    await runCommunityTimers({now:now+10*minute,send});
    assert.equal((await state(group)).quizDaily.extras[actor],0);
});
test('migração de extras antigos sem jogos inicia dez minutos, conserva a quantidade e não renova em reinício',async()=>{
    const {migrateLegacyQuizDonations}=await import('../src/services/quizWalletService.js');
    const g={scores:{},quizDaily:{date:'2026-12-05',counts:{[actor]:50},extras:{[actor]:113}}};
    assert.equal(migrateLegacyQuizDonations(g,now),113);
    assert.equal(quizWallet(g,actor,now).donated,113);assert.equal(quizWallet(g,actor,now).donationExpiresAt,now+10*minute);
    assert.equal(migrateLegacyQuizDonations(g,now+9*minute),0);
    assert.equal(quizWallet(g,actor,now+9*minute).donationExpiresAt,now+10*minute);
    assert.equal(quizWallet(g,actor,now+10*minute).extras,0);
});
test('migração não transforma prêmios, saldos de outro dia ou doações vencidas em novo presente',async()=>{
    const {migrateLegacyQuizDonations}=await import('../src/services/quizWalletService.js');
    const games={scores:{},quizDaily:{date:'2026-12-05',counts:{},extras:{[actor]:7}},quizGameReceipts:[{id:'game',text:'Ganhou'}]};
    assert.equal(migrateLegacyQuizDonations(games,now),0);assert.equal(quizWallet(games,actor,now).donated,0);assert.equal(quizWallet(games,actor,now).extras,7);
    const old={quizDaily:{date:'2026-12-04',counts:{},extras:{[actor]:7}}};assert.equal(migrateLegacyQuizDonations(old,now),0);
    const expired={quizDaily:{date:'2026-12-05',counts:{},extras:{[actor]:3},donations:{[actor]:{amount:3,expiresAt:now}}}};
    assert.equal(migrateLegacyQuizDonations(expired,now),0);assert.equal(expired.quizDaily.extras[actor],0);
});
