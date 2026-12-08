import {quizPoints} from '../src/services/quizScoring.js';
import test,{mock} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
process.env.BOT_DATA_DIR=await fs.mkdtemp(path.join(os.tmpdir(),'bot-commands-test-'));
process.env.BOT_NO_LISTEN='true';
const messages=[];
const image=(await sharp({create:{width:20,height:20,channels:3,background:'blue'}}).png().toBuffer()).toString('base64');
const sent=async(instance,group,text)=>{messages.push({group,text});return {key:{id:'sent-image'}};};
mock.module('../src/services/evolutionApi.js',{namedExports:{
    sendMessage:sent,sendReply:sent,sendImage:sent,sendSticker:sent,sendPoll:sent,sendButtons:sent,
    downloadMedia:async()=>({base64:image,mimetype:'image/png'}),
    getGroupMetadata:async()=>({participants:[{jid:'111@s.whatsapp.net',isAdmin:true},{jid:'222@s.whatsapp.net',isAdmin:false}]}),fetchGroups:async()=>[]
}});
const {default:command}=await import('../src/commands/index.js');
const rank=await import('../src/services/imageRankService.js');
const ops=await import('../src/services/operationsService.js');
const group='games@g.us';
const msg=(text,user='111',fromMe=false)=>({key:{remoteJid:group,id:crypto.randomUUID(),participant:user+'@s.whatsapp.net',fromMe},message:{conversation:'!'+text}});
const execute=async(text,user='111',fromMe=false)=>{const message=msg(text,user,fromMe);await command(message,text,'general');return messages.at(-1)?.text;};
test.after(async()=>{mock.restoreAll();await fs.rm(process.env.BOT_DATA_DIR,{recursive:true,force:true});});
test('jogos geram respostas sem erro e persistem limites',async()=>{
    for(const cmd of ['dado','caraoucoroa','ppt pedra','dice 4','roleta','caixa','raspadinha','tesouro','slot','meteoro','adm 42','profile']){
        const result=await execute(cmd);assert.equal(typeof result,'string',cmd);assert.doesNotMatch(result,/Erro ao|Ocorreu um erro/,cmd);
    }
    const result=await execute('caixa');assert.match(result,/já abriu/);
    const db=JSON.parse(await fs.readFile(path.join(process.env.BOT_DATA_DIR,'imageRank.json'),'utf8'));assert.equal(db.groups[group].luckyBoxUsage['111'].used,true);
});
test('admin de grupo marca todos, membro não e dono pode criar comandos',async()=>{
    let before=messages.length;await execute('everyone','222');assert.equal(messages.length,before+1);assert.match(messages.at(-1).text,/exige permissão/);
    await execute('everyone','111');assert.match(messages.at(-1).text,/Atenção todos/);
    assert.match(await execute('make teste','222'),/exige permissão/);
    await execute('make teste','111',true);assert.match(messages.at(-1).text,/envie o texto ou a figurinha/);
});
test('registro de imagem, sorteio e reação salvam pontuação',async()=>{
    const message=msg('register');await command(message,'register','general');
    await rank.handleImageRegistrationStep('general',group,{...message,message:{imageMessage:{caption:'Foto de teste'}}},'photo');
    await execute('random','333');
    await rank.handleReaction({key:{remoteJid:group,participant:'444@s.whatsapp.net'},message:{reaction:{key:{id:'sent-image'},text:'❤️'}}},'general');
    const db=JSON.parse(await fs.readFile(path.join(process.env.BOT_DATA_DIR,'imageRank.json'),'utf8'));assert.equal(db.groups[group].images.length,1);assert.equal(db.groups[group].images[0].score,1);assert.equal(db.groups[group].messageMap['sent-image'],db.groups[group].images[0].id);
});
test('reset geral exige confirmação e ignora prêmio de admin como permissão',async()=>{
    const file=path.join(process.env.BOT_DATA_DIR,'imageRank.json');const db=JSON.parse(await fs.readFile(file,'utf8'));db.groups[group].adminUsers['222']={until:Date.now()+86400000};await fs.writeFile(file,JSON.stringify(db));
    assert.match(await execute('clear','222'),/exige permissão/);
    assert.match(await execute('clear','111',true),/clear confirmar/);
    assert.equal(JSON.parse(await fs.readFile(file,'utf8')).groups[group].luckyBoxUsage['111'].used,true);
    assert.doesNotMatch(await execute('clear confirmar','111',true),/Erro ao/);
});
test('webhook processa comando da própria conta em grupo ativo',async()=>{
    const {default:app}=await import('../src/index.js');
    const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.on('listening',resolve));
    const before=messages.length;
    try{
        const message=msg('caraoucoroa','555',true);
        const response=await fetch(`http://127.0.0.1:${server.address().port}/webhook`,{method:'POST',headers:{'Content-Type':'application/json','x-webhook-secret':process.env.WEBHOOK_SECRET},body:JSON.stringify({event:'messages.upsert',instance:'general',data:message})});
        assert.equal(response.status,200);
        for(let i=0;i<50&&messages.length===before;i++)await new Promise(resolve=>setTimeout(resolve,20));
        assert.equal(messages.length,before+1,'comando recebido pelo webhook ficou sem resposta');
    }finally{await new Promise(resolve=>server.close(resolve));}
});
test('envelope unknown não bloqueia o ping completo com o mesmo ID',async()=>{
    const {processMessage}=await import('../src/index.js');
    const {readOperations}=await import('../src/services/operationsService.js');
    const group='unknown-first@g.us';
    const key={remoteJid:group,id:'same-id-after-decrypt',participant:'owner@s.whatsapp.net',fromMe:true};
    const before=messages.length;
    await processMessage({key,messageType:'unknown',message:{}},'general');
    assert.equal((await readOperations()).seen[`general:${group}:${key.id}`],undefined);
    await processMessage({key,messageType:'conversation',message:{conversation:'!ping'}},'general');
    assert.equal(messages.length,before+1);
    assert.match(messages.at(-1).text,/Pong/);
    await processMessage({key,messageType:'conversation',message:{conversation:'!ping'}},'general');
    assert.equal(messages.length,before+1,'duplicata completa não pode responder duas vezes');
});
test('ping seguido de ajuda funciona sem espera e repetição recebe aviso limitado',async()=>{
    const {processMessage}=await import('../src/index.js');
    const group='command-sequence@g.us';
    const incoming=text=>({key:{id:crypto.randomUUID(),remoteJid:group,fromMe:true,participant:'owner@s.whatsapp.net'},message:{conversation:'!'+text}});
    const before=messages.length;
    await processMessage(incoming('ping'),'general');assert.match(messages.at(-1).text,/Pong/);
    await processMessage(incoming('ajuda'),'general');assert.match(messages.at(-1).text,/Comandos Disponíveis/);
    const blocked=incoming('ajuda');
    await processMessage(blocked,'general');assert.match(messages.at(-1).text,/Aguarde/);
    const {readOperations}=await import('../src/services/operationsService.js');
    assert.equal((await readOperations()).seen[`general:${group}:${blocked.key.id}`],undefined,'bloqueio de limite não pode marcar o comando como executado');
    await processMessage(incoming('ajuda'),'general');assert.equal(messages.length,before+3,'avisos de limite não podem gerar spam');
});
test('argumentos não permitem contornar o limite do mesmo comando',async()=>{
    const {processMessage}=await import('../src/index.js');const group='argument-rate@g.us';
    const make=text=>({key:{id:crypto.randomUUID(),remoteJid:group,fromMe:true},message:{conversation:text}});
    const before=messages.length;
    await processMessage(make('!ping primeiro'),'general');assert.match(messages.at(-1).text,/Pong/);
    await processMessage(make('!ping segundo'),'general');assert.match(messages.at(-1).text,/Aguarde/);
    assert.equal(messages.length,before+2);
});
test('novos comandos despacham enquete, lembrete, cadastro e sorteio',async()=>{
    const pollMessage=msg('enquete Qual jogo? | Valorant | CS');
    await command(pollMessage,'enquete Qual jogo? | Valorant | CS','general');
    assert.equal(messages.at(-1).text,'Qual jogo?');
    assert.match(await execute('lembrete 30m beber água'),/Lembrete agendado/);
    assert.match(await execute('lembrete listar'),/beber água/);
    assert.match(await execute('aniversario cadastrar 15/08'),/Aniversário cadastrado/);
    assert.match(await execute('aniversario lista'),/15\/08/);
    const draw=msg('sorteio @p1 @p2');draw.contextInfo={mentionedJid:['111@s.whatsapp.net','222@s.whatsapp.net']};
    await command(draw,'sorteio @p1 @p2','general');assert.match(messages.at(-1).text,/Resultado do sorteio/);
});
test('quem inicia quiz pode responder imediatamente sem esbarrar no intervalo',async()=>{
    const {processMessage}=await import('../src/index.js');const group='quiz-fast-answer@g.us';
    const make=text=>({key:{id:crypto.randomUUID(),remoteJid:group,fromMe:true,participant:'111@s.whatsapp.net'},message:{conversation:text}});
    await processMessage(make('!quiz'),'general');
    const data=JSON.parse(await fs.readFile(path.join(process.env.BOT_DATA_DIR,'community.json'),'utf8'));
    assert.equal(messages.at(-2).text,(await import('../src/services/communityService.js')).formatPollIntro(data.groups[group].round));
    await processMessage(make('!quiz '+'ABCD'[data.groups[group].round.answer]),'general');
    const {runCommunityTimers}=await import('../src/services/communityService.js');await runCommunityTimers({now:JSON.parse(await fs.readFile(path.join(process.env.BOT_DATA_DIR,'community.json'),'utf8')).groups[group].round.expiresAt+1});
    assert.match(messages.at(-2).text,/QUEM ACERTOU/);
    await processMessage(make('!quiz ranking'),'general');assert.match(messages.at(-1).text,new RegExp(quizPoints(data.groups[group].round.difficulty)+" pts"));
});
test('comandos de estudo, temporada, perfil e álbum são acessíveis pelo dispatcher',async()=>{
    const group='learning-commands@g.us';await ops.rememberGroup(group);await ops.updateGroup(group,{enabled:true,disabledCommands:[]});
    const run=async(text,user='111',mentions=[])=>{const m={key:{remoteJid:group,id:crypto.randomUUID(),participant:user+'@s.whatsapp.net'},message:{conversation:'!'+text},contextInfo:{mentionedJid:mentions}};await command(m,text,'general');const result=messages.at(-1).text;assert.doesNotMatch(result,/Ocorreu um erro|Erro ao/);return result;};
    assert.match(await run('quiz temas'),/calculo/);
    await run('quiz tema calculo intermediario');
    let g=JSON.parse(await fs.readFile(path.join(process.env.BOT_DATA_DIR,'community.json'),'utf8')).groups[group];
    assert.equal(g.round.category,'Introdução ao cálculo');assert.equal(messages.at(-2).text,(await import('../src/services/communityService.js')).formatPollIntro(g.round));
    await run('quiz '+'ABCD'[(g.round.answer+1)%4]);
    const {runCommunityTimers}=await import('../src/services/communityService.js');await runCommunityTimers({now:JSON.parse(await fs.readFile(path.join(process.env.BOT_DATA_DIR,'community.json'),'utf8')).groups[group].round.expiresAt+1});
    assert.match(await run('revisao'),/Revisão individual/);
    g=JSON.parse(await fs.readFile(path.join(process.env.BOT_DATA_DIR,'community.json'),'utf8')).groups[group];
    assert.match(await run('revisao '+'ABCD'[g.reviews['111@s.whatsapp.net'].round.answer]),/Acertou/);
    assert.match(await run('temporada'),/Temporada/);assert.match(await run('perfil'),/Precisão/);
    assert.match(await run('album'),/Seu álbum/);assert.match(await run('trocar'),/SEU_ID/);
    assert.match(await run('desafio @pessoa','111',['222@s.whatsapp.net']),/desafiou/);
    assert.match(await run('desafio aceitar','222'),/pergunta 1\/5/);
    assert.match(await run('desafio status'),/pergunta 1\/5/);
    assert.match(await run('desafio cancelar'),/cancelado/);
});
test('!perfil mostra só o quiz e !me mantém o perfil completo',async()=>{
    const group='profile-split@g.us';const m=text=>({key:{remoteJid:group,id:crypto.randomUUID(),participant:'111@s.whatsapp.net'},message:{conversation:'!'+text},pushName:'Ana'});
    await command(m('perfil'),'perfil','general');const quiz=messages.at(-1).text;
    assert.match(quiz,/Perfil do quiz • Ana/);assert.match(quiz,/Elo: \*Ferro 3\*/);assert.match(quiz,/Quizzes hoje: 0\/5/);assert.doesNotMatch(quiz,/!random|Saldo/i);
    await command(m('me'),'me','general');const full=messages.at(-1).text;assert.match(full,/Quiz neste grupo/);assert.match(full,/!random/);
});
test('!update e !novidades mostram as notas da atualização',async()=>{
    for(const cmd of ['update','novidades']){
        await command({key:{remoteJid:'notes@g.us',id:crypto.randomUUID(),participant:'111@s.whatsapp.net'},message:{conversation:'!'+cmd}},cmd,'general');
        assert.match(messages.at(-1).text,/Notas da atualização/);assert.match(messages.at(-1).text,/USE A CADA 10 MINUTOS/);assert.match(messages.at(-1).text,/200 PERGUNTAS NOVAS DE DIREITO PENAL/);assert.match(messages.at(-1).text,/minutos e segundos/);
    }
});
