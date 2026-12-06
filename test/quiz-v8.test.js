import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {v8Questions,v8Explanations} from '../src/content/quizQuestionsV8.js';
import {quizQuestions} from '../src/content/quizQuestions.js';
const normalize=s=>s.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const correct=prefix=>{const q=v8Questions.find(q=>q.text.startsWith(prefix));assert.ok(q,prefix);return q.options[q.answer];};
test('mais 400 perguntas inéditas em texto, exatamente 20 por cada um dos 20 temas existentes',()=>{
    const old=quizQuestions.filter(q=>!q.id.startsWith('v8-')&&!q.id.startsWith('v9-')&&!q.id.startsWith('v10-')&&!q.id.startsWith('v11-')&&!q.id.startsWith('v12-')),oldTexts=new Set(old.map(q=>normalize(q.text))),oldCategories=new Set(old.map(q=>q.category));
    assert.equal(old.length,620);assert.equal(quizQuestions.length,2060);assert.equal(v8Questions.length,400);assert.equal(new Set(v8Questions.map(q=>normalize(q.text))).size,400);
    const count={};
    for(const q of v8Questions){assert.ok(!oldTexts.has(normalize(q.text)),q.text);assert.ok(oldCategories.has(q.category));count[q.category]=(count[q.category]||0)+1;
        assert.equal(q.options.length,4);assert.equal(new Set(q.options.map(v=>v.normalize('NFKC').trim().toLowerCase())).size,4,q.text);assert.ok(q.options[q.answer]);assert.ok(q.options.every(v=>v.length<=97));assert.ok(['Fácil','Médio','Difícil'].includes(q.difficulty));assert.ok(v8Explanations[q.id]?.length>=20,q.id);
    }
    assert.equal(Object.keys(count).length,20);for(const n of Object.values(count))assert.equal(n,20);
    assert.equal(new Set(quizQuestions.map(q=>q.id)).size,2060);
});
test('gabaritos novos de programação conferem pela execução real do JavaScript',()=>{
    const cases=[
        ['Em JavaScript, qual é o resultado de [2, 4, 6]',"[2,4,6].map(x=>x/2).join(',')"],
        ['Em JavaScript, qual é o resultado de [1, 2, 3, 4]','[1,2,3,4].filter(x=>x>2).length'],
        ['Qual valor resulta de [3, 5, 7]','[3,5,7].reduce((s,x)=>s+x,0)'],
        ['Em JavaScript, o que retorna typeof null','JSON.stringify(typeof null)'],
        ["Qual é o resultado de Boolean('')","Boolean('')"],
        ['Qual é o resultado de const a = [1, 2]','const a=[1,2];a.push(3);a.length'],
        ["Em JavaScript, qual é o resultado de '7' + 2","JSON.stringify('7'+2)"],
        ["Em JavaScript, qual é o resultado de Number('7') + 2","Number('7')+2"],
        ['Qual é o resultado de Math.floor(4.9)','Math.floor(4.9)']
    ];
    for(const [prefix,source]of cases)assert.equal(String(vm.runInNewContext(source,{}, {timeout:1000})),correct(prefix),prefix);
});
test('cálculos de matemática, física, química e arquitetura conferem',()=>{
    const cases=[['Qual é a soma dos divisores positivos de 18', [1,2,3,6,9,18].reduce((s,v)=>s+v,0)],['Se 3x − 7 = 20',(20+7)/3],['Qual é o determinante da matriz [[3, 2]',3*4-2*5],['Quantas diagonais possui um octógono',8*5/2],['Uma PG começa em 3',3*2**4],['Quantas formas há de escolher 2 pessoas',7*6/2],['Qual é a distância entre os pontos (1, 2)',Math.hypot(4-1,6-2)],['Qual é o produto das raízes de x² − 9x + 14',14],['Qual é o valor de sen(30°)',Math.sin(Math.PI/6)+Math.cos(Math.PI/3)],['Uma função f(x) = 4x + 1',(13-1)/4],['Quantos bits há em 4 bytes',4*8],['Qual é o valor decimal do número binário 10110',parseInt('10110',2)],['Quantas combinações diferentes podem ser representadas por 10 bits',2**10]];
    for(const [prefix,value]of cases)assert.ok(Math.abs(Number(correct(prefix))-value)<1e-8,prefix);
    assert.equal(correct('Qual é a energia cinética de 2 kg'),`${2*5**2/2} J`);
    assert.equal(correct('Uma força resultante de 24 N'),`${24/6} m/s²`);
    assert.equal(correct('Num resistor de 8 Ω'),`${8*2} V`);
    assert.equal(correct('Qual é a massa molar aproximada de CO₂'),`${12+2*16} g/mol`);
    assert.equal(correct('Qual número hexadecimal corresponde ao decimal 31'),(31).toString(16).toUpperCase());
});
test('derivadas e integrais novas conferem numericamente',()=>{
    const h=1e-5,derivative=(f,x)=>(f(x+h)-f(x-h))/(2*h);
    for(const [prefix,f,answer]of [
        ['Qual é a derivada de f(x) = 7x⁴',x=>7*x**4,x=>28*x**3],
        ['Qual é a derivada de f(x) = x·eˣ',x=>x*Math.exp(x),x=>Math.exp(x)*(1+x)],
        ['Qual é a derivada de f(x) = eˣ',Math.exp,Math.exp],
        ['Qual é a derivada de f(x) = ln(x)',Math.log,x=>1/x],
        ['Qual é a derivada de f(x) = ln(3x)',x=>Math.log(3*x),x=>1/x],
        ['Qual é a derivada de f(x) = sen(x)',Math.sin,Math.cos],
        ['Qual é a derivada de f(x) = cos(x)',Math.cos,x=>-Math.sin(x)],
        ['Qual é a derivada de f(x) = x⁻¹',x=>1/x,x=>-1/x**2]
    ]){assert.ok(correct(prefix));for(const x of [0.5,1,2])assert.ok(Math.abs(derivative(f,x)-answer(x))<1e-4,prefix);}
    assert.equal(correct('Qual é a derivada de f(x) = 7x⁴'),'28x³');assert.equal(correct('Qual é a derivada de f(x) = x·eˣ'),'eˣ(1 + x)');
    assert.equal(correct('Qual é a derivada de f(x) = ln(3x)'),'1/x');
    assert.equal(Number(correct('Qual é o valor de ∫₀¹ 3x² dx')),1);
    assert.equal(Number(correct('Qual é o valor de ∫₁³ 2 dx')),2*(3-1));
    for(const side of [-1,1]){const x=4+side*h;assert.ok(Math.abs((x*x-16)/(x-4)-Number(correct('Qual é o limite de (x² − 16)')))<1e-4);}
});
