import test,{mock} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';
import {spawnSync} from 'node:child_process';
process.env.BOT_DATA_DIR=await fs.mkdtemp(path.join(os.tmpdir(),'bot-voteban-'));process.env.BOT_NO_LISTEN='true';process.env.BOT_OWNER_IDS='5511888800099';
const phone=i=>'55118888000'+String(i).padStart(2,'0'),lid=i=>String(980000+i)+'@lid';
const participants=Array.from({length:12},(_,i)=>({jid:phone(i)+'@s.whatsapp.net',lid:lid(i),...(i===6?{isAdmin:true}:{})}));
participants.push({jid:phone(99)+'@s.whatsapp.net',lid:lid(99)});
const sent=[],polls=[];let failPoll=false,failMetadata=false;
const send=async(instance,group,text)=>{sent.push({group,text});return {key:{id:crypto.randomUUID()}};};
const poll=async(instance,group,name,options,settings)=>{if(failPoll)throw Error('offline');const id='VB-'+polls.length;polls.push({id,group,name,options,settings});return {key:{id}};};
mock.module('../src/services/evolutionApi.js',{namedExports:{sendReply:send,sendMessage:send,sendImage:send,sendPoll:poll,sendSticker:send,downloadMedia:async()=>({}),fetchGroups:async()=>[],getGroupMetadata:async()=>{if(failMetadata)throw Error('offline');return {participants};}}});
const {processMessage}=await import('../src/index.js');
const {startVoteBan,castVoteBan,runVoteBanTimers}=await import('../src/services/voteBanService.js');
const {voteBanStore,checkBan,banUser,unbanUser}=await import('../src/services/imageRankService.js');
const {VOTE_BAN_OPTIONS,VOTE_BAN_WINDOW_MS,VOTE_BAN_TARGET_MS,VOTE_BAN_CREATOR_MS}=await import('../src/services/voteBanState.js');
const read=async()=>JSON.parse(await fs.readFile(path.join(process.env.BOT_DATA_DIR,'imageRank.json'),'utf8'));
const key=(group,i=0,id=crypto.randomUUID(),useLid=false)=>({remoteJid:group,participant:useLid?lid(i):phone(i)+'@s.whatsapp.net',id,fromMe:false});
const message=(group,creator=0,target=7)=>({key:key(group,creator),pushName:'Teste',message:{conversation:'!voteban @alvo'},contextInfo:{mentionedJid:[lid(target)]}});
const vote=(group,pollId,i,choice=0,id=crypto.randomUUID(),useLid=false)=>processMessage({key:key(group,i,id,useLid),message:{pollUpdateMessage:{pollCreationMessageKey:{id:pollId},vote:{selectedOptions:[VOTE_BAN_OPTIONS[choice]],encPayload:'x'}}}},'general');
const lastRound=async group=>Object.values((await read()).voteBans||{}).findLast(r=>r.group===group);
test.afterEach(async()=>{const {updateSettings}=await import('../src/services/operationsService.js');await updateSettings({defaultEnabled:true,cooldownSeconds:5,groupPerMinute:20});failPoll=false;failMetadata=false;try{for(const p of Object.keys((await read()).bannedUsers||{}))await unbanUser(p);}catch(error){if(error.code!=='ENOENT')throw error;}});
test.after(async()=>{mock.restoreAll();await fs.rm(process.env.BOT_DATA_DIR,{recursive:true,force:true});});

