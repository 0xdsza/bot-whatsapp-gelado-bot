import axios from 'axios';
import { load } from 'cheerio';

const http = axios.create({ timeout: 15000 });
const cache = new Map();
async function cached(key, ttl, fetcher) {
    const hit = cache.get(key);
    if (hit && hit.expires > Date.now()) return hit.value;
    const value = Promise.resolve().then(fetcher);
    const entry = { value, expires: Date.now() + ttl };
    cache.set(key, entry);
    try { return await value; } catch (error) { if (cache.get(key) === entry) cache.delete(key); throw error; }
}
export const leagues = {
    brasileirao: { slug: 'bra.1', name: 'Brasileirão Série A' },
    libertadores: { slug: 'conmebol.libertadores', name: 'Libertadores' },
    sulamericana: { slug: 'conmebol.sudamericana', name: 'Sul-Americana' }
};
const timezone = 'America/Sao_Paulo';
const localDate = (date) => new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
const compact = (date) => localDate(date).replaceAll('-', '');
const stamp = (date) => new Intl.DateTimeFormat('pt-BR', { timeZone: timezone, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(date);
const footer = () => `\n\nFonte: ESPN • Consulta: ${stamp(new Date())} (Brasília)`;
export async function scoreboard(slug, dates) {
    return cached(`games:${slug}:${dates}`, 30000, async () => {
        const { data } = await http.get(`https://site.web.api.espn.com/apis/site/v2/sports/soccer/${slug}/scoreboard`, { params: { dates, limit: 100, lang: 'pt', region: 'br' } });
        if (!Array.isArray(data.events)) throw new Error('Placar ESPN em formato inesperado');
        return data.events;
    });
}
export function formatGame(event) {
    const game = event.competitions?.[0];
    const home = game?.competitors?.find(t => t.homeAway === 'home');
    const away = game?.competitors?.find(t => t.homeAway === 'away');
    if (!home || !away) return null;
    const status = game.status || event.status || {};
    const state = status.type?.state;
    const score = state === 'pre' ? 'x' : `${home.score ?? '?'} x ${away.score ?? '?'}`;
    const label = status.type?.completed ? 'Encerrado' : state === 'in' ? `🔴 Ao vivo ${status.displayClock || ''}` : state === 'pre' ? 'Agendado' : status.type?.description || 'Status indisponível';
    return `${home.team.displayName} ${score} ${away.team.displayName}\n${stamp(new Date(event.date))} • ${label}`;
}
export async function getFootballGames(key, now = new Date()) {
    const league = leagues[key];
    if (!league) throw new Error('Campeonato inválido');
    const day = offset => new Date(now.getTime() + offset * 86400000);
    const loadDays = async offsets => {
        const batches = await Promise.all(offsets.map(offset => scoreboard(league.slug, compact(day(offset)))));
        return [...new Map(batches.flat().map(event => [event.id, event])).values()];
    };
    // A ESPN aceita um dia por consulta para estas competições.
    let events = (await loadDays([-1, 0, 1])).filter(e => localDate(new Date(e.date)) === localDate(now));
    if (!events.length) {
        events = (await loadDays([0, 1, 2, 3, 4, 5, 6, 7, 8]))
            .filter(e => localDate(new Date(e.date)) >= localDate(now) && localDate(new Date(e.date)) <= localDate(day(7)));
    }
    events.sort((a, b) => new Date(a.date) - new Date(b.date));
    const today = events.filter(e => localDate(new Date(e.date)) === localDate(now));
    const live = events.filter(e => (e.competitions?.[0]?.status || e.status)?.type?.state === 'in');
    const selected = live.length ? live : today.length ? today : events;
    const title = live.length ? 'Ao vivo' : today.length ? 'Jogos de hoje' : 'Próximos 7 dias';
    const lines = selected.slice(0, 12).map(formatGame).filter(Boolean);
    return `⚽ *${league.name} — ${title}*\n\n${lines.length ? lines.join('\n\n') : 'Nenhum jogo informado pela fonte nesse período.'}${selected.length > 12 ? '\n\nMostrando os primeiros 12 jogos.' : ''}${footer()}`;
}
export async function getCurrentScores(now = new Date()) {
    const batches = await Promise.all([-1, 0, 1].map(offset => scoreboard('bra.1', compact(new Date(now.getTime() + offset * 86400000)))));
    const events = [...new Map(batches.flat().map(event => [event.id, event])).values()]
        .filter(event => localDate(new Date(event.date)) === localDate(now))
        .sort((a, b) => new Date(a.date) - new Date(b.date));
    return `⚽ *Brasileirão Série A — Placares de hoje*\n\n${events.map(formatGame).filter(Boolean).join('\n\n') || 'Nenhum jogo informado para hoje.'}${footer()}`;
}
export function collectStandings(node, result = []) {
    if (Array.isArray(node.standings?.entries) && node.standings.entries.length) result.push({ ...node.standings, name: node.name });
    for (const child of node.children || []) collectStandings(child, result);
    return result;
}
export function formatStandings(data, key) {
    const groups = collectStandings(data);
    if (!groups.length) return `📊 *${leagues[key].name}*\n\nClassificação ainda não disponibilizada pela fonte.${footer()}`;
    const stat = (entry, name) => entry.stats?.find(s => s.name === name)?.displayValue ?? '—';
    const sections = groups.map(group => {
        const entries = [...group.entries].sort((a, b) => Number(stat(a, 'rank')) - Number(stat(b, 'rank')));
        const heading = key === 'libertadores' ? `*${group.name?.replace(/^Group /, 'Grupo ')} — ${group.season}*` : `*Temporada ${group.season}*`;
        return `${heading}\n` + entries.map((e, i) => `${stat(e, 'rank') === '—' ? i + 1 : stat(e, 'rank')}. ${e.team.displayName} — ${stat(e, 'points')} pts | ${stat(e, 'gamesPlayed')} J | ${stat(e, 'wins')} V | SG ${stat(e, 'pointDifferential')}`).join('\n');
    });
    return `📊 *Tabela — ${leagues[key].name}*\n${key === 'libertadores' ? 'Fase de grupos; esta classificação não representa o mata-mata.\n' : ''}\n${sections.join('\n\n')}\n\nJ: jogos • V: vitórias • SG: saldo de gols${footer()}`;
}
export async function getFootballStandings(key) {
    const { slug } = leagues[key];
    const data = await cached(`table:${slug}`, 300000, async () => {
        const response = await http.get(`https://site.web.api.espn.com/apis/v2/sports/soccer/${slug}/standings`, { params: { lang: 'pt', region: 'br' } });
        if (!response.data?.children && !response.data?.standings) throw new Error('Tabela ESPN em formato inesperado');
        return response.data;
    });
    return formatStandings(data, key);
}
const clean = text => text.replace(/\s+/g, ' ').trim();
export function parseVctEvents(html) {
    const $ = load(html);
    if (!$('a.event-item').length) throw new Error('Página VLR em formato inesperado');
    return $('a.event-item').toArray().map(el => {
        const item = $(el);
        const dates = item.find('.mod-dates').clone();
        dates.find('.event-item-desc-item-label').remove();
        return { title: clean(item.find('.event-item-title').text()), status: clean(item.find('.event-item-desc-item-status').text()), dates: clean(dates.text()), url: new URL(item.attr('href'), 'https://www.vlr.gg').href };
    }).filter(e => /^VCT\s+\d{4}:\s+Americas?\b/i.test(e.title));
}
export async function getVctAmericas() {
    const events = await cached('vct:events', 300000, async () => {
        const { data } = await http.get('https://www.vlr.gg/events');
        return parseVctEvents(data);
    });
    const active = events.filter(e => e.status !== 'completed');
    // Preserva espaço para o torneio principal, mesmo com muitas classificatórias.
    const main = active.filter(e => /Americas\b/i.test(e.title));
    const selected = [...main, ...active.filter(e => !main.includes(e))].slice(0, 6);
    const status = { ongoing: 'Em andamento', upcoming: 'Próximo', completed: 'Encerrado' };
    return `🎮 *VCT Americas*\n\n${selected.length ? selected.map(e => `*${e.title}*\n${status[e.status] || e.status} • ${e.dates}\n${e.url}`).join('\n\n') : 'Nenhum evento atual ou próximo encontrado na página da fonte.'}\n\nFonte: VLR.gg • Consulta: ${stamp(new Date())} (Brasília)\nhttps://www.vlr.gg/events`;
}
