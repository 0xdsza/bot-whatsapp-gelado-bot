import {SUPERADMIN_NUMBERS} from '../config.js';
import {isQuizAdminNumber} from './quizAdminStore.js';
import {messageIdentity,normalizedJid,prepareMessageIdentity} from './messageIdentityService.js';
import { getGroupMetadata } from './evolutionApi.js';
export const ownerCommands = new Set(['star', 'clear', 'make', 'zerar', 'resetar', 'pausar', 'continuar', 'retomar', 'bot']);
export const moderatorCommands = new Set(['ban','desbanir','unban']);
export const botControlCommands = new Set(['pausar','continuar','retomar','bot']);
export function isQuizAdmin(message) {return !!messageIdentity(message).phone&&isQuizAdminNumber(messageIdentity(message).phone);}
export const canControlGroup=message=>isOwner(message)||isQuizAdmin(message);
export const groupAdminCommands = new Set(['everyone', 'cron', 'config']);
export function isOwner(message) {
    if (message.key?.fromMe === true) return true;
    const identity=messageIdentity(message);
    const ids=(process.env.BOT_OWNER_IDS||'').split(',').map(v=>v.trim()).filter(Boolean);
    const phones=[...SUPERADMIN_NUMBERS,...ids.filter(id=>/^\d+$/.test(id)),...ids.map(normalizedJid).filter(id=>id?.endsWith('@s.whatsapp.net')).map(id=>id.split('@')[0])];
    return !!identity.phone&&phones.includes(identity.phone)||!!identity.jid&&ids.map(normalizedJid).includes(identity.jid);

}
export async function isGroupAdmin(message, instance) {
    if(!isOwner(message))try{await prepareMessageIdentity(message,instance);}catch{}
    if (isOwner(message)) return true;
    const data = await getGroupMetadata(instance, message.key.remoteJid);
    const group = Array.isArray(data) ? data[0] : data;
    return (group?.participants || []).some(p => [p.id, p.phoneNumber, p.jid, p.lid].filter(Boolean).includes(message.key.participant) && (p.admin === 'admin' || p.admin === 'superadmin' || p.isAdmin === true || p.isSuperAdmin === true));
}
export async function authorizeCommand(command, message, instance) {
    if (ownerCommands.has(command)||moderatorCommands.has(command)) {if(!isOwner(message))try{await prepareMessageIdentity(message,instance);}catch{}return isOwner(message)||(moderatorCommands.has(command)||botControlCommands.has(command))&&isQuizAdmin(message);}
    if (groupAdminCommands.has(command)) {try{return await isGroupAdmin(message, instance);}catch{return false;}}
    return true;
}
