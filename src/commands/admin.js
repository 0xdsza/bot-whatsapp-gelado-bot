import {getGroupMetadata,sendMessage,sendReply} from '../services/evolutionApi.js';
import {normalizedJid} from '../services/messageIdentityService.js';
import {quizActorPolicy} from '../services/quizAccessService.js';
import {isQuizAdminNumber} from '../services/quizAdminStore.js';

export function formatAdminList(data) {
    const group=Array.isArray(data)?data[0]:data;
    const members=group?.participants||group?.data?.participants;
    if(!Array.isArray(members))throw Error('Participantes indisponíveis');
    const unique=new Map();
    for(const p of members) {
        const jids=[...new Set([p.id,p.jid,p.phoneNumber,p.lid].map(normalizedJid).filter(Boolean))];
        if(!jids.length)continue;
        const phone=jids.find(j=>j.endsWith('@s.whatsapp.net'));
        const jid=phone||jids[0];
        const role=quizActorPolicy(jids);
        const quiz=!!phone&&isQuizAdminNumber(phone.split('@')[0])&&!role.unlimited;
        const previous=unique.get(jid);
        unique.set(jid,{jid,quiz:quiz||previous?.quiz,superadmin:role.unlimited||previous?.superadmin});
    }
    const rows=[...unique.values()],mentions=new Set();
    const line=(p,icon)=>{mentions.add(p.jid);return `${icon} @${p.jid.split('@')[0]}`;};
    const superadmins=rows.filter(p=>p.superadmin),quiz=rows.filter(p=>p.quiz);
    const name=String(group.subject||group.name||'Este grupo').replace(/[\r\n*_~`@]/g,'').slice(0,80);
    const text=`🛡️ *ADMINISTRAÇÃO DO BOT*\n━━━━━━━━━━━━━━━━━━\n🏠 *${name}*\n\n👑 *SUPERADMINS*\n${superadmins.length?superadmins.map(p=>line(p,'👑')).join('\n'):'Nenhum superadmin presente.'}\n✨ Controle completo • Quiz ilimitado\n\n🎓 *ADMINS DO QUIZ*\n${quiz.length?quiz.map(p=>line(p,'🎓')).join('\n'):'Nenhum admin de quiz presente.'}\n🔨 Podem banir e desbanir usuários comuns do bot\n⏸️ Podem usar !pausar e !continuar neste grupo\n🎁 Podem distribuir *50 usos extras por dia*, como quiserem\n🎯 Cota pessoal: *elo +20 quizzes por dia*\n\n🕛 Limites renovam à meia-noite de Brasília.\n📌 Lista apenas os responsáveis pelo bot presentes neste grupo.`;
    return {text,mentions:[...mentions]};
}
export default async function adminCommand(message,instance) {
    let list;
    try{list=formatAdminList(await getGroupMetadata(instance,message.key.remoteJid));}
    catch{return sendReply(instance,message.key.remoteJid,'🛡️ Não consegui consultar os administradores do grupo agora. Tente !admin novamente em instantes.',message.key.id);}
    await sendMessage(instance,message.key.remoteJid,list.text,list.mentions);
}
