import test,{mock} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';
process.env.BOT_DATA_DIR=await fs.mkdtemp(path.join(os.tmpdir(),'bot-quiz-poll-'));process.env.BOT_NO_LISTEN='true';process.env.BOT_OWNER_IDS='';
const owner='5522991013760',sent=[],polls=[],order=[];let pollFails=false,directFails=false;
const reply=async(instance,group,text)=>{sent.push({group,text});order.push('text');return {key:{id:crypto.randomUUID()}};};
const sendMessage=async(instance,group,text,mentions,options)=>{if(options?.direct&&directFails)throw Error('api offline');sent.push({group,text,direct:!!options?.direct,at:performance.now()});order.push(options?.direct?'direct':'text');return {key:{id:crypto.randomUUID()}};};
const sendPoll=async(instance,group,name,values)=>{if(pollFails)throw Error('api offline');const id='POLL-'+polls.length;polls.push({group,name,values,id,at:performance.now()});order.push('poll');return {key:{id}};};
mock.module('../src/services/evolutionApi.js',{namedExports:{sendReply:reply,sendMessage,sendImage:reply,sendPoll,sendSticker:reply,downloadMedia:async()=>({}),fetchGroups:async()=>[],getGroupMetadata:async()=>({participants:[{jid:owner+'@s.whatsapp.net',lid:'900001@lid'},{jid:'444@s.whatsapp.net',lid:'900004@lid'}]})}});
const {processMessage}=await import('../src/index.js');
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
    assert.equal(poll.group,group);assert.equal(poll.values.length,4);assert.match(poll.values[0],/^A\) /);assert.equal(poll.name,'🗳️ Escolha sua resposta');
    assert.equal(sent.at(-1).text,`🧠 ${r.text}`);
    assert.ok(poll.at-sent.at(-1).at>=2990,'enquete espera 3 segundos após a pergunta');
    assert.deepEqual(r.poll,{id:poll.id,options:poll.values});
    assert.deepEqual(order.slice(-2),['direct','poll'],'texto direto chega antes da enquete');assert.doesNotMatch(sent.at(-1).text,/Quiz do grupo|ranking|Uma tentativa/);
    const wrong=poll.values.find((_,i)=>i!==r.answer),right=poll.values[r.answer];
    let count=sent.length;
    await vote('111',group,poll.id,[wrong]);assert.equal(sent.length,count,'erro não gera mensagem');
    const before=await score(group,'111');assert.equal(before.points,0,'elo não fica negativo');assert.equal((await communityStore.read()).groups[group].stats['111@s.whatsapp.net'].attempts,1);
    // Trocar o voto não vale como nova tentativa e também não gera mensagem.
    await new Promise(resolve=>setTimeout(resolve,1100));await vote('111',group,poll.id,[right]);
    assert.equal(sent.length,count);assert.deepEqual(await score(group,'111'),before);
    await vote('222',group,'OUTRA-ENQUETE',[right]);await vote('222',group,poll.id,[]);await vote('222',group,poll.id,['opção inexistente']);
    assert.equal(sent.length,count,'votos de outras enquetes, removidos ou ilegíveis são ignorados');
    await vote('222',group,poll.id,[right]);assert.match(sent.at(-1).text,/acertou/);assert.equal(sent.at(-1).direct,true);assert.equal((await round(group)).winner,'222@s.whatsapp.net');
    const menu=polls.at(-1);assert.deepEqual(order.slice(-2),['direct','poll'],'menu vem depois do anúncio');assert.deepEqual(menu.values,['▶️ Nova pergunta','🏆 Ver ranking']);
    const after=sent.length;await vote('333',group,poll.id,[right]);assert.equal(sent.length,after,'rodada encerrada ignora votos');
    await vote('333',group,menu.id,['🏆 Ver ranking']);assert.match(sent.at(-1).text,/Ranking do quiz/);
    const previous=(await round(group)).id;await vote('444',group,menu.id,['▶️ Nova pergunta']);
    const next=await round(group);assert.notEqual(next.id,previous);assert.equal(next.status,'open');assert.equal(next.poll.id,polls.at(-1).id);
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
    await vote('444',group,poll.id,[poll.values[r.answer]]);assert.match(sent.at(-1).text,/acertou/);
});
test('falha ao enviar enquete manda a pergunta completa depois da introdução',async()=>{
    pollFails=true;const group='poll-fallback@g.us';await run('!quiz','111',group);pollFails=false;
    assert.equal(sent.at(-2).text,`🧠 ${(await round(group)).text}`);assert.match(sent.at(-1).text,/Não consegui abrir a enquete/);
    assert.match(sent.at(-1).text,/Responda com \*!quiz A\*/);assert.match(sent.at(-1).text,/A\) /);assert.equal((await round(group)).poll,undefined);
});
test('falha no texto direto não abre enquete e usa a pergunta em texto',async()=>{
    directFails=true;const before=polls.length;const group='direct-fallback@g.us';await run('!quiz','111',group);directFails=false;
    assert.equal(polls.length,before);assert.match(sent.at(-1).text,/Responda com \*!quiz A\*/);assert.doesNotMatch(sent.at(-1).text,/Não consegui abrir/);
});
