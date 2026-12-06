import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {quizQuestions} from '../src/content/quizQuestions.js';
import {quizExplanations} from '../src/content/quizExplanations.js';
import {v11Questions,v11Explanations,v11References,v11Sources} from '../src/content/quizQuestionsV11.js';
import {quizCatalog,quizFilter,selectLearningQuestion,buildQuestion} from '../src/services/learningService.js';
const baseline=JSON.parse(fs.readFileSync(new URL('./fixtures/quiz-before-v11.json',import.meta.url),'utf8'));
const normalize=s=>s.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const correct=id=>{const q=v11Questions.find(q=>q.id===id);assert.ok(q,id);return q.options[q.answer];};
test('as 346 difíceis anteriores passam a Médio sem alterar IDs, conteúdo ou gabaritos',()=>{
    const old=quizQuestions.filter(q=>!q.id.startsWith('v11-')&&!q.id.startsWith('v12-'));
    assert.equal(old.length,baseline.count);assert.equal(baseline.hardIds.length,346);
    assert.equal(createHash('sha256').update(JSON.stringify(old.map(({difficulty,...rest})=>rest))).digest('hex'),baseline.contentSha256);
    for(const id of baseline.hardIds)assert.equal(old.find(q=>q.id===id)?.difficulty,'Médio',id);
    assert.equal(old.filter(q=>q.difficulty==='Difícil').length,0);
});
test('o novo Difícil contém exatamente 400 inéditas completas nos 24 temas',()=>{
    assert.equal(v11Questions.length,400);assert.equal(quizQuestions.length,2060);
    assert.deepEqual(quizQuestions.filter(q=>q.difficulty==='Difícil'&&!q.id.startsWith('v12-')),v11Questions);
    assert.equal(new Set(quizQuestions.map(q=>normalize(q.text))).size,2060);
    const counts={};
    for(const q of v11Questions){
        counts[q.category]=(counts[q.category]||0)+1;
        assert.equal(q.difficulty,'Difícil');assert.equal(q.options.length,4);
        assert.equal(new Set(q.options.map(o=>o.normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim())).size,4,q.id);
        assert.ok(q.options.every(o=>o.trim()&&o.length<=97),q.id);assert.ok(q.text.length<=255,q.id);
        assert.equal(quizExplanations[q.id],v11Explanations[q.id]);assert.ok(v11Explanations[q.id].length>=20,q.id);
        const refs=v11References[q.id];assert.equal(refs.reviewedAt,'2026-12-06');assert.ok(refs.sources.length);
        for(const key of refs.sources){assert.ok(v11Sources[key]?.[0]);assert.match(v11Sources[key][1],/^https:\/\//);}
        const round=buildQuestion(q);assert.equal(round.options[round.answer],q.options[q.answer]);assert.equal(round.explanation,v11Explanations[q.id]);
    }
    assert.equal(Object.keys(counts).length,24);assert.equal(Object.values(counts).filter(n=>n===20).length,16);assert.equal(Object.values(counts).filter(n=>n===10).length,8);
    assert.deepEqual(Object.keys(counts).sort(),quizCatalog().map(([name])=>name).filter(name=>name!=='Bíblia').sort());
});
test('todos os filtros difíceis usam a nova seleção e preservam rotação sem repetição',()=>{
    for(const [category] of quizCatalog().filter(([name])=>name!=='Bíblia')){
        const filter=quizFilter({theme:category,difficulty:'dificil'}),seen=[];
        const count=v11Questions.filter(q=>q.category===category).length;
        for(let i=0;i<count;i++){
            const q=selectLearningQuestion(seen,undefined,filter,()=>0);
            assert.ok(q.id.startsWith('v11-'));assert.equal(q.category,category);assert.ok(!seen.includes(q.id));seen.push(q.id);
        }
        assert.ok(seen.includes(selectLearningQuestion(seen,undefined,filter,()=>0).id));
    }
});
test('gabaritos de combinatória são verificados por enumeração independente',()=>{
    const permute=a=>a.length?a.flatMap((x,i)=>permute(a.filter((_,j)=>j!==i)).map(p=>[x,...p])):[[]];
    const evenDerangements=permute([0,1,2,3,4,5]).filter(p=>p.every((x,i)=>x!==i)).filter(p=>p.flatMap((x,i)=>p.slice(i+1).map(y=>x>y?1:0)).reduce((a,b)=>a+b,0)%2===0).length;
    assert.equal(evenDerangements,130);assert.equal(correct('v11-matematica-019'),String(evenDerangements));
    const orbits=new Set(Array.from({length:64},(_,n)=>n.toString(2).padStart(6,'0')).map(s=>Array.from({length:6},(_,i)=>s.slice(i)+s.slice(0,i)).sort()[0]));
    assert.equal(correct('v11-matematica-004'),String(orbits.size));
});
test('gabaritos JavaScript reproduzem as semânticas normativas nos casos mais sutis',async()=>{
    assert.equal(correct('v11-programacao-001'),`${Object.is(0,-0)} e ${0===-0}`);
    assert.equal(correct('v11-programacao-002'),String(new Map([[NaN,1],[NaN,2]]).size));
    assert.equal(correct('v11-programacao-005'),String(await Promise.resolve(7).finally(()=>99)));
    assert.deepEqual([1,2,3].map(parseInt),[1,NaN,NaN]);
    assert.equal(correct('v11-programacao-010'),String(new Set([0,-0,NaN,NaN]).size));
    assert.deepEqual(Object.keys({b:1,10:2,2:3,a:4}),['2','10','b','a']);
    const a=[];Promise.resolve().then(()=>a.push(1));a.push(2);await 0;a.push(3);
    assert.equal(correct('v11-programacao-017'),a.join(','));
    const o={x:7,f(){return ()=>this.x;}};assert.equal(correct('v11-programacao-019'),String(o.f().call({x:9})));
    function* g(){try{yield 1;}finally{yield 2;}}
    const i=g();i.next();assert.deepEqual(i.return(9),{value:2,done:false});assert.equal(correct('v11-programacao-020'),'{value:9,done:true}');assert.deepEqual(i.next(),{value:9,done:true});
});
test('cálculos físicos, farmacocinéticos e de votação mantêm unidades e hipóteses',()=>{
    assert.equal(correct('v11-farmacia-002'),String((80/200)/(40/50)).replace('.',','));
    assert.equal(correct('v11-farmacia-006'),'Vmax/2 para 3Vmax/4');assert.equal(3/(1+3),0.75);
    assert.equal(correct('v11-farmacia-014'),'4/3');assert.equal(1/(1-0.25),4/3);
    assert.equal(correct('v11-astronomia-006'),String(4**3/8**2));
    assert.equal(correct('v11-politica-002'),String(35+33*2));
    assert.equal(correct('v11-valorant-001'),`${1000/128} ms`.replace('.',','));
});
