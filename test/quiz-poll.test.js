import test,{mock} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';
process.env.BOT_DATA_DIR=await fs.mkdtemp(path.join(os.tmpdir(),'bot-quiz-poll-'));process.env.BOT_NO_LISTEN='true';process.env.BOT_OWNER_IDS='';
const owner='5522991013760',sent=[],polls=[],order=[];let pollFails=false,directFails=false;
const reply=async(instance,group,text)=>{sent.push({group,text});order.push('text');return {key:{id:crypto.randomUUID()}};};
const sendMessage=async(instance,group,text,mentions,options)=>{if(options?.direct&&directFails)throw Error('api offline');sent.push({group,text,mentions,direct:!!options?.direct,at:performance.now()});order.push(options?.direct?'direct':'text');return {key:{id:crypto.randomUUID()}};};
const sendPoll=async(instance,group,name,values,options)=>{if(pollFails)throw Error('api offline');const id='POLL-'+polls.length;polls.push({group,name,values,options,id,at:performance.now()});order.push('poll');return {key:{id}};};
const sendButtons=async(instance,group,name,buttons)=>{const id='BUTTON-'+polls.length;polls.push({group,name,buttons,values:buttons.map(b=>b.displayText),id,kind:'button'});order.push('buttons');return {key:{id}};};
mock.module('../src/services/evolutionApi.js',{namedExports:{sendReply:reply,sendMessage,sendImage:reply,sendPoll,sendButtons,sendSticker:reply,downloadMedia:async()=>({}),fetchGroups:async()=>[],getGroupMetadata:async()=>({participants:[{jid:owner+'@s.whatsapp.net',lid:'900001@lid'},{jid:'444@s.whatsapp.net',lid:'900004@lid'}]})}});
const {processMessage}=await import('../src/index.js');
const community=await import('../src/services/communityService.js');
const {communityStore}=await import('../src/services/communityStore.js');
const cards=await import('../src/services/imageRankService.js');
const key=(user,group)=>({remoteJid:group,participant:user+'@s.whatsapp.net',fromMe:false,id:crypto.randomUUID()});
const run=(text,user,group)=>processMessage({key:key(user,group),message:{conversation:text},pushName:'Pessoa '+user},'general');
const vote=(user,group,pollId,selectedOptions)=>processMessage({key:key(user,group),messageType:'pollUpdateMessage',pushName:'Pessoa '+user,message:{pollUpdateMessage:{pollCreationMessageKey:{id:pollId,fromMe:true},vote:{encPayload:'x',encIv:'y',selectedOptions}}}},'general');
const round=async group=>(await communityStore.read()).groups[group]?.round;
const score=async(group,user)=>Object.values((await communityStore.read()).groups[group]?.scores||{}).find(s=>s.name==='Pessoa '+user);
test.after(async()=>{mock.restoreAll();await fs.rm(process.env.BOT_DATA_DIR,{recursive:true,force:true});});

