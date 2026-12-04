import test,{mock} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
process.env.BOT_DATA_DIR=await fs.mkdtemp(path.join(os.tmpdir(),'bot-engagement-'));
process.env.BOT_NO_LISTEN='true';
const sent=[];let metadataFails=false;
const send=async(_instance,group,text)=>{sent.push({group,text});return {key:{id:crypto.randomUUID()}};};
mock.module('../src/services/evolutionApi.js',{namedExports:{sendMessage:send,sendReply:send,sendImage:send,sendPoll:send,sendSticker:send,
    downloadMedia:async()=>({}),fetchGroups:async()=>[],getGroupMetadata:async()=>{
        if(metadataFails)throw Error('offline');
        return {participants:[{jid:'111@s.whatsapp.net',lid:'900111@lid',isAdmin:true},{jid:'222@s.whatsapp.net',lid:'900222@lid'}]};
    }}});
const service=await import('../src/services/achievementService.js');
const {communityStore,groupState}=await import('../src/services/communityStore.js');
const {recordQuizAttempt}=await import('../src/services/learningService.js');
const {playQuizSolo,startQuizDuel,finishQuizDuel}=await import('../src/services/quizGamesService.js');
const {default:command}=await import('../src/commands/index.js');
const {visibleHelpCategories}=await import('../src/commands/help.js');
const ops=await import('../src/services/operationsService.js');
const {prepareMessageIdentity}=await import('../src/services/messageIdentityService.js');
const now=Date.parse('2026-12-03T15:00:00Z');
const message=(text,group='engagement@g.us',user='111@s.whatsapp.net')=>({key:{id:crypto.randomUUID(),remoteJid:group,participant:user},pushName:'Pessoa',message:{conversation:'!'+text}});
const run=async(text,group,user)=>{const m=message(text,group,user);await command(m,text,'general');return sent.at(-1)?.text;};
test.after(async()=>{mock.restoreAll();await fs.rm(process.env.BOT_DATA_DIR,{recursive:true,force:true});});

test('semana vira segunda à meia-noite de Brasília, sem apagar títulos',()=>{
    assert.equal(service.missionWeek(Date.parse('2026-12-07T02:59:59Z')),'2026-11-30');
    assert.equal(service.missionWeek(Date.parse('2026-12-07T03:00:00Z')),'2026-12-07');
    const g={};
    for(let i=0;i<12;i++)service.recordAchievement(g,'a',{id:'q'+i,type:'quiz',correct:i<5,now});
    for(let i=0;i<5;i++)service.recordAchievement(g,'a',{id:'g'+i,type:'game',now});
    const completed=service.achievementView(g,'a',now);
    assert.equal(completed.week.completed,true);assert.equal(completed.totals.weeks,1);assert.ok(completed.unlocked.dedicado);
    service.recordAchievement(g,'a',{id:'g4',type:'game',now});
    assert.equal(service.achievementView(g,'a',now).totals.games,5);
    const later=service.achievementView(g,'a',Date.parse('2026-12-07T03:00:00Z'));
    assert.equal(later.week.games,0);assert.equal(later.totals.weeks,1);assert.ok(later.unlocked.dedicado);
    for(let i=0;i<12;i++)service.recordAchievement(g,'a',{id:'next-q'+i,type:'quiz',correct:true,now:now+7*86400000});
    for(let i=0;i<5;i++)service.recordAchievement(g,'a',{id:'next-g'+i,type:'game',now:now+7*86400000});
    assert.equal(service.achievementView(g,'a',now+7*86400000).totals.weeks,2);
});

test('quiz e jogos creditam na mesma gravação, sem conceder bônus de saldo',async()=>{
    const group='atomic@g.us',actor='111@s.whatsapp.net';
    await communityStore.update(s=>{const g=groupState(s,group);recordQuizAttempt(g,actor,'Pessoa',{id:'round1',questionId:'q1',category:'Geral'},true,now);});
    const args={group,actors:[actor],game:'ppt',choice:'pedra',amount:1,id:'play1',now,pick:()=>0};
    await playQuizSolo(args);await playQuizSolo(args);
    let g=(await communityStore.read()).groups[group];
    assert.equal(service.achievementView(g,actor,now).totals.correct,1);
    assert.equal(service.achievementView(g,actor,now).totals.games,1);
    assert.deepEqual(g.quizDaily.extras,{[actor]:0});
    await assert.rejects(playQuizSolo({...args,id:'bad',choice:'invalido'}));
    g=(await communityStore.read()).groups[group];assert.equal(service.achievementView(g,actor,now).totals.games,1);
    await startQuizDuel({group,actors:[actor],targetActors:['222@s.whatsapp.net'],game:'duel',choice:'cara',amount:1,id:'invite',now});
    assert.equal(service.achievementView((await communityStore.read()).groups[group],actor,now).totals.games,1);
    await finishQuizDuel({group,actors:['222@s.whatsapp.net'],game:'duel',id:'accepted',now,pick:()=>0});
    await finishQuizDuel({group,actors:['222@s.whatsapp.net'],game:'duel',id:'accepted',now,pick:()=>0});
    g=(await communityStore.read()).groups[group];
    assert.equal(service.achievementView(g,actor,now).totals.games,2);
    assert.equal(service.achievementView(g,'222@s.whatsapp.net',now).totals.games,1);
});

