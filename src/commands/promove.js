import {sendReply,sendMessage} from '../services/evolutionApi.js';
import {isOwner} from '../services/permissions.js';
import {prepareMessageIdentity,resolveGroupIdentity,normalizedJid} from '../services/messageIdentityService.js';
import {promoteQuizAdmin,demoteQuizAdmin} from '../services/quizAdminStore.js';
import {recordEvent} from '../services/operationsService.js';

const mentions=m=>m.contextInfo?.mentionedJid||m.message?.extendedTextMessage?.contextInfo?.mentionedJid||[];

export default async function promoveCommand(message,instance,args=[],commandName){
    const demote=commandName==='rebaixa';
    const verb=demote?'rebaixar':'promover';
    const reply=text=>sendReply(instance,message.key.remoteJid,text,message.key.id);
    const usage=()=>`🔒 Apenas o superadmin pode ${verb} admins de quiz.\nUse !${demote?'rebaixa':'promove'} @pessoa, mencionando um participante do grupo.`;
    if(!isOwner(message))try{await prepareMessageIdentity(message,instance);}catch{}
    if(!isOwner(message)){await reply(usage());return;}
    const raw=mentions(message)[0]||(/^\d{8,15}$/.test(args[0]||'')?`${args[0]}@s.whatsapp.net`:null);
    if(!raw||!normalizedJid(raw)){await reply(usage());return;}
    let target;
    try{target=await resolveGroupIdentity(message.key.remoteJid,raw,instance,{refresh:true});}
    catch{await reply('Não consegui confirmar o telefone e o LID desse contato. Tente novamente.');return;}
    const mention=`@${target.phone}`;
    if(!demote){
        const result=promoteQuizAdmin(target.phone);
        if(result==='base')return reply('👑 Esse número já é admin de quiz fixo da configuração.');
        if(result===false)return reply(`🎓 @${target.phone} já é admin de quiz.`);
        await recordEvent('info',`Superadmin promoveu ${target.phone} a admin de quiz.`);
        await sendMessage(instance,message.key.remoteJid,`🎓 *ADMIN DE QUIZ PROMOVIDO!*\n\n${mention} agora é admin de quiz.\n🔨 Pode banir e desbanir, usar !pausar/!continuar e distribuir até 50 usos extras por dia.\n🎯 Cota pessoal: elo +20 quizzes por dia.\n📌 O cargo vale para todos os grupos do bot.`,[`${target.phone}@s.whatsapp.net`]);
        return;
    }
    const result=demoteQuizAdmin(target.phone);
    if(result==='base')return reply('👑 Esse número é admin de quiz fixo da configuração e não pode ser rebaixado por aqui.');
    if(result===false)return reply(`🎓 @${target.phone} não é admin de quiz promovido.`);
    await recordEvent('info',`Superadmin rebaixou ${target.phone} de admin de quiz.`);
    await sendMessage(instance,message.key.remoteJid,`🎓 *ADMIN DE QUIZ REBAIXADO!*\n\n${mention} voltou a ser participante comum do bot.`,[`${target.phone}@s.whatsapp.net`]);
}