test('comando abre enquete: quatro SIM únicos banem por 30 minutos uma única vez',async()=>{
 const {updateSettings}=await import('../src/services/operationsService.js');await updateSettings({defaultEnabled:true,cooldownSeconds:120,groupPerMinute:1});
 const group='approve@g.us';await processMessage(message(group),'general');
 const p=polls.at(-1),r=await lastRound(group);assert.equal(r.status,'open');assert.equal(r.expiresAt-r.openedAt,VOTE_BAN_WINDOW_MS);assert.deepEqual(r.votes,{});
 assert.deepEqual(p.options,VOTE_BAN_OPTIONS);assert.deepEqual(p.settings,{hideParticipantName:true,messageVersion:6});assert.match(p.name,/4 votos SIM/);
 await vote(group,p.id,0);await vote(group,p.id,0,0,undefined,true);await vote(group,p.id,0,1);
 assert.equal(Object.keys((await lastRound(group)).votes).length,1,'telefone, LID e troca não duplicam voto');
 await vote(group,p.id,1);await vote(group,p.id,2);assert.equal(await checkBan(phone(7)),null);
 const before=Date.now();await vote(group,p.id,3);const after=Date.now();
 const ban=await checkBan([phone(7),String(980007)]);assert.ok(ban.until>=before+VOTE_BAN_TARGET_MS&&ban.until<=after+VOTE_BAN_TARGET_MS);
 assert.equal(await checkBan(phone(0)),null);assert.match(sent.at(-1).text,/aprovado: 4\/4/);
 const final=await lastRound(group);assert.equal(final.delivery,'sent');assert.equal(final.approved,true);
 const count=sent.length;await vote(group,p.id,8);await runVoteBanTimers();assert.equal(sent.length,count);assert.equal((await checkBan(phone(7))).until,ban.until);
 await processMessage({key:key('another@g.us',7),message:{conversation:'!ping'}},'general');assert.match(sent.at(-1).text,/banido/);
});

test('prazo sem quatro SIM bane o autor por 10 minutos; NÃO não contribui para o quórum',async()=>{
 const group='failed@g.us',r=await startVoteBan(message(group),'general');
 for(let i=0;i<3;i++)await vote(group,r.pollId,i);await vote(group,r.pollId,8,1);
 const state=await lastRound(group);assert.equal(Object.values(state.votes).filter(v=>v==='yes').length,3);
 await runVoteBanTimers({now:r.expiresAt});
 assert.equal(await checkBan(phone(7)),null);const ban=await checkBan(phone(0));assert.equal(ban.until,r.expiresAt+VOTE_BAN_CREATOR_MS);assert.match(sent.at(-1).text,/3\/4/);assert.match(sent.at(-1).text,/10 minutos/);
 await runVoteBanTimers({now:r.expiresAt+5000});assert.equal((await checkBan(phone(0))).until,ban.until);
});

test('administrador que abre votação malsucedida é isento, com papel registrado na abertura',async()=>{
 const group='admin@g.us',r=await startVoteBan(message(group,6),'general');assert.equal(r.adminExempt,true);
 await runVoteBanTimers({now:r.expiresAt});assert.equal(await checkBan(phone(6)),null);assert.equal(await checkBan(phone(7)),null);assert.match(sent.at(-1).text,/isento/);
});

test('validação não abre votações inválidas, concorrentes nem pune falha de envio',async()=>{
 const group='validation@g.us';
 await assert.rejects(startVoteBan({...message(group),contextInfo:{}},'general'),/Use !voteban/);
 await assert.rejects(startVoteBan(message(group,0,0),'general'),/si mesmo/);
 await assert.rejects(startVoteBan(message(group,0,99),'general'),/superadmin/);
 await assert.rejects(startVoteBan({...message(group),contextInfo:{mentionedJid:['555555555555@s.whatsapp.net']}},'general'),/confirmar/);
 const first=await startVoteBan(message(group),'general');await assert.rejects(startVoteBan(message(group,1,8),'general'),/Já existe/);
 await voteBanStore('cancel',{id:first.id}); // uma votação aberta não pode ser cancelada por esta operação interna
 assert.equal((await lastRound(group)).status,'open');
 failPoll=true;const failed='send-failed@g.us';await assert.rejects(startVoteBan(message(failed,3,8),'general'),/cancelado/);
 assert.equal((await lastRound(failed)).status,'cancelled');await runVoteBanTimers({now:Date.now()+600000});assert.equal(await checkBan(phone(3)),null);
});

