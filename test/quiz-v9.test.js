import test from 'node:test';import assert from 'node:assert/strict';
import {quizQuestions} from '../src/content/quizQuestions.js';
import {quizExplanations} from '../src/content/quizExplanations.js';
import {v9Questions} from '../src/content/quizQuestionsV9.js';
import {quizFilter,selectLearningQuestion,quizCatalog} from '../src/services/learningService.js';
const normalize=s=>s.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]/g,'');
test('240 perguntas novas: 80 política/social, 60 história do Brasil, 60 gerais Brasil, 40 filosofia',()=>{
    assert.equal(v9Questions.length,240);assert.equal(quizQuestions.length,1860);
    const count=v9Questions.reduce((a,q)=>(a[q.category]=(a[q.category]||0)+1,a),{});
    assert.deepEqual(count,{'Política e Ciências Sociais':80,'História do Brasil':60,'Conhecimentos gerais':60,Filosofia:40});
    assert.equal(new Set(quizQuestions.map(q=>q.id)).size,1860);assert.equal(new Set(quizQuestions.map(q=>normalize(q.text))).size,1860);
    for(const q of v9Questions){assert.equal(new Set(q.options.map(normalize)).size,4,q.id);assert.ok(q.options.every(s=>s.length<=97),q.id);assert.ok(q.options[q.answer]);assert.ok(quizExplanations[q.id]?.length>=20,q.id);}
    assert.equal(quizCatalog().length,24);assert.equal(quizCatalog().reduce((s,[,n])=>s+n,0),1860);
    assert.equal(quizFilter({theme:'politica'}).category,'Política e Ciências Sociais');assert.equal(quizFilter({theme:'historiabrasil'}).category,'História do Brasil');assert.equal(quizFilter({theme:'filosofia'}).category,'Filosofia');
});
test('aleatório bloqueia terceiro tema igual até quando só restam perguntas inéditas desse tema',()=>{
    const category='Conhecimentos gerais',recent=quizQuestions.filter(q=>q.category!==category).map(q=>q.id);
    const question=selectLearningQuestion(recent,category,{},()=>0,[],{category,count:2});assert.notEqual(question.category,category);
    const filtered=selectLearningQuestion(recent,category,{category},()=>0,[],{category,count:2});assert.equal(filtered.category,category);
});
