import { jsonStore } from './storage.js';
const store = jsonStore('operations.json', {
    settings: { defaultEnabled: true, cooldownSeconds: 5, groupPerMinute: 20 }, groups: {}, events: [], seen: {}, metrics: {}
});
export const readOperations = () => store.read();
export async function recordEvent(level, message) {
    await store.update(s => { s.events.unshift({ at: Date.now(), level, message: String(message).slice(0, 500) }); s.events = s.events.slice(0, 100); });
}
export async function rememberGroup(id, name) {
    if (!id?.endsWith('@g.us')) return;
    return store.update(s => {
        s.groups[id] ||= { id, name: name || id, enabled: s.settings.defaultEnabled, disabledCommands: [], lastSeen: null };
        if (name) s.groups[id].name = name;
        s.groups[id].lastSeen = Date.now();
    });
}
export async function updateGroup(id, patch) {
    if (!id?.endsWith('@g.us')) throw new Error('Grupo inválido');
    if (patch.disabledCommands?.length > 150) throw new Error('Comandos em excesso');
    if (typeof patch.enabled !== 'boolean' || !Array.isArray(patch.disabledCommands) || patch.disabledCommands.some(v => typeof v !== 'string' || !/^[a-z0-9_-]{1,30}$/.test(v))) throw new Error('Configuração de grupo inválida');
    return store.update(s => {
        if (!s.groups[id]) throw new Error('Grupo não encontrado');
        Object.assign(s.groups[id], { enabled: patch.enabled, disabledCommands: [...new Set(patch.disabledCommands)] });
    });
}
export async function updateSettings(patch) {
    if (typeof patch.defaultEnabled !== 'boolean' || !Number.isInteger(patch.cooldownSeconds) || patch.cooldownSeconds < 1 || patch.cooldownSeconds > 120 || !Number.isInteger(patch.groupPerMinute) || patch.groupPerMinute < 1 || patch.groupPerMinute > 100) throw new Error('Limites inválidos');
    return store.update(s => { s.settings = { defaultEnabled: patch.defaultEnabled, cooldownSeconds: patch.cooldownSeconds, groupPerMinute: patch.groupPerMinute }; });
}
export async function configureGroup(id, change) {
    if(!id?.endsWith('@g.us'))throw new Error('Grupo inválido.');
    if(!['command','cooldownSeconds','groupPerMinute'].includes(change.type))throw new Error('Configuração inválida.');
    if(change.type==='command'&&(!/^[a-z0-9_-]{1,30}$/.test(change.command||'')||typeof change.enabled!=='boolean'))throw new Error('Comando inválido.');
    const max=change.type==='cooldownSeconds'?120:100;
    if(change.type!=='command'&&change.value!==null&&(!Number.isInteger(change.value)||change.value<1||change.value>max))throw new Error(`Informe um número de 1 a ${max}, ou padrao.`);
    return store.update(s=>{
        const g=s.groups[id];if(!g)throw new Error('Grupo não encontrado.');
        if(change.type==='command')g.disabledCommands=change.enabled?(g.disabledCommands||[]).filter(c=>c!==change.command):[...new Set([...(g.disabledCommands||[]),change.command])];
        else {g.limits ||= {};if(change.value===null)delete g.limits[change.type];else g.limits[change.type]=change.value;}
        return g;
    });
}
export const effectiveGroupLimits=(state,id)=>({...state.settings,...state.groups[id]?.limits});
export async function groupAllows(id, command) {
    const state = await store.read();
    const group = state.groups[id];
    return (group?.enabled ?? state.settings.defaultEnabled) && (!command || !group?.disabledCommands?.includes(command));
}
export function actorId(message) {
    return message.key?.fromMe ? 'owner' : message.key?.participant || message.participant || '';
}
export async function hasIncoming(instance, message) {
    return !!(await store.read()).seen[`${instance}:${message.key?.remoteJid}:${message.key?.id}`];
}
export async function claimIncoming(instance, message) {
    if (!message.key?.id || !message.key.remoteJid) return false;
    return store.update(s => {
        const now = Date.now();
        const key = `${instance}:${message.key.remoteJid}:${message.key.id}`;
        if (s.seen[key]) return false;
        s.seen[key] = now;
        const entries = Object.entries(s.seen).filter(([,at]) => at > now - 86400000).slice(-10000);
        s.seen = Object.fromEntries(entries);
        s.metrics.received = (s.metrics.received || 0) + 1;
        return true;
    });
}
const userTimes = new Map();
const commandTimes = new Map();
export async function allowRate(group, actor, now = Date.now(), command = '') {
    if (!actor) return false;
    const settings = effectiveGroupLimits(await store.read(),group);
    const key = `${group}:${actor}:${command}`;
    // Limites isolados por pessoa e comando: a atividade dos demais não interfere.
    // groupPerMinute é o nome legado do campo persistido, mantido para compatibilidade.
    const recent = (commandTimes.get(key) || []).filter(t => t > now - 60000);
    if ((userTimes.get(key) ?? -Infinity) + (command.endsWith(':resposta')?Math.min(settings.cooldownSeconds,1):settings.cooldownSeconds) * 1000 > now || recent.length >= settings.groupPerMinute) return false;
    userTimes.set(key, now); commandTimes.set(key, [...recent, now]);
    if (userTimes.size > 5000) for (const [id,at] of userTimes) if (at < now - 120000) userTimes.delete(id);
    if (commandTimes.size > 5000) for (const [id,times] of commandTimes) if (!times.some(at => at > now-60000)) commandTimes.delete(id);
    return true;
}

const rateWarnings = new Map();
export function shouldWarnRate(group, now = Date.now(), actor = '') {
    const key=`${group}:${actor}`;
    if ((rateWarnings.get(key) ?? -Infinity) + 15000 > now) return false;
    rateWarnings.set(key, now);
    if (rateWarnings.size > 1000) for (const [id,at] of rateWarnings) if (at < now-60000) rateWarnings.delete(id);
    return true;
}

export function commandRateKey(command,args=[]) {
    const action=(args[0]||'').toLowerCase();
    if(command==='quiz')return /^[abcd]$/.test(action)?'quiz:resposta':['dar','ranking','resultado','acervo','parar','temas','tema','dificuldade','aleatorio'].includes(action)?`quiz:${action}`:'quiz';
    if(['desafio','revisao'].includes(command))return /^[abcd]$/.test(action)?`${command}:resposta`:['aceitar','cancelar'].includes(action)?`${command}:${action}`:command;
    if(command==='trocar'&&['aceitar','cancelar'].includes(action))return `trocar:${action}`;
    if(command==='lembrete'&&['listar','cancelar'].includes(action))return `lembrete:${action}`;
    if(command==='aniversario'&&['cadastrar','lista','listar','remover'].includes(action))return `aniversario:${action==='listar'?'lista':action}`;
    return command;
}

export async function setGroupEnabled(id,enabled){
    if(!id?.endsWith('@g.us')||typeof enabled!=='boolean')throw new Error('Grupo inválido.');
    return store.update(s=>{const group=s.groups[id];if(!group)throw new Error('Grupo não encontrado.');group.enabled=enabled;return group;});
}
