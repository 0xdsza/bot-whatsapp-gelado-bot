import test,{mock} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';
process.env.BOT_DATA_DIR=await fs.mkdtemp(path.join(os.tmpdir(),'bot-moderation-'));process.env.BOT_NO_LISTEN='true';process.env.BOT_OWNER_IDS='';
const owner='5522991013760',sent=[];let downloads=0,metadataFails=false;
const reply=async(instance,group,text)=>{sent.push({group,text});return {key:{id:crypto.randomUUID()}};};
mock.module('../src/services/evolutionApi.js',{namedExports:{sendReply:reply,sendMessage:reply,sendImage:reply,sendPoll:reply,sendSticker:reply,downloadMedia:async()=>{downloads++;return {base64:'eA=='};},fetchGroups:async()=>[],getGroupMetadata:async()=>{if(metadataFails)throw Error('offline');return {participants:[{jid:owner+'@s.whatsapp.net',lid:'900001@lid'},{jid:'222@s.whatsapp.net',lid:'900002@lid',isAdmin:true},{jid:'333@s.whatsapp.net',lid:'900003@lid'}]};}}});
const {processMessage}=await import('../src/index.js');
const {default:dispatch}=await import('../src/commands/index.js');
const {isOwner}=await import('../src/services/permissions.js');
const ops=await import('../src/services/operationsService.js');
const cards=await import('../src/services/imageRankService.js');
const {startFlow,getFlow}=await import('../src/services/flowService.js');
const root=path.join(process.env.BOT_DATA_DIR,'imageRank.json');
const read=async()=>JSON.parse(await fs.readFile(root,'utf8'));
const message=(text,user=owner,group='controls@g.us',mentions=[])=>({key:{remoteJid:group,participant:user.includes('@')?user:user+'@s.whatsapp.net',fromMe:false,id:crypto.randomUUID()},message:{conversation:text},contextInfo:{mentionedJid:mentions},pushName:'Pessoa'});
const run=async(text,user=owner,group='controls@g.us',mentions=[])=>{const m=message(text,user,group,mentions);await processMessage(m,'general');return m;};
test.after(async()=>{mock.restoreAll();await fs.rm(process.env.BOT_DATA_DIR,{recursive:true,force:true});});
test('telefone declarado é superadmin sem fromMe; LID só ganha privilégios após verificação',async()=>{
    assert.equal(isOwner(message('!pausar')),true);
    assert.equal(isOwner(message('!pausar',owner+':7@s.whatsapp.net')),true);
    const spoof=message('!pausar','333');spoof.contextInfo.mentionedJid=[owner+'@s.whatsapp.net'];spoof.pushName=owner;spoof.identity={phone:owner};assert.equal(isOwner(spoof),false);
    assert.equal(isOwner(message('!pausar',owner+'@lid')),false);
    const group='lid-controls@g.us';await run('!pausar','900001@lid',group);assert.equal((await ops.readOperations()).groups[group].enabled,false);
    await run('!continuar','900001@lid',group);assert.equal((await ops.readOperations()).groups[group].enabled,true);
});
test('pausa é local e continuar funciona em grupo/comando desativado e com limite atingido',async()=>{
    const group='pause@g.us';await ops.rememberGroup(group);await ops.rememberGroup('untouched@g.us');
    await ops.updateGroup(group,{enabled:true,disabledCommands:['continuar','bot']});
    await run('!pausar',owner,group);assert.equal((await ops.readOperations()).groups[group].enabled,false);
    const before=sent.length;await run('!ping','333',group);await run('!continuar','222',group);assert.equal(sent.length,before);
    assert.equal((await ops.readOperations()).groups['untouched@g.us'].enabled,true);
    await run('!CONTINUAR',owner,group);const state=await ops.readOperations();assert.equal(state.groups[group].enabled,true);assert.deepEqual(state.groups[group].disabledCommands,['continuar','bot']);
    await run('!bot pausar',owner,group);await run('!bot continuar',owner,group);assert.equal((await ops.readOperations()).groups[group].enabled,true);
    await run('!pausar','222',group);assert.equal((await ops.readOperations()).groups[group].enabled,true);
});
test('ban por LID impede comandos por telefone em qualquer grupo e bloqueia mídia, fluxo e reações',async()=>{
    const group='ban-global@g.us';await run('!ban @pessoa perm spam',owner,group,['900002@lid']);
    assert.ok(await cards.checkBan('222'));assert.ok(await cards.checkBan('900002'));
    const record=(await read()).bannedUsers['222'];assert.deepEqual(new Set(record.aliases),new Set(['222','900002']));
    const before=sent.length;await run('!ping','222','elsewhere@g.us');assert.equal(sent.length,before+1);assert.match(sent.at(-1).text,/banido de usar o bot/);assert.doesNotMatch(sent.at(-1).text,/Pong/);
    const media=message('','222',group);media.message={imageMessage:{caption:'Foto'}};startFlow('register',media,{});
    await processMessage(media,'general');assert.equal(downloads,0);assert.equal(getFlow('register',media),null);
    let state=await read();state.groups[group]={images:[{id:'card',name:'Carta',score:0}],messageMap:{tracked:'card'}};await fs.writeFile(root,JSON.stringify(state));
    const reaction=message('','222',group);reaction.message={reactionMessage:{key:{id:'tracked'},text:'❤️'}};await processMessage(reaction,'general');assert.equal((await read()).groups[group].images[0].score,0);
    const direct=message('!quiz','900002@lid','direct-dispatch@g.us');await dispatch(direct,'quiz','general');assert.match(sent.at(-1).text,/banido/);
    await run('!desbanir @pessoa',owner,group,['222@s.whatsapp.net']);assert.equal(await cards.checkBan(['222','900002']),null);
    await run('!ping','900002@lid','after-unban@g.us');assert.match(sent.at(-1).text,/Pong/);
});
test('bans antigos sem aliases são reconhecidos e migrados sem prolongar a duração',async()=>{
    const state=await read(),until=Date.now()+3600000;state.bannedUsers['900003']={reason:'legado',until};await fs.writeFile(root,JSON.stringify(state));
    await run('!ping','333','legacy-ban@g.us');assert.match(sent.at(-1).text,/banido/);
    const updated=(await read()).bannedUsers['333'];assert.equal(updated.until,until);assert.ok(updated.aliases.includes('900003'));assert.equal((await read()).bannedUsers['900003'],undefined);
    await run('!ban unban @pessoa',owner,'legacy-ban@g.us',['900003@lid']);assert.equal(await cards.checkBan('333'),null);
});
test('ban temporário expira, duração inválida não grava e superadmin está protegido',async()=>{
    const group='validation@g.us';await run('!ban @pessoa perm teste',owner,group,['900001@lid']);assert.match(sent.at(-1).text,/superadmin não pode/);assert.equal(await cards.checkBan(owner),null);
    await run('!ban @pessoa 24spam teste',owner,group,['333@s.whatsapp.net']);assert.match(sent.at(-1).text,/Duração inválida/);assert.equal(await cards.checkBan('333'),null);
    await cards.banUser('333','temporário',1,['900003']);const state=await read();state.bannedUsers['333'].until=Date.now()-1;await fs.writeFile(root,JSON.stringify(state));
    await run('!ping','333',group);assert.match(sent.at(-1).text,/Pong/);assert.equal(await cards.checkBan('333'),null);
});
test('falha de metadados não libera LID desconhecido e não concede privilégio por nome',async()=>{
    metadataFails=true;const group='offline-validation@g.us';await run('!pausar','999999@lid',group);assert.equal((await ops.readOperations()).groups[group].enabled,true);assert.doesNotMatch(sent.at(-1).text,/Bot pausado/);metadataFails=false;
});
test('comandos administrativos em legenda usam o comando real, inclusive desbanir',async()=>{
    const group='caption-admin@g.us';
    const runCaption=async(text,mentions=[])=>{const m=message('',owner,group,mentions);m.message={imageMessage:{caption:text}};await processMessage(m,'general');};
    await runCaption('!pausar');assert.equal((await ops.readOperations()).groups[group].enabled,false);
    await runCaption('!retomar');assert.equal((await ops.readOperations()).groups[group].enabled,true);
    await runCaption('!ban @pessoa perm teste',['222@s.whatsapp.net']);assert.ok(await cards.checkBan('222'));
    await runCaption('!desbanir @pessoa',['900002@lid']);assert.equal(await cards.checkBan('222'),null);
});
test('concessão de usos confere permissão e identidade; superadmin não tem teto de 100',async()=>{
    const group='grant-quiz@g.us';const {communityStore}=await import('../src/services/communityStore.js');
    await dispatch(message('!quiz dar @pessoa 3','222',group,['900003@lid']),'quiz dar @pessoa 3','general');
    assert.match(sent.at(-1).text,/Apenas o superadmin/);assert.equal((await communityStore.read()).groups[group]?.quizDaily,undefined);
    await dispatch(message('!quiz dar @pessoa 3','900001@lid',group,['900003@lid']),'quiz dar @pessoa 3','general');
    assert.match(sent.at(-1).text,/recebeu 3 usos extras/);
    const daily=(await communityStore.read()).groups[group].quizDaily;
    assert.equal(daily.extras['333@s.whatsapp.net'],3);assert.equal(daily.extraAliases['900003@lid'],'333@s.whatsapp.net');
    await dispatch(message('!perfil','900003@lid',group),'perfil','general');assert.match(sent.at(-1).text,/restam 8 \(3 extras\)/);
    for(const input of ['quiz dar @pessoa 0','quiz dar @pessoa 1.5','quiz dar @pessoa']){
        await dispatch(message('!'+input,owner,group,['900003@lid']),input,'general');assert.match(sent.at(-1).text,/inteiro positivo/);
    }
    assert.deepEqual((await communityStore.read()).groups[group].quizDaily,daily);
    await dispatch(message('!quiz dar @pessoa 101',owner,group,['900003@lid']),'quiz dar @pessoa 101','general');
    assert.equal((await communityStore.read()).groups[group].quizDaily.extras['333@s.whatsapp.net'],104);
    await dispatch(message('!quiz dar @pessoa 2',owner,group,[]),'quiz dar @pessoa 2','general');assert.match(sent.at(-1).text,/Mencione uma pessoa/);
});
