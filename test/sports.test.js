import test from 'node:test';
import assert from 'node:assert/strict';
import { formatGame, formatStandings, parseVctEvents } from '../src/services/sportsService.js';
const game = (type) => ({ date: '2026-11-26T23:00:00Z', competitions: [{ status: { type, displayClock: "32'" }, competitors: [{homeAway:'away', team:{displayName:'Visitante'},score:'1'},{homeAway:'home',team:{displayName:'Mandante'},score:'2'}] }] });
test('jogo agendado usa horário de Brasília sem inventar placar',()=>{
    const text = formatGame(game({state:'pre'}));
    assert.match(text,/Mandante x Visitante/);
    assert.match(text,/26\/11, 20:00/);
    assert.doesNotMatch(text,/2 x 1/);
});
test('placar ao vivo e final respeitam mandante, visitante e estado',()=>{
    assert.match(formatGame(game({state:'in'})),/Mandante 2 x 1 Visitante\n.*Ao vivo 32'/);
    assert.match(formatGame(game({state:'post',completed:true})),/Encerrado/);
});
test('tabela preserva grupo e ordena pela posição da fonte',()=>{
    const entry=(name,rank)=>({team:{displayName:name},stats:[{name:'rank',displayValue:String(rank)}]});
    const text=formatStandings({children:[{name:'Group A',standings:{name:'overall',season:2026,entries:[entry('Segundo',2),entry('Primeiro',1)]}}]},'libertadores');
    assert.match(text,/Grupo A — 2026/);
    assert.ok(text.indexOf('Primeiro')<text.indexOf('Segundo'));
    assert.match(text,/não representa o mata-mata/);
});
test('VCT filtra outras regiões e remove o rótulo de datas',()=>{
    const item=title=>`<a class="event-item" href="/event/1/test"><div class="event-item-title">${title}</div><span class="event-item-desc-item-status">upcoming</span><div class="mod-dates">Jan 3—Feb 26<div class="event-item-desc-item-label">Dates</div></div></a>`;
    const events=parseVctEvents(item('VCT 2027: Americas Kickoff')+item('VCT 2027: EMEA Kickoff'));
    assert.equal(events.length,1);
    assert.equal(events[0].dates,'Jan 3—Feb 26');
    assert.throws(()=>parseVctEvents('<h1>Unavailable</h1>'));
});
