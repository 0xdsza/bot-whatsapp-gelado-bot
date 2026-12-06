import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import {createHash} from 'node:crypto';
import {quizQuestions} from '../src/content/quizQuestions.js';
import {quizExplanations} from '../src/content/quizExplanations.js';
import {v12Questions,v12Explanations,v12References,bibleBooks} from '../src/content/quizQuestionsV12.js';
import {quizCatalog,quizFilter,selectLearningQuestion,buildQuestion} from '../src/services/learningService.js';
const baseline=JSON.parse(fs.readFileSync(new URL('./fixtures/quiz-before-v12.json',import.meta.url),'utf8'));
const evidence=JSON.parse(fs.readFileSync(new URL('./fixtures/quiz-biblia-evidence.json',import.meta.url),'utf8'));
const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const normalized=value=>value.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const question=index=>v12Questions[index-1];
const correct=index=>{const q=question(index);return q.options[q.answer];};
const passage=index=>evidence.passages[question(index).id].verses.map(v=>v.text).join(' ');

test('Bíblia tem 200 questões completas: 100 AT, 100 NT, 60 fáceis, 120 médias e 20 difíceis',()=>{
 assert.equal(v12Questions.length,200);const counts={};
 const nt=new Set(['MAT','MRK','LUK','JHN','ACT','ROM','1CO','2CO','GAL','EPH','PHP','COL','1TI','2TI','TIT','PHM','HEB','JAS','1PE','1JN','JUD','REV']);
 for(const [i,q] of v12Questions.entries()){
  assert.equal(q.id,`v12-biblia-${String(i+1).padStart(3,'0')}`);assert.equal(q.category,'Bíblia');
  counts[q.difficulty]=(counts[q.difficulty]||0)+1;
  assert.equal(q.options.length,4);assert.equal(new Set(q.options.map(normalized)).size,4,q.id);
  assert.ok(q.text.length<=255&&q.options.every(v=>v.length<=97&&v.trim()),q.id);
  assert.ok(q.options[q.answer]);assert.equal(quizExplanations[q.id],v12Explanations[q.id]);assert.ok(v12Explanations[q.id].length>=30);
  const r=v12References[q.id];assert.ok(bibleBooks[r.book]);assert.equal(nt.has(r.book),i>=100,q.id);
  assert.ok(v12Explanations[q.id].includes(r.reference));assert.equal(r.reviewedAt,'2026-12-06');
  const source=evidence.passages[q.id];assert.equal(source.reference,r.reference);assert.equal(source.book,r.book);assert.equal(source.chapter,r.chapter);assert.equal(source.source,r.source);
  assert.deepEqual(source.verses.map(v=>v.verse),Array.from({length:r.verseEnd-r.verseStart+1},(_,j)=>r.verseStart+j));assert.ok(source.verses.every(v=>v.text.trim()));
  assert.equal(new URL(r.source).hostname,'ebible.org');assert.match(r.source,new RegExp(`/${r.book}${String(r.chapter).padStart(2,'0')}\\.htm#V${r.verseStart}$`));
  const round=buildQuestion(q);assert.equal(round.options[round.answer],q.options[q.answer]);assert.equal(round.explanation,v12Explanations[q.id]);
 }
 assert.deepEqual(counts,{'Fácil':60,'Médio':120,'Difícil':20});assert.equal(new Set(Object.values(v12References).map(r=>r.book)).size,53);
 assert.equal(Object.keys(evidence.passages).length,200);assert.match(evidence.sourceXmlSha256,/^[0-9a-f]{64}$/);
});

test('acervo passa a 2060 em 25 temas sem alterar conteúdo, dificuldade ou explicações das 1860 anteriores',()=>{
 const old=quizQuestions.filter(q=>!q.id.startsWith('v12-'));
 assert.equal(old.length,baseline.count);assert.equal(hash(old),baseline.contentSha256);
 assert.equal(hash(old.map(q=>[q.id,quizExplanations[q.id]])),baseline.explanationsSha256);
 assert.equal(quizQuestions.length,2060);assert.equal(new Set(quizQuestions.map(q=>q.id)).size,2060);assert.equal(new Set(quizQuestions.map(q=>normalized(q.text))).size,2060);
 assert.equal(quizCatalog().length,25);assert.equal(quizCatalog().find(([name])=>name==='Bíblia')[1],200);
 assert.equal(quizQuestions.filter(q=>q.difficulty==='Difícil').length,420);
});

