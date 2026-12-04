import {isOwner,canControlGroup} from '../services/permissions.js';
import {prepareMessageIdentity} from '../services/messageIdentityService.js';
import {setGroupEnabled,recordEvent,readOperations} from '../services/operationsService.js';
import {sendReply} from '../services/evolutionApi.js';
export default async function groupControl(message,instance,args=[],commandName){
    if(!isOwner(message))try{await prepareMessageIdentity(message,instance);}catch{}
    if(!canControlGroup(message)){await sendReply(instance,message.key.remoteJid,'🔒 Apenas o superadmin ou admin do quiz pode pausar ou retomar.',message.key.id);return;}
    const name=commandName||(message.message?.conversation||message.message?.extendedTextMessage?.text||'').trim().split(/\s+/)[0]?.slice(1).toLowerCase();
    const action=name==='bot'?args[0]?.toLowerCase():name;
    if(action==='status'){
        const state=await readOperations();await sendReply(instance,message.key.remoteJid,`Bot ${state.groups[message.key.remoteJid]?.enabled?'ativo':'pausado'} neste grupo.`,message.key.id);return;
    }
    if(!['pausar','continuar','retomar'].includes(action)){await sendReply(instance,message.key.remoteJid,'Use !pausar, !continuar ou !bot status neste grupo.',message.key.id);return;}
    const enabled=action!=='pausar';await setGroupEnabled(message.key.remoteJid,enabled);
    await recordEvent('info',`Bot ${enabled?'retomado':'pausado'} por administrador do bot em ${message.key.remoteJid}.`);
    await sendReply(instance,message.key.remoteJid,enabled?'▶️ Bot retomado neste grupo.':'⏸️ Bot pausado neste grupo. Use !continuar para retomar.',message.key.id);
}
