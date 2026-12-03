import fs from 'node:fs';
import { scoreboard, formatGame } from './sportsService.js';

const baseline = JSON.parse(fs.readFileSync(new URL('../content/relegation2026.json', import.meta.url), 'utf8'));
const focus = ['Grêmio', 'Internacional', 'Mirassol', 'Botafogo'];
const criteria = ['points', 'wins', 'gd', 'gf'];
const compare = (a, b) => { for (const key of criteria) if (a[key] !== b[key]) return b[key] - a[key]; return 0; };

export function projectRelegation(events, teams = baseline.teams) {
    const rows = structuredClone(teams);
    const seen = new Set();
    for (const event of events) {
        if (seen.has(event.id)) continue;
        seen.add(event.id);
        const game = event.competitions?.[0];
        const state = (game?.status || event.status)?.type?.state;
        if (!['pre', 'in', 'post'].includes(state)) throw Error('Status de jogo indisponível');
        const competitors = game.competitors;
        if (competitors?.length !== 2) throw Error('Partida incompleta');
        for (let i = 0; i < 2; i++) {
            const team = rows.find(t => t.id === String(competitors[i].team.id));
            if (!team || team.played !== 37 || team.applied) throw Error('Rodada incompatível');
            team.applied = true;
            if (state === 'pre') continue;
            const score = competitors.map(t => /^\d+$/.test(String(t.score)) ? Number(t.score) : NaN);
            if (!score.every(Number.isSafeInteger)) throw Error('Placar indisponível');
            const gf = score[i], ga = score[1 - i];
            team.points += gf > ga ? 3 : gf === ga ? 1 : 0;
            team.wins += gf > ga ? 1 : 0;
            team.gd += gf - ga; team.gf += gf;
        }
    }
    if (rows.length !== 20 || rows.some(t => !t.applied)) throw Error('Faltam jogos da rodada final');
    rows.sort(compare);
    return rows.map((row, index) => {
        const tied = rows.filter(t => compare(t, row) === 0);
        const first = rows.findIndex(t => compare(t, row) === 0);
        const last = first + tied.length - 1;
        return { ...row, rank: index + 1, uncertain: first < 16 && last >= 16,
            rankLabel: tied.length > 1 ? `${first + 1}–${last + 1}` : String(index + 1),
            down: first >= 16 };
    });
}

export function formatRelegation(events, now = new Date()) {
    const rows = projectRelegation(events);
    const relevant = events.filter(e => e.competitions[0].competitors.some(t => focus.includes(rows.find(r => r.id === String(t.team.id))?.name)));
    const finished = events.every(e => (e.competitions[0].status || e.status)?.type?.completed);
    const title = finished ? '🏁 RODADA ENCERRADA' : '⏳ SE TERMINASSE AGORA...';
    const lines = rows.filter(r => focus.includes(r.name) || r.name === 'Corinthians').map(r =>
        `${r.uncertain ? '🟡' : r.down ? '🔴' : '🟢'} ${r.rankLabel}º *${r.name}* — ${r.points} pts | ${r.wins} V | SG ${r.gd > 0 ? '+' : ''}${r.gd}\n${r.uncertain ? '⚖️ Desempate pendente' : r.down ? '⬇️ Na zona de rebaixamento' : '⬆️ Fora do Z4'}`);
    const down = rows.filter(r => r.down).map(r => r.name).join(', ');
    const pending = rows.filter(r => r.uncertain);
    const clock = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(now);
    return `🌠 *SONHO DE FICAR NA SÉRIE A*\n🏆 Brasileirão 2026 • Última rodada\n━━━━━━━━━━━━━━━━━━\n\n📺 *PLACARES DA DISPUTA*\n\n${relevant.map(formatGame).join('\n\n')}\n\n${title}\n\n${lines.join('\n\n')}\n\n⬇️ *Z4 neste cenário:* ${down}.${pending.length ? `\n🟡 A vaga restante envolve ${pending.map(r => r.name).join(' e ')}: confronto direto/cartões precisam ser conferidos.` : ''}\n\n🧭 *O QUE CADA UM PRECISA*\n\n🔵 *Grêmio:* vencer é obrigatório. Com todos chegando a 44 pontos, saldo e gols marcados podem decidir; 1 a 0 contra o Mirassol pode levar aos cartões.\n\n🔴 *Inter:* precisa vencer. Se o Botafogo vencer também, a saída passa por vitória do Grêmio sobre o Mirassol e pelos desempates.\n\n🟡 *Mirassol:* empate ou vitória garantem a permanência. Se perder, depende dos concorrentes e dos desempates.\n\n⚫ *Botafogo:* vitória garante a permanência. Sem vencer, depende de Grêmio e Inter e, em empate, também pode entrar a diferença de gols do Mirassol.\n\n📌 Corinthians também entra na conta; Remo e Chapecoense já chegaram rebaixados.\n⚖️ Cálculo: pontos → vitórias → saldo → gols marcados. Empate na linha do Z4 fica pendente de confronto direto/cartões; sem inventar desempate.\n${finished ? '🏁 Projeção dos resultados finais; confira a homologação da CBF.' : '🔄 Projeção dos placares atuais: pode mudar até o apito final.'}\n🕒 ${clock} (Brasília)\n📡 Placares: ESPN • Base: tabela após 37 jogos\n📚 Cenários: ge/Itatiaia • Critérios: CBF`;
}

export async function getRelegationDream(now = new Date()) {
    const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
    if (date !== '2026-12-02') return '🌠 O !sonho acompanha a última rodada do Brasileirão 2026 (02/12). Use !gols e !tabelabrasileirao para consultas atuais.';
    const batches = await Promise.all(['20261202', '20261203'].map(day => scoreboard('bra.1', day)));
    const events = [...new Map(batches.flat().filter(e => e.date?.startsWith('2026-12-03T00:30')).map(e => [e.id, e])).values()];
    return formatRelegation(events, now);
}
