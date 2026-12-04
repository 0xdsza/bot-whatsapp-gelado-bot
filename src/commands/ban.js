import {isOwner,isQuizAdmin} from '../services/permissions.js';
import {sendReply} from '../services/evolutionApi.js';
import {banUser,unbanUser} from '../services/imageRankService.js';
import {prepareMessageIdentity,resolveGroupIdentity,normalizedJid} from '../services/messageIdentityService.js';
const mentions=m=>m.contextInfo?.mentionedJid||m.message?.extendedTextMessage?.contextInfo?.mentionedJid||[];
export default async function banCommand(message,instance,args=[],commandName){
    const reply=text=>sendReply(instance,message.key.remoteJid,text,message.key.id);
    if(!isOwner(message))try{await prepareMessageIdentity(message,instance);}catch{}
    if(!isOwner(message)&&!isQuizAdmin(message)){await reply('🔒 Apenas o superadmin ou admin de quiz pode banir ou desbanir.');return;}
    const command=commandName?'!'+commandName:(message.message?.conversation||message.message?.extendedTextMessage?.text||'').trim().split(/\s+/)[0]?.toLowerCase();
    const direct=['!desbanir','!unban'].includes(command);
    const remove=direct||['unban','desbanir'].includes(args[0]?.toLowerCase());
    const offset=remove&&!direct?1:0;
    const raw=mentions(message)[0]||(/^\d{8,15}$/.test(args[offset]||'')?`${args[offset]}@s.whatsapp.net`:null);
    if(!raw){await reply('🔨 *Ban global do bot*\n!ban @pessoa perm motivo\n!ban @pessoa 24 motivo\n!ban @pessoa (permanente)\n!unban @pessoa ou !desbanir @pessoa\nO contato fica bloqueado em todos os grupos.');return;}
    if(!normalizedJid(raw)){await reply('Mencione uma pessoa válida ou informe seu telefone com DDI.');return;}
    let target;
    try{target=await resolveGroupIdentity(message.key.remoteJid,raw,instance,{refresh:true});}
    catch{await reply('Não consegui confirmar o telefone e o LID desse contato. Tente novamente.');return;}
    const protectedMessage={key:{remoteJid:message.key.remoteJid,participant:`${target.phone}@s.whatsapp.net`}};
    if(isOwner(protectedMessage)){await reply('🔒 O superadmin não pode ser banido.');return;}
    if(!isOwner(message)&&isQuizAdmin(protectedMessage)){await reply('🔒 Apenas o superadmin pode moderar outro admin do bot.');return;}
    if(!isOwner(message)&&!target.matched){await reply('Mencione um participante deste grupo.');return;}
    if(remove){await reply(await unbanUser(target.phone,target.aliases));return;}
    const value=args[1]?.toLowerCase()||'perm';let duration;
    if(['perm','permanente'].includes(value))duration='permanent';
    else if(/^\d+$/.test(value)&&Number(value)>0&&Number(value)<=87600)duration=Number(value);
    else{await reply('Duração inválida. Use horas (até 87600) ou perm. Exemplo: !ban @pessoa 24 spam');return;}
    const reason=args.slice(2).join(' ').replace(/[\r\n]/g,' ').slice(0,300);
    await reply(await banUser(target.phone,reason,duration,target.aliases)+'\nEsse contato não poderá usar o bot em nenhum grupo.');
}
