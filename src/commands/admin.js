import {getGroupMetadata,sendMessage,sendReply} from '../services/evolutionApi.js';
import {normalizedJid} from '../services/messageIdentityService.js';
import {quizActorPolicy} from '../services/quizAccessService.js';
import {QUIZ_ADMIN_NUMBERS} from '../config.js';

export function formatAdminList(data) {
    const group=Array.isArray(data)?data[0]:data;
    const members=group?.participants||group?.data?.participants;
    if(!Array.isArray(members))throw Error('Participantes indisponíveis');
    const owner=normalizedJid(group.owner);
    const unique=new Map();
    for(const p of members) {
        const jids=[...new Set([p.id,p.jid,p.phoneNumber,p.lid].map(normalizedJid).filter(Boolean))];
        if(!jids.length)continue;
        const phone=jids.find(j=>j.endsWith('@s.whatsapp.net'));
        const jid=phone||jids[0];
        const role=quizActorPolicy(jids);
        const whatsApp=p.admin==='admin'||p.admin==='superadmin'||p.isAdmin===true||p.isSuperAdmin===true||!!owner&&jids.includes(owner);
        const creator=p.admin==='superadmin'||p.isSuperAdmin===true||!!owner&&jids.includes(owner);
        const quiz=!!phone&&QUIZ_ADMIN_NUMBERS.includes(phone.split('@')[0])&&!role.unlimited;
        const previous=unique.get(jid);
        unique.set(jid,{jid,whatsApp:whatsApp||previous?.whatsApp,creator:creator||previous?.creator,quiz:quiz||previous?.quiz,superadmin:role.unlimited||previous?.superadmin});
    }
    const rows=[...unique.values()],mentions=new Set();
    const line=(p,icon)=>{mentions.add(p.jid);return `${icon} @${p.jid.split('@')[0]}`;};
    const whatsApp=rows.filter(p=>p.whatsApp),superadmins=rows.filter(p=>p.superadmin),quiz=rows.filter(p=>p.quiz);
    const name=String(group.subject||group.name||'Este grupo').replace(/[\r\n*_~`@]/g,'').slice(0,80);
    const text=`🛡️ *QUEM CUIDA DO GRUPO*\n━━━━━━━━━━━━━━━━━━\n🏠 *${name}*\n\n👥 *Administradores do WhatsApp* (${whatsApp.length})\n${whatsApp.length?whatsApp.map(p=>line(p,p.creator?'👑':'🛡️')).join('\n'):'Nenhum administrador informado.'}\n\n👑 *Superadmins do bot neste grupo*\n${superadmins.length?superadmins.map(p=>line(p,'👑')).join('\n'):'Nenhum superadmin identificado neste grupo.'}\n✨ Controle completo do bot e quiz ilimitado.\n\n🎓 *Admins do quiz neste grupo*\n${quiz.length?quiz.map(p=>line(p,'🎓')).join('\n'):'Nenhum admin de quiz identificado neste grupo.'}\n🎁 Até 5 usos por concessão, 3 vezes ao dia.\n🎯 Cota pessoal do elo +10 por dia.\n\n📌 Administrar o WhatsApp e administrar o bot são permissões diferentes.\n👑 Coroa na primeira lista indica o criador/admin principal do WhatsApp.`;
    return {text,mentions:[...mentions]};
}
export default async function adminCommand(message,instance) {
    let list;
    try{list=formatAdminList(await getGroupMetadata(instance,message.key.remoteJid));}
    catch{return sendReply(instance,message.key.remoteJid,'🛡️ Não consegui consultar os administradores do grupo agora. Tente !admin novamente em instantes.',message.key.id);}
    await sendMessage(instance,message.key.remoteJid,list.text,list.mentions);
}