test('consultas e PPT inválido não contam; jogos normais deduplicam por mensagem',async()=>{
    const group='normal@g.us',actor='111@s.whatsapp.net';
    await run('missoes',group);await run('conquistas',group);await run('ppt nada',group);
    assert.equal((await service.userAchievements(message('missoes',group))).totals.games,0);
    const m=message('dado',group);await command(m,'dado','general');await command(m,'dado','general');
    assert.equal((await service.userAchievements(m)).totals.games,1);
    await run('caraoucoroa',group);await run('ppt pedra',group);
    assert.equal((await service.userAchievements(m)).totals.games,3);
    assert.equal((await service.userAchievements(message('missoes','other@g.us'))).totals.games,0);
    assert.match(await run('titulo mestre',group),/ainda não desbloqueou/);
    assert.match(await run('titulo jogador',group),/Título selecionado/);
    assert.match(await run('perfil',group),/Bora Jogar/);
    const persisted=JSON.parse(await fs.readFile(path.join(process.env.BOT_DATA_DIR,'community.json'),'utf8'));
    assert.equal(persisted.groups[group].achievements[actor].title,'jogador');
    assert.match(await run('titulo remover',group),/removido/);
});

test('telefone e LID confirmados compartilham conquistas',async()=>{
    const group='identity@g.us',m=message('dado',group,'900111@lid');
    await prepareMessageIdentity(m,'general',{enrich:true});await service.bindAchievementIdentity(m);
    await service.recordSimpleGame(m,'general','dado');
    const phone=message('conquistas',group,'111@s.whatsapp.net');
    assert.equal((await service.userAchievements(phone)).totals.games,1);
    assert.equal((await service.userAchievements(m)).totals.games,1);
});

test('config exige administrador e falha fechada se não puder conferir',async()=>{
    const group='config-perms@g.us';await ops.rememberGroup(group);
    assert.match(await run('config desativar gato',group,'222@s.whatsapp.net'),/permissão/);
    assert.equal(await ops.groupAllows(group,'gato'),true);
    metadataFails=true;
    assert.match(await run('config desativar gato',group),/permissão/);
    metadataFails=false;
    assert.equal(await ops.groupAllows(group,'gato'),true);
});

test('config atualiza só o grupo atual, preserva concorrência e limites do painel',async()=>{
    const group='config@g.us',other='other-config@g.us';await ops.rememberGroup(group);await ops.rememberGroup(other);
    assert.match(await run('config desativar gato',group),/salva/);
    assert.equal(await ops.groupAllows(group,'gato'),false);assert.equal(await ops.groupAllows(other,'gato'),true);
    await Promise.all([ops.configureGroup(group,{type:'command',command:'chat',enabled:false}),ops.configureGroup(group,{type:'command',command:'ppt',enabled:false})]);
    assert.deepEqual(new Set((await ops.readOperations()).groups[group].disabledCommands),new Set(['gato','chat','ppt']));
    assert.match(await run('config ativar gato',group),/salva/);
    await run('config intervalo 10',group);await run('config limite 2',group);
    assert.equal(await ops.allowRate(group,'a',10000,'ping'),true);
    assert.equal(await ops.allowRate(group,'a',16000,'ping'),false);
    assert.equal(await ops.allowRate(group,'b',17000,'ping'),true);
    assert.equal(await ops.allowRate(group,'c',18000,'ping'),true);
    assert.equal(await ops.allowRate(group,'a',20000,'ping'),true);
    assert.equal(await ops.allowRate(group,'a',30000,'ping'),false);
    assert.equal(await ops.allowRate(other,'a',10000,'ping'),true);
    assert.equal(await ops.allowRate(other,'a',16000,'ping'),true);
    await ops.updateGroup(group,{enabled:true,disabledCommands:['chat']});
    assert.equal((await ops.readOperations()).groups[group].limits.cooldownSeconds,10);
    for(const text of ['config intervalo 0','config limite 101'])assert.match(await run(text,group),/número/);
    for(const target of ['config','ajuda','pausar','ban'])assert.match(await run('config desativar '+target,group),/protegido/);
    assert.match(await run('config desativar inexistente',group),/desconhecido/);
    await run('config intervalo padrao',group);await run('config limite padrao',group);
    assert.deepEqual((await ops.readOperations()).groups[group].limits,{});
});

test('ajuda por categoria respeita permissões e comandos desativados',async()=>{
    const member=visibleHelpCategories({disabled:['quiz','gato'],custom:['oi']});
    assert.equal(member.some(c=>c.id==='admin'),false);
    assert.equal(member.flatMap(c=>c.entries).some(([c])=>c==='quiz'||c==='gato'),false);
    const admin=visibleHelpCategories({admin:true}).find(c=>c.id==='admin').entries;
    assert.ok(admin.some(([c])=>c==='config'));assert.equal(admin.some(([c])=>c==='ban'),false);
    assert.ok(visibleHelpCategories({owner:true}).find(c=>c.id==='admin').entries.some(([c])=>c==='ban'));
    const group='help@g.us';await ops.rememberGroup(group);
    await ops.configureGroup(group,{type:'command',command:'quiz',enabled:false});
    assert.match(await run('ajuda',group,'222@s.whatsapp.net'),/Comandos Disponíveis/);
    const quiz=await run('ajuda quiz',group,'222@s.whatsapp.net');assert.doesNotMatch(quiz,/• !quiz /);assert.match(quiz,/!revisao/);
    const before=sent.length;await run('ajuda tudo',group,'111@s.whatsapp.net');
    assert.ok(sent.length>before);assert.ok(sent.slice(before).every(m=>m.text.length<=3500&&!m.text.includes('!ban')));
    assert.match(await run('ajuda inexistente',group),/Categoria indisponível/);
});
