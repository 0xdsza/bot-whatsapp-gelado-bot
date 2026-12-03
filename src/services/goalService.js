import { scoreboard } from './sportsService.js';
import { jsonStore } from './storage.js';
import { groupAllows, recordEvent } from './operationsService.js';
import { sendMessage } from './evolutionApi.js';

// Destino exclusivo solicitado pelo dono; não usa os grupos da Estrela.
export const GOAL_GROUP = '557399910230-1628371824@g.us';
const store = jsonStore('footballGoals.json', { games: {} });

export function goalSnapshot(event) {
    const game = event.competitions?.[0];
    const status = game?.status || event.status;
    const home = game?.competitors?.find(t => t.homeAway === 'home');
    const away = game?.competitors?.find(t => t.homeAway === 'away');
    if (!event.id || !['pre', 'in', 'post'].includes(status?.type?.state) || !home || !away) return null;
    const scores = [home.score, away.score].map(v => /^\d+$/.test(String(v)) ? Number(v) : NaN);
    if (!scores.every(Number.isSafeInteger)) return null;
    return { id: String(event.id), date: event.date, scores, home: home.team.displayName, away: away.team.displayName,
        clock: status.displayClock || '', state: status.type.state };
}

export function goalNotice(previous, current) {
    if (!previous || current.state === 'pre') return null;
    const increased = current.scores.some((score, i) => score > previous.scores[i]);
    const decreased = current.scores.some((score, i) => score < previous.scores[i]);
    if (!increased && !decreased) return null;
    const teams = [current.home, current.away].filter((_, i) => current.scores[i] > previous.scores[i]);
    const title = decreased ? '📺 Placar corrigido (possível revisão/VAR)' : `⚽ GOOOL! ${teams.join(' e ')}`;
    return `${title}\n🏆 Brasileirão Série A\n\n${current.home} ${current.scores[0]} x ${current.scores[1]} ${current.away}\n${current.clock}${current.state === 'post' ? ' • Encerrado' : ''}\n\nFonte: ESPN`;
}

export async function runGoalMonitor({ now = new Date(), fetchGames = scoreboard, stateStore = store, allows = groupAllows, send = sendMessage, log = recordEvent } = {}) {
    const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' });
    const dates = [-1, 0, 1].map(offset => date.format(new Date(now.getTime() + offset * 86400000)).replaceAll('-', ''));
    const events = (await Promise.all(dates.map(day => fetchGames('bra.1', day)))).flat();
    const games = [...new Map(events.map(e => [e.id, e])).values()].map(goalSnapshot).filter(Boolean);
    const enabled = await allows(GOAL_GROUP, 'brasileirao');
    for (const current of games) {
        // Grava antes de enviar: entrega incerta não repete alertas após reinício.
        const notice = await stateStore.update(s => {
            const previous = s.games[current.id];
            s.games[current.id] = { ...current, seenAt: now.getTime() };
            for (const [id, game] of Object.entries(s.games)) if (game.seenAt < now.getTime() - 3 * 86400000) delete s.games[id];
            return goalNotice(previous, current);
        });
        if (!enabled || !notice || !(await allows(GOAL_GROUP, 'brasileirao'))) continue;
        try { await send(process.env.EVOLUTION_INSTANCE || 'general', GOAL_GROUP, notice); }
        catch { await log('error', 'Aviso de gol do Brasileirão com entrega incerta no É o kikas; sem reenvio automático.'); }
    }
}

export function startGoalMonitor() {
    let running = false;
    const tick = async () => {
        if (running) return;
        running = true;
        try { await runGoalMonitor(); }
        catch { await recordEvent('error', 'Não foi possível consultar os gols do Brasileirão.'); }
        finally { running = false; }
    };
    void tick();
    const timer = setInterval(tick, 30000);
    timer.unref();
    return timer;
}
