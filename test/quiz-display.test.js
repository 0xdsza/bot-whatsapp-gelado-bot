import test,{mock} from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';
process.env.BOT_DATA_DIR=await fs.mkdtemp(path.join(os.tmpdir(),'quiz-display-'));process.env.BOT_NO_LISTEN='true';
const replies=[],polls=[];let fails=false;
const send=async(_i,_g,text)=>{replies.push(text);return {key:{id:crypto.randomUUID()}};};
mock.module('../src/services/evolutionApi.js',{namedExports:{sendReply:send,sendMessage:send,sendImage:send,sendSticker:send,sendPoll:async(_i,g,name,values,...options)=>{if(fails)throw Error('offline');polls.push({g,name,values,options});return {key:{id:'MENU-'+polls.length}};},downloadMedia:async()=>({}),fetchGroups:async()=>[],sendButtons:async(_i,g,description,items)=>{if(fails)throw Error('offline');throw Error('não deve enviar botão');},getGroupMetadata:async()=>({participants:[]})}});
const {formatQuizExpiry}=await import('../src/services/quizExpiryText.js');
const {buildQuizReport,formatUsageReport}=await import('../src/services/quizReportService.js');
const {communityStore}=await import('../src/services/communityStore.js');
const {sendQuizNextMenu,quizNextButton}=await import('../src/services/quizNextMenuService.js');
const {default:profile}=await import('../src/commands/profile.js');
const now=Date.parse('2026-12-05T15:00:00Z'),actor='111@s.whatsapp.net';
test.after(async()=>{mock.restoreAll();await fs.rm(process.env.BOT_DATA_DIR,{recursive:true,force:true});});
test('prazo mostra tempo restante em minutos e segundos, horário e piso zero',()=>{
    assert.equal(formatQuizExpiry(now+504000,now),'expiram em *8min 24s* (às 12:08:24)');
    assert.match(formatQuizExpiry(now-1000,now),/\*0min 00s\*/);
    assert.match(formatQuizExpiry(now+12*3600000,now),/\*12h 00min 00s\*/);
});
test('usos mostra contagem tanto para doação quanto para extras antigos, inclusive superadmin',()=>{
    const owner='5522991013760@s.whatsapp.net';
    const g={scores:{},quizDaily:{date:'2026-12-05',counts:{},extras:{[actor]:7,[owner]:2},donations:{[actor]:{amount:4,expiresAt:now+504000}}}};
    const report=buildQuizReport(g,{participants:[{jid:actor,name:'Pessoa'},{jid:owner,name:'Dono'}]},now);
    const text=formatUsageReport(report);assert.match(text,/4 doados • expiram em \*8min 24s\*/);
    assert.match(text,/3 extras diários • expiram em \*12h 00min 00s\*/);
    assert.match(text,/2 extras diários • expiram em \*12h 00min 00s\*/);
    assert.equal(g.quizDaily.extras[actor],7);
});
test('perfil mostra tempo restante para extras antigos e para saldo doado',async t=>{
    t.mock.method(Date,'now',()=>now);
    const current=now,date=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(current);
    await communityStore.update(s=>{s.groups['profile@g.us']={quizDaily:{date,counts:{},extras:{[actor]:7},donations:{[actor]:{amount:4,expiresAt:current+504000}}}};});
    await profile({key:{remoteJid:'profile@g.us',participant:actor},pushName:'Pessoa'},'general',[],'perfil');
    assert.match(replies.at(-1),/Doações: 4 • expiram em \*8min \d\ds\*/);
    assert.match(replies.at(-1),/Outros extras: 3 • expiram em/);
});
test('menu é enquete de duas opções sem menção, citação ou botão',async()=>{
    const group='poll-menu@g.us';await communityStore.update(s=>{s.groups[group]={round:{id:'ROUND',status:'answered'}};});
    assert.equal(await sendQuizNextMenu('general',group,'ROUND'),true);
    const menu=(await communityStore.read()).groups[group].quizMenu;
    assert.equal(menu.kind,'poll');assert.deepEqual(polls.at(-1).values,['▶️ Nova pergunta','i miss u']);
    assert.deepEqual(polls.at(-1).options,[]);assert.equal(menu.buttonId,undefined);
    assert.equal(await sendQuizNextMenu('general',group,'WRONG'),false);
});
test('respostas dos botões antigos continuam restritas ao grupo e à rodada',async()=>{
    const group='old-button@g.us';const menu={id:'OLD',roundId:'ROUND',buttonId:'quiz-next:ROUND',kind:'button'};
    await communityStore.update(s=>{s.groups[group]={round:{id:'ROUND',status:'answered'},quizMenu:menu};});
    const response={selectedButtonId:menu.buttonId};
    assert.equal((await quizNextButton(group,response,{stanzaId:menu.id})).command,'quiz');
    assert.equal(await quizNextButton('other@g.us',response),null);
    assert.equal(await quizNextButton(group,response,{stanzaId:'WRONG'}),null);
    await communityStore.update(s=>{s.groups[group].round={id:'NEXT',status:'open'};});
    assert.equal(await quizNextButton(group,response),null);
});
test('falha da enquete oferece !quiz sem mencionar ninguém',async()=>{
    const group='fallback@g.us';await communityStore.update(s=>{s.groups[group]={round:{id:'FALLBACK',status:'answered'}};});
    fails=true;try{assert.equal(await sendQuizNextMenu('general',group,'FALLBACK'),false);}finally{fails=false;}
    assert.match(replies.at(-1),/Nova pergunta: envie \*!quiz\*/);
});
