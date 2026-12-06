import {randomUUID} from 'node:crypto';
import {voteBanStore,checkBan} from './imageRankService.js';
import {prepareMessageIdentity,resolveGroupIdentity,normalizedJid} from './messageIdentityService.js';
import {isOwner,isQuizAdmin,isGroupAdmin} from './permissions.js';
import {sendPoll,sendMessage} from './evolutionApi.js';
import {serialWork} from './storage.js';
import {recordEvent} from './operationsService.js';
import {InputError} from './communityStore.js';
import {VOTE_BAN_OPTIONS,VOTE_BAN_REQUIRED} from './voteBanState.js';

export async function startVoteBan(message,instance,{poll=sendPoll,now=Date.now()}={}){
    const group=message.key.remoteJid;
    const mentions=message.contextInfo?.mentionedJid||message.message?.extendedTextMessage?.contextInfo?.mentionedJid||message.message?.imageMessage?.contextInfo?.mentionedJid||[];
    if(mentions.length!==1||!normalizedJid(mentions[0]))throw new InputError('Use !voteban @pessoa, mencionando uma pessoa do grupo.');
    let creator,target,adminExempt;
    try{
        creator=await prepareMessageIdentity(message,instance,{enrich:true});
        target=await resolveGroupIdentity(group,mentions[0],instance,{refresh:true});
        if(!creator.matched||!target.matched)throw Error('not-member');
        adminExempt=isOwner(message)||isQuizAdmin(message)||await isGroupAdmin(message,instance);
    }catch{throw new InputError('Não consegui confirmar os participantes e os administradores do grupo. Tente novamente.');}
    if(creator.phone===target.phone)throw new InputError('Você não pode abrir voteban contra si mesmo.');
    if(isOwner({key:{remoteJid:group,participant:target.phone+'@s.whatsapp.net'}}))throw new InputError('O superadmin não pode ser banido.');
    if(await checkBan(target.aliases))throw new InputError('Essa pessoa já está banida de usar o bot.');
    await runVoteBanTimers({now});
    const round=await voteBanStore('prepare',{id:randomUUID(),group,instance,creator:{phone:creator.phone,aliases:creator.aliases},target:{phone:target.phone,aliases:target.aliases},adminExempt},now);
    try{
        const title=`🗳️ Banir ${target.phone} por 30 min?\n6 votos SIM em 2 minutos. Só o primeiro voto conta.\nSem 6 SIM: autor banido por 10 min, exceto admins.`;
        const sent=await poll(instance,group,title,VOTE_BAN_OPTIONS,{hideParticipantName:true,messageVersion:6});
        if(!sent?.key?.id)throw Error('Enquete sem identificador.');
        // O prazo começa depois de a API confirmar a criação da enquete.
        return await voteBanStore('activate',{id:round.id,pollId:sent.key.id},Math.max(now,Date.now()));
    }catch(error){
        await voteBanStore('cancel',{id:round.id});
        await recordEvent('error','Falha ao abrir enquete de voteban; nenhum ban aplicado.');
        throw new InputError('Não consegui abrir a enquete. O voteban foi cancelado e ninguém será punido por essa tentativa.');
    }
}
export async function voteBanPoll(group,update){
    const pollId=update?.pollCreationMessageKey?.id;
    const selected=update?.vote?.selectedOptions;
    if(!pollId||!Array.isArray(selected)||selected.length!==1)return null;
    const index=VOTE_BAN_OPTIONS.indexOf(selected[0]);if(index<0)return null;
    const round=await voteBanStore('poll',{group,pollId});
    return round?{id:round.id,pollId,choice:index===0?'yes':'no'}:null;
}
export async function castVoteBan(message,instance,vote,{now=Date.now(),send=sendMessage}={}){
    let identity;
    try{identity=await prepareMessageIdentity(message,instance,{enrich:true});}catch{return false;}
    if(!identity?.phone||!identity.matched)return false;
    if(await checkBan(identity.aliases))return false;
    const at=Number.isFinite(message.receivedAt)&&message.receivedAt<=now?message.receivedAt:now;
    const accepted=await voteBanStore('vote',{...vote,group:message.key.remoteJid,phone:identity.phone,at},now);
    await runVoteBanTimers({now,send});return accepted;
}
export function voteBanResult(round){
    const yes=round.yes||0;
    const retained=round.penalty?.retained;
    const duration=round.approved?30:10;
    const restriction=retained
        ?(round.penalty.until?'O bloqueio anterior, mais longo, foi mantido.':'O bloqueio permanente anterior foi mantido.')
        :`Bloqueio de ${duration} minutos do bot em todos os grupos. Liberação automática.`;
    if(round.approved)return `🚫 *Voteban aprovado: ${yes}/${VOTE_BAN_REQUIRED} votos SIM.*\nAlvo: ${round.target.phone}\n${restriction}`;
    return `🗳️ *Voteban encerrado: ${yes}/${VOTE_BAN_REQUIRED} votos SIM.*\nO alvo ${round.target.phone} não foi banido por esta votação.\n`+(round.adminExempt?'Quem iniciou era administrador ao abrir a votação e está isento da penalidade.':`Quem iniciou: ${round.creator.phone}.\n${restriction}`);
}
export async function runVoteBanTimers({now=Date.now(),send=sendMessage}={}){
    for(const round of await voteBanStore('due',{},now)){
        const claimed=await voteBanStore('claim',{id:round.id},now);if(!claimed)continue;
        let ok=false;
        try{await send(round.instance,round.group,voteBanResult(claimed),[],{direct:true});ok=true;}
        catch{await recordEvent('error','Resultado do voteban com entrega incerta; ban já registrado.');}
        await voteBanStore('delivered',{id:round.id,ok},now);
    }
}
export function startVoteBanTimers(){
    const fail=error=>console.error('Falha no voteban:',error.message);
    serialWork(async()=>{await voteBanStore('recover');await runVoteBanTimers();}).catch(fail);
    const timer=setInterval(()=>serialWork(()=>runVoteBanTimers()).catch(fail),1000);timer.unref();return timer;
}
