import test,{mock} from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';
process.env.BOT_DATA_DIR=await fs.mkdtemp(path.join(os.tmpdir(),'bot-promove-'));process.env.BOT_NO_LISTEN='true';
const owner='5522991013760',target='111',stranger='222';const sent=[];
const send=async(_instance,group,text)=>{sent.push(text);return {key:{id:crypto.randomUUID()}};};
mock.module('../src/services/evolutionApi.js',{namedExports:{sendReply:send,sendMessage:send,sendImage:send,sendPoll:send,sendSticker:send,downloadMedia:async()=>({}),fetchGroups:async()=>[],getGroupMetadata:async()=>({participants:[
    {jid:owner+'@s.whatsapp.net',lid:'91001@lid'},{jid:target+'@s.whatsapp.net',lid:'91002@lid'},{jid:stranger+'@s.whatsapp.net',lid:'91003@lid'}]})}});
const {default:command}=await import('../src/commands/index.js');
const {isQuizAdmin}=await import('../src/services/quizAccessService.js');
const {quizActorPolicy}=await import('../src/services/quizAccessService.js');
const {promotedQuizAdmins}=await import('../src/services/quizAdminStore.js');
const now=Date.now();
const m=(phone,group='promove@g.us')=>({key:{remoteJid:group,participant:phone+'@s.whatsapp.net',id:crypto.randomUUID()},pushName:'Teste'});
const mentioned=(phone,cmd)=>{const msg=m(owner);msg.contextInfo={mentionedJid:[phone+'@s.whatsapp.net']};return command(msg,`${cmd} @pessoa`,'general');};
test.after(async()=>{mock.restoreAll();await fs.rm(process.env.BOT_DATA_DIR,{recursive:true,force:true});});

test('!promove é exclusivo do superadmin e !rebaixa remove o promovido',async()=>{
    const nobody=m(stranger);nobody.contextInfo={mentionedJid:[target+'@s.whatsapp.net']};
    await command(nobody,'promove @pessoa','general');assert.match(sent.at(-1),/Apenas o superadmin pode promover/);
    assert.deepEqual(promotedQuizAdmins(),[]);
    await mentioned(target,'promove');assert.match(sent.at(-1),/ADMIN DE QUIZ PROMOVIDO/);
    assert.deepEqual(promotedQuizAdmins(),[target]);
    const targetMsg=m(target);
    assert.equal(isQuizAdmin(targetMsg),true);
    assert.equal(quizActorPolicy([target+'@s.whatsapp.net']).bonus,20);
    assert.equal(await (await import('../src/services/permissions.js')).authorizeCommand('ban',targetMsg,'general'),true);
    const persisted=JSON.parse(await fs.readFile(path.join(process.env.BOT_DATA_DIR,'quiz-admins.json'),'utf8'));
    assert.deepEqual(persisted.numbers,[target]);
    await mentioned(target,'promove');assert.match(sent.at(-1),/já é admin de quiz/);
    const strangerMsg=m(stranger);strangerMsg.contextInfo={mentionedJid:[stranger+'@s.whatsapp.net']};
    await command(strangerMsg,'rebaixa @pessoa','general');assert.match(sent.at(-1),/Apenas o superadmin pode rebaixar/);
    await mentioned(target,'rebaixa');assert.match(sent.at(-1),/ADMIN DE QUIZ REBAIXADO/);
    assert.deepEqual(promotedQuizAdmins(),[]);
    assert.equal(isQuizAdmin(targetMsg),false);
    assert.equal(quizActorPolicy([target+'@s.whatsapp.net']).bonus,0);
});

test('promoção sobrevive a reinício e admin de quiz fixo não é rebaixado',async()=>{
    await mentioned(target,'promove');assert.deepEqual(promotedQuizAdmins(),[target]);
    const reloaded=await import('../src/services/quizAdminStore.js?reload=1');
    assert.deepEqual(reloaded.promotedQuizAdmins(),[target]);
    assert.equal(reloaded.isQuizAdminNumber(target),true);
    assert.equal(reloaded.isQuizAdminNumber('5522991013760'),true);
    assert.equal(reloaded.isQuizAdminNumber('557381324721'),false);
    await mentioned('5522991013760','rebaixa');assert.match(sent.at(-1),/fixo da configuração/);
    assert.deepEqual(reloaded.promotedQuizAdmins(),[target]);
});

test('cargo promovido aparece no !admin junto aos cargos fixos',async()=>{
    const {formatAdminList}=await import('../src/commands/admin.js');
    const list=formatAdminList({subject:'Grupo',participants:[
        {id:owner+'@s.whatsapp.net'},{jid:target+'@s.whatsapp.net',lid:'91002@lid'},{id:stranger+'@s.whatsapp.net'}]});
    assert.match(list.text,/🎓 @111/);
    assert.match(list.text,/👑 @5522991013760/);
    assert.ok(!list.mentions.includes(stranger+'@s.whatsapp.net'));
});
