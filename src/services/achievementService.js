import { communityStore, groupState, messageActor, InputError } from './communityStore.js';
import { messageIdentity } from './messageIdentityService.js';

export const achievements = [
    { id: 'primeiro', icon: '🌱', title: 'Primeiro Acerto', metric: 'correct', target: 1 },
    { id: 'sabido', icon: '🧠', title: 'Mente Afiada', metric: 'correct', target: 10 },
    { id: 'mestre', icon: '🎓', title: 'Mestre do Quiz', metric: 'correct', target: 50 },
    { id: 'jogador', icon: '🎮', title: 'Bora Jogar', metric: 'games', target: 1 },
    { id: 'veterano', icon: '🕹️', title: 'Veterano dos Jogos', metric: 'games', target: 10 },
    { id: 'dedicado', icon: '🏅', title: 'Missão Cumprida', metric: 'weeks', target: 1 },
    { id: 'constante', icon: '💎', title: 'Constância de Ouro', metric: 'weeks', target: 4 }
];
export const missions = [
    { label: '📚 Responder 12 perguntas de quiz/desafio', metric: 'attempts', target: 12 },
    { label: '🎯 Acertar 5 perguntas de quiz/desafio', metric: 'correct', target: 5 },
    { label: '🎮 Concluir 5 jogos', metric: 'games', target: 5 }
];
export function missionWeek(now = Date.now()) {
    const local = new Date(now - 3 * 3600000);
    local.setUTCDate(local.getUTCDate() - (local.getUTCDay() + 6) % 7);
    return local.toISOString().slice(0, 10);
}
const freshWeek = now => ({ key: missionWeek(now), attempts: 0, correct: 0, games: 0, completed: false });
function player(g, actor, now) {
    actor = g.achievementAliases?.[actor] || actor;
    g.achievements ||= {};
    const p = g.achievements[actor] ||= { totals: { attempts: 0, correct: 0, games: 0, weeks: 0 }, unlocked: {}, title: null, seen: [] };
    if (p.week?.key !== missionWeek(now)) p.week = freshWeek(now);
    return p;
}
// Chamado na mesma transação dos resultados: mensagens repetidas não avançam missões.
export function recordAchievement(g, actor, { id, type, correct = false, now = Date.now() }) {
    if (!actor || !id || !['quiz', 'game'].includes(type)) return;
    const p = player(g, actor, now), key = `${type}:${id}`;
    if (p.seen.includes(key)) return;
    p.seen.push(key); p.seen = p.seen.slice(-1000);
    if (type === 'quiz') {
        p.totals.attempts++; p.week.attempts++;
        if (correct) { p.totals.correct++; p.week.correct++; }
    } else { p.totals.games++; p.week.games++; }
    if (!p.week.completed && missions.every(m => p.week[m.metric] >= m.target)) {
        p.week.completed = true; p.totals.weeks++;
    }
    for (const a of achievements) if (p.totals[a.metric] >= a.target) p.unlocked[a.id] ||= now;
}
export function achievementView(g, actor, now = Date.now()) {
    actor = g?.achievementAliases?.[actor] || actor;
    const p = g?.achievements?.[actor];
    return { totals: p?.totals || { attempts: 0, correct: 0, games: 0, weeks: 0 },
        week: p?.week?.key === missionWeek(now) ? p.week : freshWeek(now),
        unlocked: p?.unlocked || {}, title: achievements.find(a => a.id === p?.title && p.unlocked[a.id]) || null };
}
export async function bindAchievementIdentity(message) {
    const identity = messageIdentity(message);
    if (!identity.phone || !identity.enriched || !identity.matched || message.key.fromMe) return;
    const canonical = `${identity.phone}@s.whatsapp.net`;
    const aliases = [canonical, ...(identity.enriched && identity.matched ? [identity.jid, ...(identity.jids || [])] : [])].filter(Boolean);
    const state = await communityStore.read();
    const current = state.groups[message.key.remoteJid]?.achievementAliases || {};
    if (aliases.every(a=>current[a] === canonical)) return;
    await communityStore.update(s=>{
        const g=groupState(s,message.key.remoteJid);g.achievementAliases ||= {};
        for (const alias of aliases) g.achievementAliases[alias]=canonical;
    });
}
export async function userAchievements(message, now = Date.now()) {
    const state = await communityStore.read();
    return achievementView(state.groups[message.key.remoteJid], messageActor(message), now);
}
export async function chooseTitle(message, id, now = Date.now()) {
    return communityStore.update(s => {
        const p = player(groupState(s, message.key.remoteJid), messageActor(message), now);
        if (id === 'remover') { p.title = null; return null; }
        const title = achievements.find(a => a.id === id);
        if (!title || !p.unlocked[id]) throw new InputError('🔒 Você ainda não desbloqueou esse título. Veja !conquistas.');
        p.title = id; return title;
    });
}
export async function recordSimpleGame(message, instance, game, now = Date.now()) {
    if (!message.key.id) return;
    await communityStore.update(s => recordAchievement(groupState(s, message.key.remoteJid), messageActor(message),
        { id: `${instance}:${message.key.id}:${game}`, type: 'game', now }));
}
export const titleLine = view => view.title ? `${view.title.icon} Título: *${view.title.title}*` : '🏅 Título: nenhum selecionado • !conquistas';
