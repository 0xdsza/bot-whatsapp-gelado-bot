import { actorId } from './operationsService.js';
const flows = new Map();
export function startFlow(type, message, data) {
    const actor = actorId(message);
    if (!actor) throw new Error('Remetente não identificado');
    const key = `${message.key.remoteJid}:${actor}`;
    flows.set(key, { type, data, until: Date.now() + 10*60000 });
}
export function getFlow(type, message) {
    const key = `${message.key.remoteJid}:${actorId(message)}`;
    const flow = flows.get(key);
    if (!flow || flow.until < Date.now()) { flows.delete(key); return null; }
    return flow.type === type ? flow.data : null;
}
export function cancelFlow(message) { return flows.delete(`${message.key.remoteJid}:${actorId(message)}`); }
