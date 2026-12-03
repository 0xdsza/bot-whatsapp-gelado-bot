import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { projectRelegation, formatRelegation } from '../src/services/relegationService.js';
const fixture = JSON.parse(fs.readFileSync(new URL('./relegation-fixture.json', import.meta.url)));
function games(gremio = 0, mirassol = 0) {
    const events = structuredClone(fixture);
    for (const e of events) for (const t of e.competitions[0].competitors) t.score = '0';
    for (const e of events) {
        const ts = e.competitions[0].competitors;
        if (ts.some(t => t.team.id === '6273')) { ts.find(t => t.team.id === '6273').score = String(gremio); ts.find(t => t.team.id === '9169').score = String(mirassol); }
        if (ts.some(t => t.team.id === '1936')) ts.find(t => t.team.id === '1936').score = '1';
        if (ts.some(t => t.team.id === '6086')) ts.find(t => t.team.id !== '6086').score = '3';
    }
    return events;
}
test('Inter vencendo e Grêmio empatando: Botafogo e Grêmio no Z4; base não muda', () => {
    const events = games(); const rows = projectRelegation(events);
    assert.equal(rows.find(r => r.name === 'Internacional').rank, 16);
    assert.equal(rows.find(r => r.name === 'Grêmio').points, 42);
    assert.equal(rows.find(r => r.name === 'Botafogo').down, true);
    assert.deepEqual(projectRelegation([...events, ...events]), rows);
    assert.deepEqual(projectRelegation(events), rows);
    assert.match(formatRelegation(events), /SE TERMINASSE AGORA/);
});
test('1 a 0 do Grêmio sinaliza empate na linha do Z4; 2 a 0 resolve pelo saldo', () => {
    const tie = projectRelegation(games(1, 0));
    assert.equal(tie.find(r => r.name === 'Grêmio').uncertain, true);
    assert.equal(tie.find(r => r.name === 'Mirassol').uncertain, true);
    const win = projectRelegation(games(2, 0));
    assert.equal(win.find(r => r.name === 'Grêmio').down, false);
    assert.equal(win.find(r => r.name === 'Mirassol').down, true);
});
test('partidas ausentes ou placares inválidos não geram classificação', () => {
    assert.throws(() => projectRelegation(games().slice(1)), /Faltam/);
    const events = games(); events[0].competitions[0].competitors[0].score = '?';
    assert.throws(() => projectRelegation(events), /Placar/);
});