test('filtro bíblia com ou sem acento e todos os níveis seleciona apenas o novo tema',()=>{
 for(const theme of ['biblia','bíblia','Bíblia','BIBLIA'])for(const difficulty of ['facil','medio','dificil']){
  const filter=quizFilter({theme,difficulty});assert.equal(filter.category,'Bíblia');
  const seen=[];const pool=v12Questions.filter(q=>q.difficulty===filter.difficulty);
  for(let i=0;i<pool.length;i++){
   const q=selectLearningQuestion(seen,undefined,filter,()=>0);assert.equal(q.category,'Bíblia');assert.equal(q.difficulty,filter.difficulty);assert.ok(!seen.includes(q.id));seen.push(q.id);
  }
  assert.ok(seen.includes(selectLearningQuestion(seen,undefined,filter,()=>0).id));
 }
});

test('ciclo bíblico não repete antes das 200 e novas perguntas seguem prioridade das inéditas',()=>{
 const filter=quizFilter({theme:'biblia'}),seen=[];
 for(let i=0;i<200;i++){const q=selectLearningQuestion(seen,undefined,filter,()=>0);assert.ok(!seen.includes(q.id));seen.push(q.id);}
 assert.equal(new Set(seen).size,200);
 const history=Object.fromEntries(quizQuestions.filter(q=>!q.id.startsWith('v12-')).map(q=>[q.id,{lastAskedAt:1,timesAsked:1}]));
 assert.equal(selectLearningQuestion([],undefined,{},()=>0,[],undefined,history).category,'Bíblia');
});

test('gabaritos difíceis conferem com os trechos primários arquivados para revisão',()=>{
 const cases=[
  [19,'Novilha, cabra e carneiro',/heifer three years old.*she-goat three years old.*ram three years old/],
  [20,'Zafenate-Paneia',/Zaphenath-paneah/],[39,'Filha de Aminadabe e irmã de Naassom',/daughter of Amminadab.*sister of Nahshon/],
  [40,'Zelofeade',/Zelophehad.*Mahlah, Noah, and Hoglah, and Milcah, and Tirzah/],
  [59,'Dois príncipes dos midianitas',/two princes of Midian, Oreb and Zeeb/],[60,'Aías',/Ahijah, the son of Ahitub/],
  [79,'Hulda',/Huldah the prophetess, the wife of Shallum/],[80,'Salum, filho de Haloés',/Shallum the son of Hallohesh.*he and his daughters/],
  [99,'Jeudi',/Jehudi read it in the ears of the king/],[100,'Zacarias, filho de Berequias, filho de Ido',/Zechariah the son of Berechiah, the son of Iddo/],
  [119,'Filha de Fanuel, da tribo de Aser',/daughter of Phanuel, of the tribe of Asher/],[120,'Abilene',/Lysanias tetrarch of Abilene/],
  [139,'Caná e Cafarnaum',/Cana of Galilee.*son was sick at Capernaum/],[140,'Betsaida',/Bethsaida.*trees/],
  [159,'Alexandre e Rufo',/father of Alexander and Rufus/],[160,'Tiago, o menor, e José',/mother of James the less and of Joses/],
  [179,'Manaém',/Manaen the foster-brother of Herod the tetrarch/],[180,'Sópater',/Sopater of Beroea, the son of Pyrrhus/],
  [199,'Trófimo',/Trophimus I left at Miletus sick/],[200,'Sardônica',/the fifth, sardonyx/],
 ];
 for(const [index,answer,sourcePattern] of cases){assert.equal(correct(index),answer);assert.match(passage(index),sourcePattern,question(index).id);assert.equal(question(index).difficulty,'Difícil');}
});

test('detalhes frequentemente confundidos mantêm gabarito específico e sustentado pelo texto',()=>{
 assert.equal(correct(24),'Maná');assert.match(passage(24),/name thereof Manna/);
 assert.equal(correct(55),'Ana');assert.match(passage(55),/Hannah.*Samuel/);
 assert.equal(correct(70),'Um redemoinho');assert.match(passage(70),/Elijah went up by a whirlwind/);
 assert.equal(correct(81),'Um grande peixe');assert.match(passage(81),/great fish/);
 assert.equal(correct(105),'Ouro, incenso e mirra');assert.match(passage(105),/gold and frankincense and myrrh/);
 assert.equal(correct(130),'Cinco');assert.match(passage(130),/five porches/);assert.equal(v12References[question(130).id].verseEnd,2);
 assert.equal(correct(132),'Cinco pães e dois peixes');assert.match(passage(132),/five loaves, and two fishes/);
 assert.equal(correct(133),'Sete');assert.match(passage(133),/And they said, Seven/);
 assert.equal(correct(165),'Malta');assert.match(passage(165),/Melita/);
 assert.equal(correct(174),'Zeus e Hermes');assert.match(passage(174),/Barnabas, Jupiter; and Paul, Mercury/);
 assert.equal(correct(184),'O amor ao dinheiro');assert.match(passage(184),/love of money is a root/);
 assert.equal(correct(193),'Sua avó Loide e sua mãe Eunice');assert.match(passage(193),/grandmother Lois, and thy mother Eunice/);
});
