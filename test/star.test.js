import test,{mock} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';
process.env.BOT_DATA_DIR=await fs.mkdtemp(path.join(os.tmpdir(),'bot-star-'));process.env.BOT_NO_LISTEN='true';process.env.BOT_OWNER_IDS='';process.env.STAR_GROUPS='main@g.us,other@g.us';
const owner='5522991013760',sent=[],polls=[],order=[];
const reply=async(instance,group,text)=>{sent.push({group,text});order.push('text');return {key:{id:crypto.randomUUID()}};};
const sendMessage=async(instance,group,text,mentions,options)=>{sent.push({group,text,direct:!!options?.direct});order.push(options?.direct?'direct':'text');return {key:{id:crypto.randomUUID()}};};
const sendPoll=async(instance,group,name,values)=>{const id='POLL-'+polls.length;polls.push({group,name,values,id});order.push('poll');return {key:{id}};};
mock.module('../src/services/evolutionApi.js',{namedExports:{sendReply:reply,sendMessage,sendImage:reply,sendPoll,sendButtons:async()=>({key:{id:crypto.randomUUID()}}),sendSticker:reply,downloadMedia:async()=>({}),fetchGroups:async()=>[],getGroupMetadata:async()=>({participants:[{jid:owner+'@s.whatsapp.net',lid:'900001@lid'}]})}});
const {processMessage}=await import('../src/index.js');
const {communityStore}=await import('../src/services/communityStore.js');
const ops=await import('../src/services/operationsService.js');
const star=await import('../src/services/starService.js');
const {quizPoints}=await import('../src/services/quizScoring.js');
const key=(user,group)=>({remoteJid:group,participant:user+'@s.whatsapp.net',fromMe:false,id:crypto.randomUUID()});
const run=(text,user,group)=>processMessage({key:key(user,group),message:{conversation:text},pushName:'Pessoa '+user},'general');
const vote=(user,group,pollId,selectedOptions)=>processMessage({key:key(user,group),pushName:'Pessoa '+user,message:{pollUpdateMessage:{pollCreationMessageKey:{id:pollId},vote:{encPayload:'x',selectedOptions}}}},'general');
const state=async group=>(await communityStore.read()).groups[group];
const tick=now=>star.runStarTimers({now,send:sendMessage,poll:sendPoll,pick:()=>0});
// Aviso agora e queda 1 minuto depois (pick 0 → atraso mínimo).
const drop=async now=>{await tick(now);await tick(now+star.STAR_DELAY_MIN);return now+star.STAR_DELAY_MIN;};
const admin='admin@g.us',main='main@g.us',other='other@g.us';
test.before(async()=>{for(const [jid,name]of [[admin,'Alertas - MewTwo'],[main,'É o kikas'],[other,'Desabafo']]){await ops.rememberGroup(jid,name);await ops.updateGroup(jid,{enabled:true,disabledCommands:[]});}});
test.after(async()=>{mock.restoreAll();await fs.rm(process.env.BOT_DATA_DIR,{recursive:true,force:true});});

