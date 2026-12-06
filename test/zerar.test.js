import test,{mock} from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';
process.env.BOT_DATA_DIR=await fs.mkdtemp(path.join(os.tmpdir(),'bot-zerar-'));process.env.BOT_NO_LISTEN='true';
const owner='5522991013760',quizAdmin='557381324721',sent=[];
const send=async(_i,g,text)=>{sent.push(text);return {key:{id:crypto.randomUUID()}};};
mock.module('../src/services/evolutionApi.js',{namedExports:{sendMessage:send,sendReply:send,sendPoll:send,sendImage:send,sendSticker:send,downloadMedia:async()=>({}),fetchGroups:async()=>[],getGroupMetadata:async()=>({participants:[{jid:owner+'@s.whatsapp.net',lid:'68771637104742@lid'},{jid:quizAdmin+'@s.whatsapp.net',lid:'170312935182352@lid'},{jid:'222@s.whatsapp.net',isAdmin:true}]})}});
const {resetDailyQuizUses}=await import('../src/services/quizResetService.js');
const {communityStore,groupState}=await import('../src/services/communityStore.js');
const {quizWallet}=await import('../src/services/quizWalletService.js');
const {brazilDay}=await import('../src/services/learningService.js');
const {default:command}=await import('../src/commands/index.js');
const {processMessage}=await import('../src/index.js');
const ops=await import('../src/services/operationsService.js');
const {promoteQuizAdmin}=await import('../src/services/quizAdminStore.js');
promoteQuizAdmin(quizAdmin);
const now=Date.parse('2026-12-04T18:00:00Z');
const message=(user=owner,group='reset@g.us')=>({key:{remoteJid:group,participant:user.includes('@')?user:user+'@s.whatsapp.net',id:crypto.randomUUID()},message:{conversation:'!zerar'}});
test.after(async()=>{mock.restoreAll();await fs.rm(process.env.BOT_DATA_DIR,{recursive:true,force:true});});

test('zerar renova todos os usuários só do grupo atual e preserva extras, pontos, missões e orçamento',async()=>{
    const actors=['111@s.whatsapp.net','222@s.whatsapp.net',quizAdmin+'@s.whatsapp.net'];
    await communityStore.update(s=>{
        const g=groupState(s,'reset@g.us');g.quizDaily={date:brazilDay(now),counts:{[actors[0]]:5,[actors[1]]:3,[actors[2]]:25},gameSpent:{[actors[0]]:1},extras:{[actors[0]]:2},extraAliases:{'900111@lid':actors[0]},gameReceipts:['keep']};
        g.scores[actors[0]]={name:'Pessoa',points:100,wins:10};g.stats[actors[0]]={attempts:20,correct:10};g.achievements={keep:true};g.round={id:'active',status:'open'};
        s.quizGrants={date:brazilDay(now),actors:{[quizAdmin]:{used:50,count:2,receipts:[]}}};
        groupState(s,'other@g.us').quizDaily={date:brazilDay(now),counts:{[actors[0]]:5}};
    });
    const before=await communityStore.read();assert.equal(await resetDailyQuizUses(message(),'general',now),true);
    const after=await communityStore.read(),g=after.groups['reset@g.us'];
    assert.deepEqual(g.quizDaily.counts,{});assert.deepEqual(g.quizDaily.gameSpent,{});
    for(const key of ['scores','stats','achievements','round'])assert.deepEqual(g[key],before.groups['reset@g.us'][key]);
    for(const key of ['extras','extraAliases','gameReceipts'])assert.deepEqual(g.quizDaily[key],before.groups['reset@g.us'].quizDaily[key]);
    assert.deepEqual(after.quizGrants,before.quizGrants);assert.deepEqual(after.groups['other@g.us'],before.groups['other@g.us']);
    assert.equal(quizWallet(g,actors[0]).used,0);assert.equal(quizWallet(g,'900111@lid').available,7);assert.equal(quizWallet(g,actors[2]).available,25);
    const disk=JSON.parse(await fs.readFile(path.join(process.env.BOT_DATA_DIR,'community.json'),'utf8'));assert.deepEqual(disk.groups['reset@g.us'].quizDaily.counts,{});
});

test('repetir a mesma mensagem não apaga consumos posteriores; nova mensagem pode renovar de novo',async()=>{
    const m=message();await resetDailyQuizUses(m,'general',now);
    await communityStore.update(s=>{s.groups['reset@g.us'].quizDaily.counts['111@s.whatsapp.net']=2;});
    assert.equal(await resetDailyQuizUses(m,'general',now+1),false);
    assert.equal((await communityStore.read()).groups['reset@g.us'].quizDaily.counts['111@s.whatsapp.net'],2);
    assert.equal(await resetDailyQuizUses(message(),'general',now+2),true);
    assert.deepEqual((await communityStore.read()).groups['reset@g.us'].quizDaily.counts,{});
});

test('membro, admin do WhatsApp e admin do quiz não recebem permissão de zerar',async()=>{
    const before=await communityStore.read();
    for(const user of ['111','222',quizAdmin]){
        await assert.rejects(resetDailyQuizUses(message(user),'general',now),/superadmin/);
        await command(message(user),'zerar','general');assert.match(sent.at(-1),/permissão/);
    }
    assert.deepEqual(await communityStore.read(),before);
});

test('superadmin com LID usa zerar mesmo no grupo pausado e com comando desativado',async()=>{
    const group='paused@g.us';await ops.rememberGroup(group);await ops.updateGroup(group,{enabled:false,disabledCommands:['zerar']});
    await communityStore.update(s=>{groupState(s,group).quizDaily={date:brazilDay(),counts:{'111@s.whatsapp.net':5}};});
    await processMessage(message('68771637104742@lid',group),'general');
    assert.match(sent.at(-1),/USOS DO QUIZ RENOVADOS/);assert.deepEqual((await communityStore.read()).groups[group].quizDaily.counts,{});
    assert.equal(await ops.groupAllows(group),false);
});