test('votos desconhecidos, de fora do grupo, bloqueados e fora do prazo não aprovam',async()=>{
 const group='invalid-votes@g.us',r=await startVoteBan(message(group),'general');
 await vote(group,'WRONG',0);await vote(group,r.pollId,35);
 await banUser(phone(2),'manual','permanent');await vote(group,r.pollId,2);
 assert.deepEqual((await lastRound(group)).votes,{});
 for(let i=0;i<3;i++)await voteBanStore('vote',{id:r.id,group,pollId:r.pollId,phone:phone(i),choice:'yes'},r.openedAt+1);
 const accepted=await castVoteBan({key:key(group,5)},'general',{id:r.id,pollId:r.pollId,choice:'yes'},{now:r.expiresAt});
 assert.equal(accepted,false);assert.equal((await lastRound(group)).approved,false);assert.equal(await checkBan(phone(7)),null);
});

test('reinício preserva votação e resultado; recuperação não pune envios sem confirmação',async()=>{
 const group='restart@g.us',r=await startVoteBan(message(group),'general');await vote(group,r.pollId,1);
 const child=spawnSync(process.execPath,['--input-type=module','-e',`import {voteBanStore} from './src/services/imageRankService.js';await voteBanStore('recover');console.log(JSON.stringify(await voteBanStore('due',{},${r.expiresAt})));`],{env:process.env,encoding:'utf8'});
 assert.equal(child.status,0,child.stderr);const result=JSON.parse(child.stdout.trim()).find(x=>x.id===r.id);assert.equal(result.yes,1);assert.equal(result.approved,false);assert.equal(result.penalty.until,r.expiresAt+VOTE_BAN_CREATOR_MS);
 const prepare=await voteBanStore('prepare',{id:'UNCONFIRMED',group:'unconfirmed@g.us',creator:r.creator,target:r.target,adminExempt:false,instance:'general'});
 await voteBanStore('recover');await runVoteBanTimers({now:r.expiresAt});assert.equal((await read()).voteBans[prepare.id].status,'cancelled');
 const before=sent.length;await Promise.all([runVoteBanTimers({now:r.expiresAt}),runVoteBanTimers({now:r.expiresAt})]);assert.equal(sent.length,before);
});

test('bans existentes mais fortes e os dados anteriores são preservados',async()=>{
 const group='stronger@g.us',r=await startVoteBan(message(group),'general');
 await banUser(phone(7),'manual permanente','permanent');
 const before=await read();for(let i=0;i<6;i++)await voteBanStore('vote',{id:r.id,group,pollId:r.pollId,phone:phone(i),choice:'yes'},r.openedAt+1);
 assert.equal((await checkBan(phone(7))).reason,'manual permanente');assert.equal((await checkBan(phone(7))).until,null);
 const after=await read();assert.deepEqual(after.groups,before.groups);assert.deepEqual(after.quizPollVotes,before.quizPollVotes);
});

test('primeiro NÃO é definitivo e trocas não fabricam quatro votos positivos',async()=>{
 const group='first-vote@g.us',r=await startVoteBan(message(group,6),'general');
 await vote(group,r.pollId,0,1);
 for(let i=0;i<10;i++)await vote(group,r.pollId,0,i%2);
 assert.equal((await lastRound(group)).votes[phone(0)],'no');assert.equal(await checkBan(phone(0)),null);
 for(let i=1;i<=3;i++)await vote(group,r.pollId,i);
 assert.equal((await lastRound(group)).status,'open');assert.equal(await checkBan(phone(7)),null);
 await vote(group,r.pollId,4);assert.equal((await lastRound(group)).approved,true);assert.ok(await checkBan(phone(7)));
});

test('voto recebido antes do prazo conta mesmo quando a fila processa depois',async()=>{
 const group='queued@g.us',r=await startVoteBan(message(group),'general');
 for(let i=0;i<3;i++)await voteBanStore('vote',{id:r.id,group,pollId:r.pollId,phone:phone(i),choice:'yes'},r.openedAt+1);
 const now=r.expiresAt+500;
 const accepted=await castVoteBan({key:key(group,5),receivedAt:r.expiresAt-1},'general',{id:r.id,pollId:r.pollId,choice:'yes'},{now});
 assert.equal(accepted,true);assert.equal((await lastRound(group)).approved,true);assert.equal((await checkBan(phone(7))).until,now+VOTE_BAN_TARGET_MS);
});