test('quedas aleatórias: 2 por dia, uma em cada metade da janela 10h–22h de Brasília',()=>{
    for(const pick of [()=>0,n=>n-1]){
        const [first,second]=star.planStars('2026-12-01',pick);
        const hour=t=>new Date(t-3*3600000).getUTCHours();
        assert.ok(hour(first)>=10&&hour(first)<16,String(hour(first)));assert.ok(hour(second)>=16&&hour(second)<22,String(hour(second)));
    }
});
test('!star pergunta o grupo por enquete, só o dono escolhe e a estrela cai com pontos em dobro',async()=>{
    const before=sent.length;await run('!star','333',admin);assert.match(sent.at(-1).text,/exige permissão/);assert.equal(polls.length,0);
    await run('!star',owner,admin);const picker=polls.at(-1);
    assert.equal(picker.group,admin);assert.deepEqual(picker.values,['1. Desabafo','2. É o kikas'],'só grupos liberados em STAR_GROUPS');
    const count=sent.length;await vote('333',admin,picker.id,['2. É o kikas']);assert.equal(sent.length,count,'voto de outra pessoa é ignorado');assert.equal((await state(main))?.pendingStar,undefined);
    await vote(owner,admin,picker.id,['2. É o kikas']);assert.match(sent.at(-1).text,/lançada para \*É o kikas\*/);assert.ok((await state(main)).pendingStar);
    const start=Date.now();await tick(start);
    assert.match(sent.at(-1).text,/Algo está brilhando/);assert.equal((await state(main)).round,undefined,'o aviso vem antes; a pergunta ainda não caiu');
    await tick(start+star.STAR_DELAY_MIN-1000);assert.equal((await state(main)).round,undefined,'antes de 1 minuto não cai');
    const now=start+star.STAR_DELAY_MIN;await tick(now);
    const round=(await state(main)).round;assert.equal(round.star,true);assert.equal(round.difficulty,'Difícil');assert.equal(round.expiresAt-now,90000);
    assert.deepEqual(order.slice(-3),['direct','direct','poll'],'suspense, anúncio e enquete, nessa ordem');assert.match(sent.at(-1).text,/ESTRELA DA SORTE/);assert.match(sent.at(-1).text,new RegExp('\\+'+quizPoints('Difícil')*2));
    assert.ok(sent.at(-1).text.includes(round.text),'pergunta é enviada antes da enquete');
    assert.equal((await state(main)).pendingStar,undefined);
    const right=polls.at(-1).values[round.answer];await vote('444',main,polls.at(-1).id,[right]);
    const winner=sent.filter(m=>m.group===main).at(-1).text;assert.match(winner,/capturou a Estrela da Sorte/);assert.match(winner,/\+16 pontos \(dobro!\)/);assert.match(winner,/Estrelas capturadas: 1/);
    const g=await state(main);assert.equal(g.scores['444@s.whatsapp.net'].points,16);assert.equal(g.stats['444@s.whatsapp.net'].stars,1);assert.equal(g.quizDaily?.counts?.['444@s.whatsapp.net']||0,0,'estrela não gasta o limite');
    void before;
});
test('estrela espera a pergunta aberta terminar e se apaga com mensagem própria',async()=>{
    await run('!quiz','555',other);await run('!star aqui',owner,other);assert.match(sent.at(-1).text,/espera ela terminar/);
    const opened=(await state(other)).round.id;const later=await drop(Date.now());assert.equal((await state(other)).round.id,opened,'não interrompe a rodada aberta');
    await run('!star aqui',owner,other);assert.match(sent.at(-1).text,/Já tem uma Estrela/);
    await communityStore.update(s=>{s.groups[other].round.status='cancelled';});await tick(later+1000);
    const round=(await state(other)).round;assert.equal(round.star,true);
    const {runCommunityTimers}=await import('../src/services/communityService.js');
    const notices=[];await runCommunityTimers({now:round.expiresAt+1,send:async(i,g,text)=>{notices.push({g,text});}});
    assert.match(notices.find(n=>n.g===other).text,/Estrela da Sorte se apagou/);
});
test('queda aleatória escolhe só grupo com quiz recente e não repete no mesmo dia',async()=>{
    const day='2026-12-03',[first]=star.planStars(day,()=>0);
    await communityStore.update(s=>{for(const g of Object.values(s.groups))if(g.round)g.round.status='answered';s.groups[admin]={...(s.groups[admin]||{}),round:undefined};delete s.starPlan;});
    await communityStore.update(s=>{s.groups[main].round.expiresAt=first-3600000;s.groups[other].round.expiresAt=first-10*86400000;});
    await tick(first-60000);assert.equal((await state(main)).round.star&&(await state(main)).round.expiresAt>first,false,'antes do horário não cai');
    await drop(first);const g=await state(main);assert.equal(g.round.star,true);assert.ok(g.round.expiresAt>first);
    assert.equal((await state(other)).round.expiresAt<first,true,'grupo inativo não recebe');
    const id=g.round.id;await communityStore.update(s=>{s.groups[main].round.status='answered';});await drop(first+120000);assert.equal((await state(main)).round.id,id,'mesmo horário não dispara de novo');
});
test('atraso da queda fica entre 1 e 5 minutos depois do aviso',async()=>{
    for(const [pick,expected]of [[()=>0,star.STAR_DELAY_MIN],[n=>n-1,star.STAR_DELAY_MAX]]){
        await communityStore.update(s=>{const g=s.groups[other];g.round.status='answered';delete g.pendingStar;});
        await star.queueStar(other,'teste');const now=Date.now();
        await star.runStarTimers({now,send:sendMessage,poll:sendPoll,pick});
        assert.equal((await state(other)).pendingStar.dropAt-now,expected);
    }
});
test('com um único grupo liberado, !star lança direto e !star aqui fora dele é recusado',async()=>{
    const previous=process.env.STAR_GROUPS;process.env.STAR_GROUPS='main@g.us';
    try{
        await communityStore.update(s=>{delete s.groups[main].pendingStar;if(s.groups[main].round)s.groups[main].round.status='answered';});
        const before=polls.length;await run('!star',owner,admin);assert.equal(polls.length,before,'sem enquete de escolha');
        assert.match(sent.at(-1).text,/lançada para \*É o kikas\*/);assert.match(sent.at(-1).text,/entre 1 e 5 minutos/);assert.ok((await state(main)).pendingStar);
        await run('!star aqui',owner,admin);assert.match(sent.at(-1).text,/só cai em: É o kikas/);assert.equal((await state(admin))?.pendingStar,undefined);
    }finally{process.env.STAR_GROUPS=previous;}
});
test('estrela pendente em grupo fora de STAR_GROUPS é descartada sem cair',async()=>{
    await star.queueStar(admin,'antiga');const before=sent.length;await tick(Date.now());
    assert.equal((await state(admin)).pendingStar,undefined);assert.equal(sent.filter((m,i)=>i>=before&&m.group===admin).length,0);
});
