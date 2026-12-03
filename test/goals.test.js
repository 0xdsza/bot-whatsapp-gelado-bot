import test from 'node:test';
import assert from 'node:assert/strict';
import { GOAL_GROUP, goalSnapshot, goalNotice, runGoalMonitor } from '../src/services/goalService.js';

const event = (home, away, state = 'in') => ({ id: '1', date: '2026-12-02T23:00:00Z', competitions: [{ status: { type: { state }, displayClock: "45'" }, competitors: [
    { homeAway: 'away', score: String(away), team: { displayName: 'Visitante' } },
    { homeAway: 'home', score: String(home), team: { displayName: 'Mandante' } }
] }] });
test('primeira consulta não anuncia gols antigos; placar crescente e VAR são distintos', () => {
    const initial = goalSnapshot(event(1, 0));
    assert.equal(goalNotice(null, initial), null);
    assert.equal(goalNotice(initial, initial), null);
    assert.match(goalNotice(initial, goalSnapshot(event(1, 1))), /GOOOL! Visitante/);
    assert.match(goalNotice(initial, goalSnapshot(event(0, 0))), /corrigido/);
    assert.match(goalNotice(initial, goalSnapshot(event(2, 0, 'post'))), /Encerrado/);
    assert.equal(goalSnapshot(event('?', 0)), null);
});
test('monitor envia só ao kikas, persiste deduplicação e acompanha pausa sem acumular gols', async () => {
    const state = { games: {} }; const sent = []; let enabled = true; let current = event(0, 0);
    const options = { fetchGames: async () => [current], stateStore: { update: async fn => fn(state) }, allows: async () => enabled,
        send: async (...args) => sent.push(args), log: async () => {} };
    await runGoalMonitor(options);
    current = event(1, 0); await runGoalMonitor(options); await runGoalMonitor(options);
    assert.equal(sent.length, 1); assert.equal(sent[0][1], GOAL_GROUP);
    enabled = false; current = event(2, 0); await runGoalMonitor(options);
    enabled = true; await runGoalMonitor(options); assert.equal(sent.length, 1);
    current = event(2, 1); await runGoalMonitor(options); assert.equal(sent.length, 2);
});
test('falha na fonte não altera estado e falha de envio não duplica tentativa', async () => {
    const state = { games: { '1': goalSnapshot(event(0, 0)) } }; let attempts = 0;
    const options = { stateStore: { update: async fn => fn(state) }, allows: async () => true, log: async () => {},
        send: async () => { attempts++; throw Error('timeout'); } };
    await assert.rejects(runGoalMonitor({ ...options, fetchGames: async () => { throw Error('offline'); } }));
    assert.deepEqual(state.games['1'].scores, [0, 0]);
    options.fetchGames = async () => [event(1, 0)];
    await runGoalMonitor(options); await runGoalMonitor(options); assert.equal(attempts, 1);
});
