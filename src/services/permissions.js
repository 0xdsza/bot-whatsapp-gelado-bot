import { getGroupMetadata } from './evolutionApi.js';
export const ownerCommands = new Set(['ban', 'clear', 'make']);
export const groupAdminCommands = new Set(['everyone', 'cron']);
export function isOwner(message) {
    if (message.key?.fromMe === true) return true;
    const ids = (process.env.BOT_OWNER_IDS || '').split(',').map(s => s.trim()).filter(Boolean);
    const jid = message.key?.participant;
    return !!jid && ids.some(id => jid === id || jid === `${id}@s.whatsapp.net`);
}
export async function isGroupAdmin(message, instance) {
    if (isOwner(message)) return true;
    const data = await getGroupMetadata(instance, message.key.remoteJid);
    const group = Array.isArray(data) ? data[0] : data;
    return (group?.participants || []).some(p => [p.id, p.phoneNumber, p.jid, p.lid].filter(Boolean).includes(message.key.participant) && (p.admin === 'admin' || p.admin === 'superadmin' || p.isAdmin === true || p.isSuperAdmin === true));
}
export async function authorizeCommand(command, message, instance) {
    if (ownerCommands.has(command)) return isOwner(message);
    if (groupAdminCommands.has(command)) return isGroupAdmin(message, instance);
    return true;
}
