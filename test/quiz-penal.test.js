import test from 'node:test';
import assert from 'node:assert/strict';
import {quizQuestions} from '../src/content/quizQuestions.js';
import {quizExplanations} from '../src/content/quizExplanations.js';
import {v10Questions,v10Explanations,v10References} from '../src/content/quizQuestionsV10.js';
import {quizCatalog,quizFilter,selectLearningQuestion,buildQuestion} from '../src/services/learningService.js';
const normalize=s=>s.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]/g,'');
test('200 questões penais inéditas, completas e referenciadas; acervo total de 2060',()=>{
    assert.equal(v10Questions.length,200);
    assert.equal(quizQuestions.length,2060);
    assert.equal(new Set(quizQuestions.map(q=>q.id)).size,2060);
    assert.equal(new Set(quizQuestions.map(q=>normalize(q.text))).size,2060);
    const previous=new Set(quizQuestions.filter(q=>!q.id.startsWith('v10-')).map(q=>normalize(q.text)));
    const counts={};
    for(const q of v10Questions){
        assert.equal(q.category,'Direito Penal');assert.ok(!previous.has(normalize(q.text)),q.id);
        assert.equal(q.options.length,4);assert.equal(new Set(q.options.map(normalize)).size,4,q.id);
        assert.ok(q.options.every(v=>v.trim()&&v.length<=97),q.id);
        assert.ok(q.options[q.answer]);assert.ok(q.text.length<=255,q.id);
        assert.ok(['Fácil','Médio','Difícil'].includes(q.difficulty));
        counts[q.difficulty]=(counts[q.difficulty]||0)+1;
        assert.equal(quizExplanations[q.id],v10Explanations[q.id]);
        assert.match(v10Explanations[q.id],/Código Penal, art\. /);
        assert.ok(v10References[q.id].article);assert.match(v10References[q.id].source,/planalto\.gov\.br/);
    }
    assert.deepEqual(counts,{'Fácil':24,'Médio':122,'Difícil':54});
    assert.equal(quizCatalog().find(([name])=>name==='Direito Penal')[1],220);
    assert.equal(quizCatalog().length,25);
});
test('tema penal e aliases selecionam somente Direito Penal em cada dificuldade',()=>{
    for(const theme of ['penal','direitopenal','Direito Penal']){
        for(const difficulty of ['facil','medio','dificil']){
            const filter=quizFilter({theme,difficulty});const q=selectLearningQuestion([],undefined,filter,()=>0);
            assert.equal(q.category,'Direito Penal');assert.equal(q.difficulty,filter.difficulty);
            const round=buildQuestion(q);assert.equal(round.options[round.answer],q.options[q.answer]);
            assert.equal(round.explanation,quizExplanations[q.id]);
        }
    }
    assert.equal(quizFilter({theme:'direito'}).category,'Direito e Constituição');
});
test('gabaritos preservam distinções jurídicas e legislação recente',()=>{
    const correct=prefix=>{const q=v10Questions.find(q=>q.text.startsWith(prefix));assert.ok(q,prefix);return q.options[q.answer];};
    assert.equal(correct('Após a Lei 14.994/2024'),'Crime autônomo');
    assert.equal(correct('Consentimento de pessoa menor de 14'),'Não');
    assert.equal(correct('Os efeitos do art. 92'),'Não, exigem declaração motivada, ressalvadas hipóteses legais');
    assert.equal(correct('Qual é a sequência do sistema trifásico'),'Pena-base; agravantes e atenuantes; aumentos e diminuições');
    assert.equal(correct('Importar ou exportar mercadoria proibida'),'Contrabando');
    assert.equal(correct('Iludir pagamento de tributo'),'Descaminho');
    assert.equal(correct('Quantas pessoas, no mínimo'),'Três');
});
