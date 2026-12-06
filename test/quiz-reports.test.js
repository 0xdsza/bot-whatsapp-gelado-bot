import test,{mock} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
process.env.BOT_DATA_DIR=await fs.mkdtemp(path.join(os.tmpdir(),'quiz-reports-'));
const sent=[];
let metadata={subject:'Grupo',participants:[{jid:'111@s.whatsapp.net',lid:'901@lid',name:'Ana'},{jid:'557381324721@s.whatsapp.net',lid:'902@lid',name:'Kikas'},{jid:'5522991013760@s.whatsapp.net',name:'Dono'},{jid:'222@s.whatsapp.net',name:'Novo'}]};
mock.module('../src/services/evolutionApi.js',{namedExports:{getGroupMetadata:async()=>{if(metadata instanceof Error)throw metadata;return metadata;},sendReply:async(...args)=>sent.push(args)}});
const {buildQuizReport,formatUsageReport,formatAccuracyReport,reportPage}=await import('../src/services/quizReportService.js');
const {default:command}=await import('../src/commands/quizReports.js');
const {promoteQuizAdmin}=await import('../src/services/quizAdminStore.js');
promoteQuizAdmin('557381324721');
const now=Date.parse('2026-12-04T15:00:00Z');
const state={quizDaily:{date:'2026-12-04',counts:{'111@s.whatsapp.net':1,'901@lid':1},extras:{'901@lid':3},gameSpent:{'111@s.whatsapp.net':1}},stats:{'111@s.whatsapp.net':{name:'Ana',attempts:4,correct:2},'901@lid':{attempts:6,correct:3},'557381324721@s.whatsapp.net':{name:'Kikas',attempts:2,correct:2},'gone@s.whatsapp.net':{attempts:100,correct:100}},scores:{}};
test.after(async()=>{mock.restoreAll();await fs.rm(process.env.BOT_DATA_DIR,{recursive:true,force:true});});
test('current members, alias balances, roles and stats without mutating stored state',()=>{
 const before=structuredClone(state),r=buildQuizReport(state,metadata,now);
 assert.equal(r.rows.length,4);const ana=r.rows.find(r=>r.name==='Ana');
 assert.equal(ana.available,5);assert.equal(ana.used,2);assert.equal(ana.spent,1);assert.equal(ana.attempts,10);assert.equal(ana.correct,5);
 assert.equal(r.rows.find(r=>r.name==='Kikas').dailyLimit,25);assert.equal(r.rows.find(r=>r.name==='Dono').available,Infinity);
 assert.deepEqual(state,before);assert.match(formatUsageReport(r),/Disponíveis: \*5\*/);
 const ranking=formatAccuracyReport(r);assert.ok(ranking.indexOf('*Kikas*')<ranking.indexOf('*Ana*'));assert.match(ranking,/5\/10/);assert.doesNotMatch(ranking,/Novo|gone/);
});
test('Brazil midnight resets daily quota and extras but preserves lifetime accuracy',()=>{
 const r=buildQuizReport(state,metadata,Date.parse('2026-12-05T03:00:00Z'));
 const a=r.rows.find(r=>r.name==='Ana');assert.equal(a.available,5);assert.equal(a.used,0);assert.equal(a.extras,0);assert.equal(a.attempts,10);
});
test('pagination, tiebreaks, empty states and invalid membership',()=>{
 const rows=Array.from({length:21},(_,i)=>({key:String(i),name:'Pessoa '+String(i).padStart(2,'0'),available:5,used:0,spent:0,extras:0,dailyLimit:5,attempts:i?10:2,correct:i?5:1,accuracy:.5}));
 const report={name:'Grupo',date:'2026-12-04',rows};
 assert.equal(reportPage(rows,'2').rows.length,10);assert.equal(reportPage(rows,'3').rows.length,1);
 for(const page of ['0','-1','1.5','4','abc'])assert.throws(()=>reportPage(rows,page));
 assert.match(formatUsageReport(report,'2'),/!usos 3/);assert.match(formatAccuracyReport(report),/!precisao 2/);
 assert.ok(formatAccuracyReport(report).indexOf('Pessoa 01')<formatAccuracyReport(report).indexOf('Pessoa 02'));
 assert.doesNotMatch(formatAccuracyReport(report),/Pessoa 00/);
 assert.match(formatAccuracyReport({...report,rows:[]}),/Ainda/);assert.throws(()=>buildQuizReport({},{}));
});
test('commands reply once and handle metadata failures without leaking error details',async()=>{
 const message={key:{remoteJid:'test@g.us',id:'request'}};
 await command(message,'general',[],'usos');assert.match(sent.at(-1)[2],/USOS DE QUIZ/);
 await command(message,'general',[],'precisao');assert.match(sent.at(-1)[2],/Ainda/);
 metadata=new Error('secret');await command(message,'general',[],'usos');assert.doesNotMatch(sent.at(-1)[2],/secret/);assert.match(sent.at(-1)[2],/Tente novamente/);assert.equal(sent.length,3);
});