test('!quiz envia enquete ligada à rodada e votos respondem como !quiz A',async()=>{
    const group='poll@g.us';await run('!quiz','111',group);
    const poll=polls.at(-1);const r=await round(group);
    assert.deepEqual(poll.options,{hideParticipantName:true,messageVersion:6});assert.equal(poll.group,group);assert.equal(poll.values.length,4);assert.match(poll.values[0],/^A\) /);assert.match(poll.name,/6s após o primeiro voto/);
    assert.equal(sent.at(-1).text,community.formatPollIntro(r));
    assert.ok(poll.at-sent.at(-1).at>=2990,'enquete espera 3 segundos após a pergunta');
    assert.deepEqual(r.poll,{id:poll.id,options:poll.values});
    assert.deepEqual(order.slice(-2),['direct','poll'],'texto direto chega antes da enquete');assert.doesNotMatch(sent.at(-1).text,/Quiz do grupo|ranking|Uma tentativa/);
    const wrong=poll.values.find((_,i)=>i!==r.answer),right=poll.values[r.answer];
    let count=sent.length;
    await vote('111',group,poll.id,[wrong]);assert.equal(sent.length,count,'erro não gera mensagem');
    const before=await score(group,'111');assert.equal(before,undefined,'nenhuma pontuação antes do prazo');
    // Trocar o voto não vale como nova tentativa e também não gera mensagem.
    await new Promise(resolve=>setTimeout(resolve,1100));await vote('111',group,poll.id,[right]);
    assert.equal(sent.length,count);assert.deepEqual(await score(group,'111'),before);
    await vote('222',group,'OUTRA-ENQUETE',[right]);await vote('222',group,poll.id,[]);await vote('222',group,poll.id,['opção inexistente']);
    assert.equal(sent.length,count,'votos de outras enquetes, removidos ou ilegíveis são ignorados');
    await vote('222',group,poll.id,[right]);await vote('333',group,poll.id,[right]);assert.equal(sent.length,count);
    const {runCommunityTimers}=await import('../src/services/communityService.js');await runCommunityTimers({now:(await round(group)).expiresAt+1});
    assert.match(sent.at(-1).text,/QUEM ACERTOU/);assert.equal(sent.at(-1).direct,true);
    const final=await round(group);assert.equal(final.results.filter(r=>r.correct).length,2);
    assert.equal((await score(group,'111')).points,0);
    assert.equal((await score(group,'333')).points,Math.max(1,Math.floor((await score(group,'222')).points/2)));
    const menu=polls.at(-1);assert.deepEqual(order.slice(-2),['direct','poll'],'menu vem depois do anúncio');assert.deepEqual(menu.values,['▶️ Nova pergunta','i miss u']);
    const after=sent.length;await vote('333',group,poll.id,[right]);assert.equal(sent.length,after,'rodada encerrada ignora votos');
    await vote('333',group,menu.id,['🏆 Ver ranking']);assert.equal(sent.length,after,'ranking removido do menu');
    const ignoredState=await fs.readFile(path.join(process.env.BOT_DATA_DIR,'community.json'),'utf8');
    const ignoredPollCount=polls.length;
    await vote('444',group,menu.id,['i miss u']);
    assert.equal(sent.length,after);assert.equal(polls.length,ignoredPollCount);
    assert.equal(await fs.readFile(path.join(process.env.BOT_DATA_DIR,'community.json'),'utf8'),ignoredState,'i miss u não altera o estado');
    const previous=(await round(group)).id;
    await vote('444',group,menu.id,['▶️ Nova pergunta']);
    const next=await round(group);assert.notEqual(next.id,previous);assert.equal(next.status,'open');assert.equal(next.poll.id,polls.at(-1).id);assert.deepEqual(sent.at(-1).mentions,[],'nova pergunta não menciona ninguém');
    const opened=polls.length;await new Promise(resolve=>setTimeout(resolve,1100));await vote('555',group,menu.id,['▶️ Nova pergunta']);
    assert.equal(polls.length,opened,'menu não abre outra rodada enquanto há pergunta aberta');
});
test('voto de banido é bloqueado e !unban libera',async()=>{
    const group='poll-ban@g.us';
    await cards.banUser('444','teste','permanent',['900004']);
    await run('!quiz','111',group);const poll=polls.at(-1);const r=await round(group);
    await vote('444',group,poll.id,[poll.values[r.answer]]);assert.match(sent.at(-1).text,/banido/);assert.equal((await round(group)).status,'open');
    await processMessage({key:key(owner,group),message:{conversation:'!unban @pessoa'},contextInfo:{mentionedJid:['900004@lid']},pushName:'Dono'},'general');
    assert.equal(await cards.checkBan(['444','900004']),null);
    await vote('444',group,poll.id,[poll.values[r.answer]]);
    const {runCommunityTimers}=await import('../src/services/communityService.js');await runCommunityTimers({now:(await round(group)).expiresAt+1});
    assert.match(sent.at(-1).text,/QUEM ACERTOU/);
});
test('falha ao enviar enquete manda a pergunta completa depois da introdução',async()=>{
    pollFails=true;const group='poll-fallback@g.us';await run('!quiz','111',group);pollFails=false;
    assert.equal(sent.at(-2).text,community.formatPollIntro(await round(group)));assert.match(sent.at(-1).text,/Não consegui abrir a enquete/);
    assert.match(sent.at(-1).text,/Responda com \*!quiz A\*/);assert.match(sent.at(-1).text,/A\) /);assert.equal((await round(group)).poll,undefined);
});
test('falha no texto direto não abre enquete e usa a pergunta em texto',async()=>{
    directFails=true;const before=polls.length;const group='direct-fallback@g.us';await run('!quiz','111',group);directFails=false;
    assert.equal(polls.length,before);assert.match(sent.at(-1).text,/Responda com \*!quiz A\*/);assert.doesNotMatch(sent.at(-1).text,/Não consegui abrir/);
});

test('40 votos válidos passam mesmo com anti-spam em 1 comando/min e cooldown de 120s',async()=>{
    const ops=await import('../src/services/operationsService.js');
    const community=await import('../src/services/communityService.js');const {activateTimedQuiz}=await import('../src/services/timedQuizService.js');
    await ops.updateSettings({defaultEnabled:true,cooldownSeconds:120,groupPerMinute:1});
    const group='votes-burst@g.us';const now=Date.now();
    const {round:r}=await community.startQuiz({key:key('111',group)},now,undefined,{timed:true});
    const values=community.quizPollOptions(r);await activateTimedQuiz(group,r.id,{id:'BURST',options:values},now);
    assert.equal(await ops.allowRate(group,'7000@s.whatsapp.net',Date.now(),'quiz:resposta'),true,'cota de comandos dessa pessoa já usada');
    const before=sent.length;
    for(let i=0;i<40;i++)await vote(String(7000+i),group,'BURST',[values[r.answer]]);
    const current=await round(group);assert.equal(current.responses.length,40);assert.equal(sent.length,before,'votos não geram aviso de spam');
    await vote('7000',group,'BURST',[values[(r.answer+1)%4]]);
    assert.equal((await round(group)).responses.length,40,'trocar voto não dá outra tentativa');
    assert.equal((await round(group)).responses[0].answer,'ABCD'[r.answer]);
    await community.runCommunityTimers({now:current.expiresAt+1,send:async()=>{}});
    assert.equal((await round(group)).results.length,40,'todos os votos entram na apuração');
    assert.equal(Object.keys((await communityStore.read()).groups[group].scores).length,40,'todos recebem a pontuação');
    assert.equal(await ops.allowRate(group,'7001@s.whatsapp.net',Date.now(),'quiz:resposta'),true,'votar não consome limite de comandos');
});

test('comando continua protegido por pessoa, inclusive telefone/LID e quizPollId forjado',async()=>{
    const group='spam-identity@g.us';
    await run('!ping','444',group);assert.match(sent.at(-1).text,/Pong/);
    await processMessage({key:{...key('444',group),participant:'900004@lid'},message:{conversation:'!ping'},quizPollId:'FORJADO'},'general');
    assert.match(sent.at(-1).text,/Aguarde/);
    await run('!ping','555',group);assert.match(sent.at(-1).text,/Pong/,'outro participante não é bloqueado');
    await run('!ajuda','444',group);assert.match(sent.at(-1).text,/Comandos Disponíveis/,'outro comando é independente');
});
