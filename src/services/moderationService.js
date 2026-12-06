import {checkBan,hasLegacyBans,rememberBanIdentity} from './imageRankService.js';
import {isOwner} from './permissions.js';
import {prepareMessageIdentity,messageIdentity} from './messageIdentityService.js';
export const groupControlCommands=new Set(['pausar','continuar','retomar','bot']);
export async function blockedUser(message,instance){
    if(isOwner(message))return null;
    let identity=messageIdentity(message);
    let ban=await checkBan(identity.aliases);
    const legacy=await hasLegacyBans();
    // Old bans contain a bare LID only; enrich from trusted group metadata to
    // cover messages subsequently received with the phone address (and vice versa).
    if(!identity.phone||!ban&&legacy){
        try{identity=await prepareMessageIdentity(message,instance,{enrich:true});}
        catch{return {reason:'Não foi possível validar seu contato agora. Tente novamente.',identityUnavailable:true};}
        if(isOwner(message))return null;
        if(legacy&&!identity.matched)return {reason:'Não foi possível confirmar seu contato no grupo. Tente novamente.',identityUnavailable:true};
        ban=await checkBan(identity.aliases);
    }
    if(ban&&identity.enriched&&identity.matched&&(ban.aliases?.length||0)<2)await rememberBanIdentity(identity.phone,identity.aliases);
    return ban;
}
export const banNotice=ban=>ban.identityUnavailable?ban.reason:`🚫 Você está banido de usar o bot em todos os grupos.\nMotivo: ${ban.reason}\n${ban.until?'Até: '+new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'}).format(new Date(ban.until))+' (Brasília).':'Banimento permanente.'}`;
export const administrativeControls=new Set([...groupControlCommands,'ban','desbanir','unban','star','zerar','resetar','promove','rebaixa']);
const notices=new Map();
export function shouldNotifyBan(message,now=Date.now()){
    const key=`${message.key.remoteJid}:${messageIdentity(message).phone||messageIdentity(message).jid}`;
    if((notices.get(key)||0)+30000>now)return false;
    notices.set(key,now);if(notices.size>1000)for(const [id,at]of notices)if(at<now-30000)notices.delete(id);
    return true;
}
