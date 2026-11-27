import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
process.env.BOT_DATA_DIR=await fs.mkdtemp(path.join(os.tmpdir(),'bot-admin-test-'));
process.env.BOT_NO_LISTEN='true';
const {PANEL_PASSWORD}=await import('../src/config.js');
process.env.ADMIN_SESSION_SECRET='session-test-key';
process.env.PUBLIC_URL='http://localhost:9199';
process.env.NODE_ENV='test';
const {default:app}=await import('../src/index.js');
const {rememberGroup}=await import('../src/services/operationsService.js');
const {listSchedules}=await import('../src/services/cronService.js');
const server=app.listen(0,'127.0.0.1');
await new Promise(resolve=>server.on('listening',resolve));
const base=`http://127.0.0.1:${server.address().port}`;
let cookie;
const request=async(url,method='GET',body,extra={})=>fetch(base+'/admin'+url,{method,headers:{'Content-Type':'application/json','x-admin-request':'1',origin:process.env.PUBLIC_URL,...cookie?{cookie}:{},...extra},body:body===undefined?undefined:JSON.stringify(body)});
test.after(async()=>{await new Promise(r=>server.close(r));await fs.rm(process.env.BOT_DATA_DIR,{recursive:true,force:true});});
test('painel protege dados e rejeita senha errada',async()=>{
    assert.equal((await request('/api/state')).status,401);
    assert.equal((await request('/api/login','POST',{password:'wrong'})).status,401);
    const response=await request('/api/login','POST',{password:PANEL_PASSWORD});
    assert.equal(response.status,200);cookie=response.headers.get('set-cookie').split(';')[0];
    assert.match(response.headers.get('set-cookie'),/HttpOnly/);
    assert.match(response.headers.get('set-cookie'),/SameSite=Strict/);
});
test('rejeita escrita cross-site e valida configurações',async()=>{
    assert.equal((await request('/api/settings','PUT',{defaultEnabled:false,cooldownSeconds:1,groupPerMinute:10},{origin:'https://evil.example'})).status,403);
    assert.equal((await request('/api/settings','PUT',{defaultEnabled:false,cooldownSeconds:0,groupPerMinute:10})).status,400);
    assert.equal((await request('/api/settings','PUT',{defaultEnabled:false,cooldownSeconds:3,groupPerMinute:10})).status,200);
    await rememberGroup('ui@g.us','Grupo de teste');
    assert.equal((await request('/api/groups/ui%40g.us','PUT',{enabled:true,disabledCommands:['gato']})).status,200);
    const state=await (await request('/api/state')).json();
    assert.equal(state.groups['ui@g.us'].enabled,true);assert.equal(state.settings.defaultEnabled,false);
    assert.deepEqual(state.groups['ui@g.us'].disabledCommands,['gato']);
    assert.equal('seen'in state,false);assert.equal(JSON.stringify(state).includes(PANEL_PASSWORD),false);
});
test('cria e cancela agendamento pelo painel sem enviar mensagem real',async()=>{
    const response=await request('/api/schedules','POST',{group:'ui@g.us',text:'teste isolado',dueAt:Date.now()+60000});assert.equal(response.status,200);
    const {id}=await response.json();assert.ok((await listSchedules()).some(j=>j.id===id&&j.status==='pending'));
    assert.equal((await request('/api/schedules/'+id,'DELETE')).status,200);
    assert.equal((await listSchedules()).find(j=>j.id===id).status,'cancelled');
});
test('backup inclui dados e pode ser baixado com login',async()=>{
    const response=await request('/api/backups','POST');assert.equal(response.status,200);
    const {name}=await response.json();
    const download=await request('/api/backups/'+name);assert.equal(download.status,200);
    const data=JSON.parse(gunzipSync(Buffer.from(await download.arrayBuffer())).toString());
    assert.equal(data.version,1);assert.ok(data.files['operations.json']);assert.ok(data.files['schedules.json']);
    assert.equal(data.files['.env'],undefined);
});
test('logout bloqueia a sessão removida no navegador',async()=>{
    const response=await request('/api/logout','POST');assert.equal(response.status,200);assert.match(response.headers.get('set-cookie'),/Expires=Thu, 01 Jan 1970/);
    cookie='';assert.equal((await request('/api/state')).status,401);
});
test('restauração valida backup e recupera dados sem reativar envios antigos',async()=>{
    const {createBackup}=await import('../src/services/backupService.js');
    const {spawnSync}=await import('node:child_process');
    const {atomicJson}=await import('../src/services/storage.js');
    const file=path.join(process.env.BOT_DATA_DIR,'schedules.json');
    await atomicJson(file,{jobs:[{id:'restore-job',status:'pending',type:'text',content:'não reenviar',createdAt:Date.now(),dueAt:Date.now()+60000}]});
    const name=await createBackup();
    await atomicJson(file,{jobs:[]});
    const child=spawnSync(process.execPath,['scripts/restore-backup.js',name],{encoding:'utf8',env:{...process.env,BOT_MAINTENANCE_MODE:'true'}});
    assert.equal(child.status,0,child.stderr);
    const restored=JSON.parse(await fs.readFile(file,'utf8'));assert.equal(restored.jobs[0].status,'uncertain');
});
test('atividade autenticada expõe métricas agregadas e protege dados',async()=>{
    const login=await request('/api/login','POST',{password:PANEL_PASSWORD});assert.equal(login.status,200);cookie=login.headers.get('set-cookie').split(';')[0];
    const response=await request('/api/activity?group=isolated@g.us');assert.equal(response.status,200);
    const activity=await response.json();assert.equal(activity.count,0);assert.equal(activity.quiz.attempts,0);assert.ok(Array.isArray(activity.commands));assert.equal(activity.averageProcessingMs,null);
    const anonymous=await fetch(base+'/admin/api/activity');assert.equal(anonymous.status,401);
    const markup=await(await request('/')).text();assert.match(markup,/data-tab="activity"/);assert.match(markup,/id="activity-group"/);
});
