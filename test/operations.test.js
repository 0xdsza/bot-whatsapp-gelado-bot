import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
process.env.BOT_DATA_DIR=await fs.mkdtemp(path.join(os.tmpdir(),'bot-operations-test-'));
process.env.BOT_NO_LISTEN='true';
process.env.ADMIN_PASSWORD='test-panel-password';
process.env.ADMIN_SESSION_SECRET='test-session-secret';
process.env.PUBLIC_URL='http://localhost:9199';
const ops=await import('../src/services/operationsService.js');
const perms=await import('../src/services/permissions.js');
const flows=await import('../src/services/flowService.js');
const cron=await import('../src/services/cronService.js');
const group='123@g.us';
const message={key:{id:'abc',remoteJid:group,participant:'111@s.whatsapp.net'},message:{conversation:'!ping'}};
test.after(async()=>fs.rm(process.env.BOT_DATA_DIR,{recursive:true,force:true}));
test('grupos persistem configuração e comando desabilitado',async()=>{
    await ops.rememberGroup(group,'Teste');
    assert.equal(await ops.groupAllows(group,'ping'),true);
    await ops.updateGroup(group,{enabled:true,disabledCommands:['ping']});
    assert.equal(await ops.groupAllows(group,'ping'),false);
    assert.equal(await ops.groupAllows(group,'gato'),true);
    const child=spawnSync(process.execPath,['--input-type=module','-e',`import {groupAllows} from './src/services/operationsService.js'; console.log(await groupAllows('${group}','ping'));`],{encoding:'utf8',env:process.env});
    assert.equal(child.status,0);assert.equal(child.stdout.trim(),'false');
    await ops.updateGroup(group,{enabled:true,disabledCommands:[]});
});
test('deduplicação persiste e diferencia grupos',async()=>{
    assert.equal(await ops.claimIncoming('general',message),true);
    assert.equal(await ops.claimIncoming('general',message),false);
    const child=spawnSync(process.execPath,['--input-type=module','-e',`import {claimIncoming} from './src/services/operationsService.js'; console.log(await claimIncoming('general',${JSON.stringify(message)}));`],{encoding:'utf8',env:process.env});
    assert.equal(child.stdout.trim(),'false');
    assert.equal(await ops.claimIncoming('general',{...message,key:{...message.key,remoteJid:'other@g.us'}}),true);
});
test('limite por pessoa inclui dono, sem bloquear outras pessoas',async()=>{
    await ops.updateSettings({defaultEnabled:true,cooldownSeconds:5,groupPerMinute:2});
    assert.equal(await ops.allowRate(group,'owner',10000),true);
    assert.equal(await ops.allowRate(group,'owner',11000),false);
    assert.equal(await ops.allowRate(group,'other',12000),true);
    assert.equal(await ops.allowRate(group,'third',18000),true);
    assert.equal(await ops.allowRate(group,'owner',16000),true);
    assert.equal(await ops.allowRate(group,'owner',22000),false);
});
test('jogador campeão não vira dono e owner commands bloqueiam sem consulta',async()=>{
    assert.equal(perms.isOwner(message),false);
    assert.equal(await perms.authorizeCommand('ban',message,'general'),false);
    assert.equal(await perms.authorizeCommand('clear',message,'general'),false);
    assert.equal(await perms.authorizeCommand('make',message,'general'),false);
    assert.equal(await perms.authorizeCommand('ban',{key:{fromMe:true}},'general'),true);
});
test('fluxo só aceita quem iniciou e permite cancelamento',()=>{
    flows.startFlow('cron',message,{minutes:1});
    assert.deepEqual(flows.getFlow('cron',message),{minutes:1});
    assert.equal(flows.getFlow('cron',{key:{...message.key,participant:'other@s.whatsapp.net'}}),null);
    flows.cancelFlow(message);assert.equal(flows.getFlow('cron',message),null);
});
test('agendamento sobrevive ao reinício e envia uma única vez',async()=>{
    const id=await cron.createSchedule({instance:'general',group,owner:'owner',type:'text',content:'Teste',dueAt:Date.now()+10000});
    const child=spawnSync(process.execPath,['--input-type=module','-e',`import {listSchedules} from './src/services/cronService.js'; console.log((await listSchedules()).some(j=>j.id==='${id}'));`],{encoding:'utf8',env:process.env});assert.equal(child.stdout.trim(),'true');
    let sends=0;
    const sendText=async()=>{sends++;};
    await cron.runDueJobs({sendText,now:Date.now()+20000});await cron.runDueJobs({sendText,now:Date.now()+20000});
    assert.equal(sends,1);assert.equal((await cron.listSchedules()).find(j=>j.id===id).status,'sent');
});
test('grupo pausado suspende envio e cancelamento persiste',async()=>{
    const id=await cron.createSchedule({instance:'general',group,owner:'owner',type:'text',content:'Teste',dueAt:Date.now()+10000});
    await ops.updateGroup(group,{enabled:false,disabledCommands:[]});
    await cron.runDueJobs({sendText:async()=>assert.fail('envio em grupo pausado'),now:Date.now()+20000});
    assert.equal((await cron.listSchedules()).find(j=>j.id===id).status,'pending');
    await cron.cancelSchedule(id);await ops.updateGroup(group,{enabled:true,disabledCommands:[]});
    await cron.runDueJobs({sendText:async()=>assert.fail('envio cancelado'),now:Date.now()+20000});
    assert.equal((await cron.listSchedules()).find(j=>j.id===id).status,'cancelled');
});
test('interrupção durante envio não dispara duplicação após reiniciar',async()=>{
    const file=path.join(process.env.BOT_DATA_DIR,'schedules.json');
    const saved=JSON.parse(await fs.readFile(file,'utf8'));
    saved.jobs.push({id:'interrupted',status:'sending',group,type:'text',content:'já pode ter sido enviado',dueAt:0});
    await fs.writeFile(file,JSON.stringify(saved));
    await cron.recoverSchedules();
    assert.equal((await cron.listSchedules()).find(j=>j.id==='interrupted').status,'uncertain');
    await cron.runDueJobs({sendText:async()=>assert.fail('envio incerto foi repetido'),now:Date.now()+60000});
});
test('comandos diferentes e outras pessoas são independentes; repetição da mesma pessoa é limitada',async()=>{
    await ops.updateSettings({defaultEnabled:true,cooldownSeconds:5,groupPerMinute:3});
    assert.equal(await ops.allowRate('sequence@g.us','owner',10000,'ping'),true);
    assert.equal(await ops.allowRate('sequence@g.us','owner',11000,'ajuda'),true);
    assert.equal(await ops.allowRate('sequence@g.us','owner',12000,'ajuda'),false);
    assert.equal(await ops.allowRate('sequence@g.us','owner',13000,'gato'),true);
    assert.equal(await ops.allowRate('sequence@g.us','other',14000,'ping'),true);
    assert.equal(ops.shouldWarnRate('sequence@g.us',15000),true);
    assert.equal(ops.shouldWarnRate('sequence@g.us',16000),false);
    assert.equal(ops.shouldWarnRate('sequence@g.us',16000,'other'),true);
});
test('ações de revisão, desafio e trocas têm chaves independentes para responder sem esperar o início',async()=>{
    const {commandRateKey}=await import('../src/services/operationsService.js');
    assert.notEqual(commandRateKey('revisao',[]),commandRateKey('revisao',['A']));
    assert.notEqual(commandRateKey('desafio',['aceitar']),commandRateKey('desafio',['A']));
    assert.notEqual(commandRateKey('trocar',['aceitar']),commandRateKey('trocar',['@pessoa']));
});
