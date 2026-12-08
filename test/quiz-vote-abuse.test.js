import test,{mock} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';
import {spawnSync} from 'node:child_process';
process.env.BOT_DATA_DIR=await fs.mkdtemp(path.join(os.tmpdir(),'bot-vote-abuse-'));
process.env.BOT_NO_LISTEN='true';process.env.BOT_OWNER_IDS='5511999900000';
const sent=[];
const reply=async(instance,group,text)=>{sent.push({group,text});return {key:{id:crypto.randomUUID()}};};
mock.module('../src/services/evolutionApi.js',{namedExports:{sendReply:reply,sendMessage:reply,sendImage:reply,sendPoll:reply,sendSticker:reply,downloadMedia:async()=>({}),fetchGroups:async()=>[],getGroupMetadata:async()=>({participants:[{jid:'5511999900000@s.whatsapp.net',lid:'990000@lid'},{jid:'5511999900001@s.whatsapp.net',lid:'990001@lid'}]})}});
const {processMessage}=await import('../src/index.js');
const {communityStore}=await import('../src/services/communityStore.js');
const community=await import('../src/services/communityService.js');
const {activateTimedQuiz}=await import('../src/services/timedQuizService.js');
const {recordQuizPollVote,checkBan,banUser,unbanUser,QUIZ_VOTE_BAN_MS}=await import('../src/services/imageRankService.js');
const {observeQuizVote}=await import('../src/services/quizVoteAbuseService.js');
const key=(group,participant='5511999900001@s.whatsapp.net',id=crypto.randomUUID())=>({remoteJid:group,participant,id,fromMe:false});
const open=async(group,pollId)=>{
 const {round}=await community.startQuiz({key:key(group)},Date.now(),undefined,{timed:true,unlimited:true});
 const options=community.quizPollOptions(round);await activateTimedQuiz(group,round.id,{id:pollId,options},Date.now());return options;
};
const vote=(group,pollId,options,participant,id)=>processMessage({key:key(group,participant,id),pushName:'Teste',message:{pollUpdateMessage:{pollCreationMessageKey:{id:pollId},vote:{encPayload:'x',selectedOptions:options}}}},'general');
const round=async group=>(await communityStore.read()).groups[group].round;
const db=async()=>JSON.parse(await fs.readFile(path.join(process.env.BOT_DATA_DIR,'imageRank.json'),'utf8'));
test.after(async()=>{mock.restoreAll();await fs.rm(process.env.BOT_DATA_DIR,{recursive:true,force:true});});

test('quarta troca gera ban de exatamente 5 minutos; duplicação e opção repetida não contam',async()=>{
 const group='abuse@g.us',options=await open(group,'ABUSE');
 await vote(group,'ABUSE',[options[0]]);const first=(await round(group)).responses[0];
 await vote(group,'ABUSE',[options[0]]);assert.equal((await db()).quizPollVotes[group].actors['5511999900001'].changes,0);
 await vote(group,'ABUSE',[options[1]],undefined,'CHANGE-1');
 await vote(group,'ABUSE',[options[0]],undefined,'CHANGE-1'); // mesma mensagem, conteúdo divergente: é duplicada
 assert.equal((await db()).quizPollVotes[group].actors['5511999900001'].changes,1);
 for(let i=2;i<=3;i++)await vote(group,'ABUSE',[options[i%2]],i%2?'990001@lid':undefined);
 assert.equal(await checkBan('5511999900001'),null);
 const before=Date.now();await vote(group,'ABUSE',[options[0]],'990001@lid');const after=Date.now();
 const ban=await checkBan(['5511999900001','990001']);assert.ok(ban);assert.ok(ban.until>=before+QUIZ_VOTE_BAN_MS&&ban.until<=after+QUIZ_VOTE_BAN_MS);
 assert.match(sent.at(-1).text,/banido.*todos os grupos/);assert.match(sent.at(-1).text,/4 alterações/);
 const current=await round(group);assert.equal(current.responses.length,1);assert.deepEqual(current.responses[0],first);assert.deepEqual(current.attempts,{[first.key]:'A'});
 const persisted=await db();assert.equal(persisted.quizPollVotes[group].actors['5511999900001'].changes,4);
 const restart=spawnSync(process.execPath,['--input-type=module','-e',"import {checkBan} from './src/services/imageRankService.js';console.log(JSON.stringify(await checkBan('990001')));"],{env:process.env,encoding:'utf8'});
 assert.equal(restart.status,0,restart.stderr);assert.equal(JSON.parse(restart.stdout.trim()).until,ban.until);
 await processMessage({key:key('other@g.us'),message:{conversation:'!ping'}},'general');assert.match(sent.at(-1).text,/banido/);
 await vote(group,'ABUSE',[options[0]]);assert.equal((await checkBan('990001')).until,ban.until,'não renova o prazo');
 await unbanUser('5511999900001',['990001']);
});

test('enquetes estranhas, opções ilegíveis, remoção e menu i miss u não geram contagem',async()=>{
 const group='ignored@g.us',options=await open(group,'IGNORE');
 await vote(group,'UNKNOWN',[options[0]]);await vote(group,'IGNORE',[]);await vote(group,'IGNORE',['inventada']);await vote(group,'IGNORE',[options[0],options[1]]);
 assert.equal((await db()).quizPollVotes[group],undefined);
 await community.stopQuiz(group);await vote(group,'IGNORE',[options[1]]);assert.equal((await db()).quizPollVotes[group],undefined);
 await communityStore.update(s=>{s.groups[group].quizMenu={id:'MENU',options:['▶️ Nova pergunta','i miss u']};});
 for(let i=0;i<10;i++)await vote(group,'MENU',['i miss u']);
 assert.equal((await db()).quizPollVotes[group],undefined);
});

test('nova enquete reinicia contador; progresso parcial resiste a reinício e expiração libera automaticamente',async()=>{
 const now=Date.now(),group='persistent@g.us',phone='5511999900002';
 for(let i=0;i<4;i++)await recordQuizPollVote({group,pollId:'ONE',phone,letter:i%2?'B':'A',eventId:'P'+i,now});
 assert.equal((await db()).quizPollVotes[group].actors[phone].changes,3);
 const restart=spawnSync(process.execPath,['--input-type=module','-e',`import {recordQuizPollVote} from './src/services/imageRankService.js';console.log(JSON.stringify(await recordQuizPollVote({group:'${group}',pollId:'ONE',phone:'${phone}',letter:'A',eventId:'RESTART',now:${now}})));`],{env:process.env,encoding:'utf8'});
 assert.equal(restart.status,0,restart.stderr);assert.equal((await db()).quizPollVotes[group].actors[phone].changes,4);
 await unbanUser(phone);
 await recordQuizPollVote({group,pollId:'TWO',phone,letter:'A',eventId:'NEW',now});assert.equal((await db()).quizPollVotes[group].actors[phone].changes,0);
 const old=now-QUIZ_VOTE_BAN_MS-1000;
 for(let i=0;i<6;i++)await recordQuizPollVote({group,pollId:'EXPIRED',phone,letter:i%2?'B':'A',eventId:'E'+i,now:old});
 assert.equal(await checkBan(phone),null);
});

test('ban preexistente não é substituído e proteção de identidade continua válida',async()=>{
 const phone='5511999900003',group='protected@g.us';await banUser(phone,'manual','permanent');
 const ban=await recordQuizPollVote({group,pollId:'P',phone,letter:'A',eventId:'P1'});assert.equal(ban.reason,'manual');assert.equal(ban.until,null);
 const options=await open(group,'PROTECTED');
 for(let i=0;i<7;i++)await vote(group,'PROTECTED',[options[i%2]],'990000@lid');assert.equal(await checkBan('5511999900000'),null);
 const forged={key:key(group,'nope@lid'),quizPollId:'PROTECTED'};assert.equal(await observeQuizVote(forged,'general','A'),null);
});

test('contador é separado por pessoa e grupo; quiz desativado não pune votos',async()=>{
 const now=Date.now();
 for(const [group,phone] of [['separate-a@g.us','5511999900010'],['separate-a@g.us','5511999900011'],['separate-b@g.us','5511999900010']]){
  for(let i=0;i<4;i++)await recordQuizPollVote({group,pollId:'SAME',phone,letter:i%2?'B':'A',eventId:group+phone+i,now});
  assert.equal(await checkBan(phone),null);
 }
 const group='disabled-quiz@g.us',options=await open(group,'DISABLED');
 const {updateGroup,rememberGroup}=await import('../src/services/operationsService.js');await rememberGroup(group);await updateGroup(group,{enabled:true,disabledCommands:['quiz']});
 for(let i=0;i<7;i++)await vote(group,'DISABLED',[options[i%2]]);
 assert.equal((await db()).quizPollVotes[group],undefined);assert.equal(await checkBan('5511999900001'),null);
});
test('quatro comandos incluem tentativas negadas e admins de quiz; superadmin fica isento',async()=>{
 const {promoteQuizAdmin}=await import('../src/services/quizAdminStore.js');
 const phone='5511999900001',group='command-burst@g.us';promoteQuizAdmin(phone);
 const command=id=>processMessage({key:key(group,phone+'@s.whatsapp.net',id),message:{conversation:'!ping'}},'general');
 await command('C1');await command('C2');await command('C2');await command('C3');
 assert.equal(await checkBan(phone),null);
 await command('C4');const ban=await checkBan(phone);assert.ok(ban);assert.match(ban.reason,/4 tentativas/);
 await unbanUser(phone,['990001']);
 for(let i=0;i<6;i++)await processMessage({key:key(group,'990000@lid','OWNER'+i),message:{conversation:'!ping'}},'general');
 assert.equal(await checkBan('5511999900000'),null);
});
