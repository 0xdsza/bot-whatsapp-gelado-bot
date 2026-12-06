import {v12Questions} from './quizQuestionsV12.js';
import {v11Questions} from './quizQuestionsV11.js';
import {v10Questions} from './quizQuestionsV10.js';
import {v8Questions} from './quizQuestionsV8.js';
import {v9Questions} from './quizQuestionsV9.js';
// Perguntas autorais; alternativas embaralhadas a cada rodada.
import {v6Questions} from './quizQuestionsV6.js';
import {v7Questions} from './quizQuestionsV7.js';
export const quizQuestions = [
  {
    "id": "v2-math-1",
    "category": "Matemática",
    "difficulty": "Difícil",
    "text": "Se log₂(x) = 7, quanto vale x?",
    "options": [
      "128",
      "49",
      "64",
      "256"
    ],
    "answer": 0
  },
  {
    "id": "v2-math-2",
    "category": "Matemática",
    "difficulty": "Difícil",
    "text": "Qual é o resto de 7²⁰ na divisão por 10?",
    "options": [
      "1",
      "3",
      "7",
      "9"
    ],
    "answer": 0
  },
  {
    "id": "v2-math-3",
    "category": "Matemática",
    "difficulty": "Difícil",
    "text": "De quantas formas é possível escolher 3 pessoas entre 8, sem importar a ordem?",
    "options": [
      "56",
      "24",
      "336",
      "512"
    ],
    "answer": 0
  },
  {
    "id": "v2-math-4",
    "category": "Matemática",
    "difficulty": "Difícil",
    "text": "Uma moeda justa é lançada 4 vezes. Qual a probabilidade de sair exatamente 2 caras?",
    "options": [
      "3/8",
      "1/4",
      "1/2",
      "1/8"
    ],
    "answer": 0
  },
  {
    "id": "v2-math-5",
    "category": "Matemática",
    "difficulty": "Difícil",
    "text": "Qual é a derivada de x³ − 4x em relação a x?",
    "options": [
      "3x² − 4",
      "3x − 4",
      "x² − 4",
      "3x² + 4"
    ],
    "answer": 0
  },
  {
    "id": "v2-math-6",
    "category": "Matemática",
    "difficulty": "Difícil",
    "text": "Qual é a soma das raízes de 2x² − 10x + 3 = 0?",
    "options": [
      "5",
      "10",
      "3/2",
      "−5"
    ],
    "answer": 0
  },
  {
    "id": "v2-math-7",
    "category": "Matemática",
    "difficulty": "Difícil",
    "text": "Se o raio de uma esfera dobra, por quanto seu volume é multiplicado?",
    "options": [
      "8",
      "2",
      "4",
      "16"
    ],
    "answer": 0
  },
  {
    "id": "v2-math-8",
    "category": "Matemática",
    "difficulty": "Difícil",
    "text": "Qual é o determinante da matriz com linhas (2, 3) e (4, 7)?",
    "options": [
      "2",
      "26",
      "−2",
      "14"
    ],
    "answer": 0
  },
  {
    "id": "v2-logic-1",
    "category": "Lógica",
    "difficulty": "Difícil",
    "text": "Um relógio atrasa 3 minutos por hora real. Quantos minutos atrasará em 8 horas reais?",
    "options": [
      "24",
      "18",
      "21",
      "27"
    ],
    "answer": 0
  },
  {
    "id": "v2-logic-2",
    "category": "Lógica",
    "difficulty": "Difícil",
    "text": "Se P implica Q e Q é falso, o que se pode concluir?",
    "options": [
      "P é falso",
      "P é verdadeiro",
      "Q é verdadeiro",
      "Nada pode ser concluído sobre P"
    ],
    "answer": 0
  },
  {
    "id": "v2-logic-3",
    "category": "Lógica",
    "difficulty": "Difícil",
    "text": "Qual é a negação de “todos os alunos passaram”?",
    "options": [
      "Pelo menos um aluno não passou",
      "Nenhum aluno passou",
      "Todos os alunos reprovaram",
      "Pelo menos um aluno passou"
    ],
    "answer": 0
  },
  {
    "id": "v2-logic-4",
    "category": "Lógica",
    "difficulty": "Difícil",
    "text": "Três interruptores independentes têm dois estados cada. Quantas configurações existem?",
    "options": [
      "8",
      "6",
      "9",
      "12"
    ],
    "answer": 0
  },
  {
    "id": "v2-logic-5",
    "category": "Lógica",
    "difficulty": "Difícil",
    "text": "Em uma corrida sem empates, você ultrapassa quem está em segundo. Em que posição fica?",
    "options": [
      "Segundo",
      "Primeiro",
      "Terceiro",
      "Quarto"
    ],
    "answer": 0
  },
  {
    "id": "v2-logic-6",
    "category": "Lógica",
    "difficulty": "Difícil",
    "text": "Cinco máquinas idênticas fazem cinco peças em cinco minutos. Em quanto tempo cem máquinas fazem cem peças?",
    "options": [
      "5 minutos",
      "20 minutos",
      "100 minutos",
      "1 minuto"
    ],
    "answer": 0
  },
  {
    "id": "v2-logic-7",
    "category": "Lógica",
    "difficulty": "Difícil",
    "text": "Se A é maior que B, B é maior que C e D é maior que A, quem é necessariamente o maior?",
    "options": [
      "D",
      "A",
      "B",
      "C"
    ],
    "answer": 0
  },
  {
    "id": "v2-logic-8",
    "category": "Lógica",
    "difficulty": "Difícil",
    "text": "Qual expressão é equivalente a “não (P e Q)”?",
    "options": [
      "Não P ou não Q",
      "Não P e não Q",
      "P ou Q",
      "P e não Q"
    ],
    "answer": 0
  },
  {
    "id": "v2-physics-1",
    "category": "Física",
    "difficulty": "Difícil",
    "text": "Qual grandeza física é medida em tesla no SI?",
    "options": [
      "Densidade de fluxo magnético",
      "Resistência elétrica",
      "Potencial elétrico",
      "Carga elétrica"
    ],
    "answer": 0
  },
  {
    "id": "v2-physics-2",
    "category": "Física",
    "difficulty": "Difícil",
    "text": "Em um resistor de 6 Ω passa uma corrente de 2 A. Qual é a potência dissipada?",
    "options": [
      "24 W",
      "12 W",
      "6 W",
      "36 W"
    ],
    "answer": 0
  },
  {
    "id": "v2-physics-3",
    "category": "Física",
    "difficulty": "Difícil",
    "text": "No vácuo, o que ocorre com o comprimento de onda da luz quando sua frequência dobra?",
    "options": [
      "Cai pela metade",
      "Dobra",
      "Quadruplica",
      "Permanece igual"
    ],
    "answer": 0
  },
  {
    "id": "v2-physics-4",
    "category": "Física",
    "difficulty": "Difícil",
    "text": "Qual é a unidade de intensidade luminosa do SI?",
    "options": [
      "Candela",
      "Lúmen",
      "Lux",
      "Watt"
    ],
    "answer": 0
  },
  {
    "id": "v2-physics-5",
    "category": "Física",
    "difficulty": "Difícil",
    "text": "Se a velocidade de um corpo dobra, o que ocorre com sua energia cinética, mantendo a massa?",
    "options": [
      "Quadruplica",
      "Dobra",
      "Cai pela metade",
      "Permanece igual"
    ],
    "answer": 0
  },
  {
    "id": "v2-physics-6",
    "category": "Física",
    "difficulty": "Difícil",
    "text": "Dois resistores de 6 Ω são ligados em paralelo. Qual a resistência equivalente?",
    "options": [
      "3 Ω",
      "12 Ω",
      "6 Ω",
      "36 Ω"
    ],
    "answer": 0
  },
  {
    "id": "v2-physics-7",
    "category": "Física",
    "difficulty": "Difícil",
    "text": "Uma força resultante de 18 N atua em uma massa de 3 kg. Qual a aceleração?",
    "options": [
      "6 m/s²",
      "54 m/s²",
      "15 m/s²",
      "0,17 m/s²"
    ],
    "answer": 0
  },
  {
    "id": "v2-physics-8",
    "category": "Física",
    "difficulty": "Difícil",
    "text": "Qual fenômeno explica a mudança da frequência percebida de uma sirene em movimento relativo ao ouvinte?",
    "options": [
      "Efeito Doppler",
      "Efeito fotoelétrico",
      "Indução eletromagnética",
      "Difração de elétrons"
    ],
    "answer": 0
  },
  {
    "id": "v2-chem-1",
    "category": "Química",
    "difficulty": "Difícil",
    "text": "Isótopos de um mesmo elemento diferem em qual quantidade?",
    "options": [
      "Número de nêutrons",
      "Número de prótons",
      "Número atômico",
      "Carga do próton"
    ],
    "answer": 0
  },
  {
    "id": "v2-chem-2",
    "category": "Química",
    "difficulty": "Difícil",
    "text": "Qual é o número de oxidação do enxofre em H₂SO₄?",
    "options": [
      "+6",
      "+4",
      "−2",
      "+2"
    ],
    "answer": 0
  },
  {
    "id": "v2-chem-3",
    "category": "Química",
    "difficulty": "Difícil",
    "text": "Uma solução com pH 3 tem qual concentração de H⁺, aproximadamente?",
    "options": [
      "10⁻³ mol/L",
      "10³ mol/L",
      "3 mol/L",
      "10⁻¹¹ mol/L"
    ],
    "answer": 0
  },
  {
    "id": "v2-chem-4",
    "category": "Química",
    "difficulty": "Difícil",
    "text": "Qual ligação química predomina em um cristal de cloreto de sódio?",
    "options": [
      "Iônica",
      "Metálica",
      "Covalente apolar",
      "Ponte de hidrogênio"
    ],
    "answer": 0
  },
  {
    "id": "v2-chem-5",
    "category": "Química",
    "difficulty": "Difícil",
    "text": "Qual destes elementos pertence aos halogênios?",
    "options": [
      "Bromo",
      "Argônio",
      "Magnésio",
      "Enxofre"
    ],
    "answer": 0
  },
  {
    "id": "v2-chem-6",
    "category": "Química",
    "difficulty": "Difícil",
    "text": "Quantos mols de O₂ são necessários para queimar completamente 1 mol de CH₄?",
    "options": [
      "2",
      "1",
      "3",
      "4"
    ],
    "answer": 0
  },
  {
    "id": "v2-chem-7",
    "category": "Química",
    "difficulty": "Difícil",
    "text": "Qual é a geometria molecular do metano (CH₄)?",
    "options": [
      "Tetraédrica",
      "Linear",
      "Angular",
      "Trigonal plana"
    ],
    "answer": 0
  },
  {
    "id": "v2-chem-8",
    "category": "Química",
    "difficulty": "Difícil",
    "text": "Qual processo corresponde à passagem direta do estado sólido para o gasoso?",
    "options": [
      "Sublimação",
      "Fusão",
      "Condensação",
      "Solidificação"
    ],
    "answer": 0
  },
  {
    "id": "v2-bio-1",
    "category": "Biologia",
    "difficulty": "Difícil",
    "text": "Em qual organela ocorre o ciclo de Krebs nas células eucarióticas?",
    "options": [
      "Mitocôndria",
      "Lisossomo",
      "Complexo de Golgi",
      "Ribossomo"
    ],
    "answer": 0
  },
  {
    "id": "v2-bio-2",
    "category": "Biologia",
    "difficulty": "Difícil",
    "text": "Qual enzima sintetiza RNA usando DNA como molde na transcrição?",
    "options": [
      "RNA polimerase",
      "DNA ligase",
      "Pepsina",
      "Amilase"
    ],
    "answer": 0
  },
  {
    "id": "v2-bio-3",
    "category": "Biologia",
    "difficulty": "Difícil",
    "text": "Em um cruzamento Aa × Aa, qual a probabilidade de descendente aa, sob segregação mendeliana simples?",
    "options": [
      "25%",
      "50%",
      "75%",
      "100%"
    ],
    "answer": 0
  },
  {
    "id": "v2-bio-4",
    "category": "Biologia",
    "difficulty": "Difícil",
    "text": "O crossing-over ocorre tipicamente em qual etapa da meiose?",
    "options": [
      "Prófase I",
      "Metáfase II",
      "Anáfase II",
      "Telófase I"
    ],
    "answer": 0
  },
  {
    "id": "v2-bio-5",
    "category": "Biologia",
    "difficulty": "Difícil",
    "text": "Qual vaso leva sangue do ventrículo direito aos pulmões?",
    "options": [
      "Artéria pulmonar",
      "Veia pulmonar",
      "Aorta",
      "Veia cava superior"
    ],
    "answer": 0
  },
  {
    "id": "v2-bio-6",
    "category": "Biologia",
    "difficulty": "Difícil",
    "text": "Qual estrutura vegetal transporta principalmente água e sais minerais das raízes?",
    "options": [
      "Xilema",
      "Floema",
      "Estômato",
      "Cutícula"
    ],
    "answer": 0
  },
  {
    "id": "v2-bio-7",
    "category": "Biologia",
    "difficulty": "Difícil",
    "text": "Qual base nitrogenada do RNA substitui a timina do DNA?",
    "options": [
      "Uracila",
      "Guanina",
      "Citosina",
      "Adenina"
    ],
    "answer": 0
  },
  {
    "id": "v2-bio-8",
    "category": "Biologia",
    "difficulty": "Difícil",
    "text": "Na sucessão ecológica, como se chama a colonização de uma superfície inicialmente sem solo, como rocha recém-exposta?",
    "options": [
      "Sucessão primária",
      "Sucessão secundária",
      "Eutrofização",
      "Magnificação trófica"
    ],
    "answer": 0
  },
  {
    "id": "v2-geo-1",
    "category": "Geografia",
    "difficulty": "Difícil",
    "text": "Qual estreito separa a Ásia da América do Norte?",
    "options": [
      "Estreito de Bering",
      "Estreito de Gibraltar",
      "Estreito de Ormuz",
      "Estreito de Magalhães"
    ],
    "answer": 0
  },
  {
    "id": "v2-geo-2",
    "category": "Geografia",
    "difficulty": "Difícil",
    "text": "Qual país sul-americano tem litoral no Caribe e no Pacífico?",
    "options": [
      "Colômbia",
      "Equador",
      "Venezuela",
      "Peru"
    ],
    "answer": 0
  },
  {
    "id": "v2-geo-3",
    "category": "Geografia",
    "difficulty": "Difícil",
    "text": "Qual destes países NÃO tem litoral?",
    "options": [
      "Paraguai",
      "Suriname",
      "Guiana",
      "Uruguai"
    ],
    "answer": 0
  },
  {
    "id": "v2-geo-4",
    "category": "Geografia",
    "difficulty": "Difícil",
    "text": "As linhas que unem pontos de mesma altitude em um mapa são chamadas de quê?",
    "options": [
      "Curvas de nível",
      "Isóbaras",
      "Isotermas",
      "Meridianos"
    ],
    "answer": 0
  },
  {
    "id": "v2-geo-5",
    "category": "Geografia",
    "difficulty": "Difícil",
    "text": "Qual país é completamente cercado pelo território da África do Sul?",
    "options": [
      "Lesoto",
      "Botsuana",
      "Namíbia",
      "Zimbábue"
    ],
    "answer": 0
  },
  {
    "id": "v2-geo-6",
    "category": "Geografia",
    "difficulty": "Difícil",
    "text": "Qual corrente oceânica fria está associada à costa do Peru e do Chile?",
    "options": [
      "Corrente de Humboldt",
      "Corrente do Golfo",
      "Corrente do Brasil",
      "Corrente de Kuroshio"
    ],
    "answer": 0
  },
  {
    "id": "v2-geo-7",
    "category": "Geografia",
    "difficulty": "Difícil",
    "text": "Qual é a capital da Mongólia?",
    "options": [
      "Ulan Bator",
      "Astana",
      "Bishkek",
      "Dushanbe"
    ],
    "answer": 0
  },
  {
    "id": "v2-geo-8",
    "category": "Geografia",
    "difficulty": "Difícil",
    "text": "Na projeção de Mercator, qual propriedade é preservada localmente?",
    "options": [
      "Ângulos",
      "Áreas",
      "Todas as distâncias",
      "Proporção entre áreas continentais"
    ],
    "answer": 0
  },
  {
    "id": "v2-history-1",
    "category": "História",
    "difficulty": "Difícil",
    "text": "Qual tratado de 1494 dividiu áreas de exploração entre Portugal e Castela?",
    "options": [
      "Tratado de Tordesilhas",
      "Tratado de Madri",
      "Tratado de Petrópolis",
      "Tratado de Utrecht"
    ],
    "answer": 0
  },
  {
    "id": "v2-history-2",
    "category": "História",
    "difficulty": "Difícil",
    "text": "Qual revolta brasileira de 1835 foi protagonizada por africanos muçulmanos em Salvador?",
    "options": [
      "Revolta dos Malês",
      "Cabanagem",
      "Balaiada",
      "Sabinada"
    ],
    "answer": 0
  },
  {
    "id": "v2-history-3",
    "category": "História",
    "difficulty": "Difícil",
    "text": "Qual lei brasileira de 1850 proibiu o tráfico transatlântico de africanos escravizados?",
    "options": [
      "Lei Eusébio de Queirós",
      "Lei do Ventre Livre",
      "Lei dos Sexagenários",
      "Lei Áurea"
    ],
    "answer": 0
  },
  {
    "id": "v2-history-4",
    "category": "História",
    "difficulty": "Difícil",
    "text": "Qual imperador romano está ligado ao Édito de Milão de 313, junto com Licínio?",
    "options": [
      "Constantino",
      "Nero",
      "Augusto",
      "Trajano"
    ],
    "answer": 0
  },
  {
    "id": "v2-history-5",
    "category": "História",
    "difficulty": "Difícil",
    "text": "Em que século ocorreu a Revolução Gloriosa na Inglaterra?",
    "options": [
      "Século XVII",
      "Século XV",
      "Século XVI",
      "Século XVIII"
    ],
    "answer": 0
  },
  {
    "id": "v2-history-6",
    "category": "História",
    "difficulty": "Difícil",
    "text": "Qual civilização desenvolveu a escrita cuneiforme na Mesopotâmia?",
    "options": [
      "Suméria",
      "Fenícia",
      "Inca",
      "Asteca"
    ],
    "answer": 0
  },
  {
    "id": "v2-history-7",
    "category": "História",
    "difficulty": "Difícil",
    "text": "A queda de Constantinopla em 1453 ocorreu durante a expansão de qual império?",
    "options": [
      "Otomano",
      "Bizantino",
      "Carolíngio",
      "Mongol"
    ],
    "answer": 0
  },
  {
    "id": "v2-history-8",
    "category": "História",
    "difficulty": "Difícil",
    "text": "Qual movimento ocorreu em Pernambuco em 1824 contra o centralismo de D. Pedro I?",
    "options": [
      "Confederação do Equador",
      "Revolta da Armada",
      "Guerra dos Emboabas",
      "Revolução Praieira"
    ],
    "answer": 0
  },
  {
    "id": "v2-culture-1",
    "category": "Cultura",
    "difficulty": "Difícil",
    "text": "Quem escreveu o romance “Grande Sertão: Veredas”?",
    "options": [
      "João Guimarães Rosa",
      "Graciliano Ramos",
      "Jorge Amado",
      "José de Alencar"
    ],
    "answer": 0
  },
  {
    "id": "v2-culture-2",
    "category": "Cultura",
    "difficulty": "Difícil",
    "text": "Quem escreveu “A Hora da Estrela”?",
    "options": [
      "Clarice Lispector",
      "Lygia Fagundes Telles",
      "Cecília Meireles",
      "Carolina Maria de Jesus"
    ],
    "answer": 0
  },
  {
    "id": "v2-culture-3",
    "category": "Cultura",
    "difficulty": "Difícil",
    "text": "O poema épico “Os Lusíadas” é dividido em quantos cantos?",
    "options": [
      "10",
      "8",
      "12",
      "24"
    ],
    "answer": 0
  },
  {
    "id": "v2-culture-4",
    "category": "Cultura",
    "difficulty": "Difícil",
    "text": "Qual compositor criou o ciclo de concertos conhecido como “As Quatro Estações”?",
    "options": [
      "Antonio Vivaldi",
      "Johann Sebastian Bach",
      "Ludwig van Beethoven",
      "Frédéric Chopin"
    ],
    "answer": 0
  },
  {
    "id": "v2-culture-5",
    "category": "Cultura",
    "difficulty": "Difícil",
    "text": "Quem pintou “Guernica”?",
    "options": [
      "Pablo Picasso",
      "Salvador Dalí",
      "Joan Miró",
      "Diego Rivera"
    ],
    "answer": 0
  },
  {
    "id": "v2-culture-6",
    "category": "Cultura",
    "difficulty": "Difícil",
    "text": "Qual escola literária brasileira tem como marco inicial “Memórias Póstumas de Brás Cubas”?",
    "options": [
      "Realismo",
      "Arcadismo",
      "Romantismo",
      "Parnasianismo"
    ],
    "answer": 0
  },
  {
    "id": "v2-culture-7",
    "category": "Cultura",
    "difficulty": "Difícil",
    "text": "Na expressão “li Machado de Assis”, o uso do autor pela obra é exemplo de qual figura?",
    "options": [
      "Metonímia",
      "Antítese",
      "Hipérbole",
      "Eufemismo"
    ],
    "answer": 0
  },
  {
    "id": "v2-culture-8",
    "category": "Cultura",
    "difficulty": "Difícil",
    "text": "Como se chama um verso de dez sílabas poéticas?",
    "options": [
      "Decassílabo",
      "Alexandrino",
      "Heptassílabo",
      "Pentassílabo"
    ],
    "answer": 0
  },
  {
    "id": "v2-tech-1",
    "category": "Tecnologia",
    "difficulty": "Difícil",
    "text": "Qual é a complexidade da busca binária em um vetor ordenado, no pior caso?",
    "options": [
      "O(log n)",
      "O(n)",
      "O(n²)",
      "O(1)"
    ],
    "answer": 0
  },
  {
    "id": "v2-tech-2",
    "category": "Tecnologia",
    "difficulty": "Difícil",
    "text": "Qual propriedade ACID garante que uma transação seja aplicada por inteiro ou não seja aplicada?",
    "options": [
      "Atomicidade",
      "Consistência",
      "Isolamento",
      "Durabilidade"
    ],
    "answer": 0
  },
  {
    "id": "v2-tech-3",
    "category": "Tecnologia",
    "difficulty": "Difícil",
    "text": "Qual algoritmo tem complexidade O(n log n) no pior caso em sua implementação clássica?",
    "options": [
      "Merge sort",
      "Bubble sort",
      "Selection sort",
      "Insertion sort"
    ],
    "answer": 0
  },
  {
    "id": "v2-tech-4",
    "category": "Tecnologia",
    "difficulty": "Difícil",
    "text": "Quantos endereços IPv4 existem em um bloco /27?",
    "options": [
      "32",
      "16",
      "64",
      "128"
    ],
    "answer": 0
  },
  {
    "id": "v2-tech-5",
    "category": "Tecnologia",
    "difficulty": "Difícil",
    "text": "Qual operador lógico retorna verdadeiro apenas quando as duas entradas booleanas são diferentes?",
    "options": [
      "XOR",
      "AND",
      "OR",
      "NOR"
    ],
    "answer": 0
  },
  {
    "id": "v2-tech-6",
    "category": "Tecnologia",
    "difficulty": "Difícil",
    "text": "Em complemento de dois com 8 bits, qual é o menor inteiro representável?",
    "options": [
      "−128",
      "−127",
      "−255",
      "−256"
    ],
    "answer": 0
  },
  {
    "id": "v2-tech-7",
    "category": "Tecnologia",
    "difficulty": "Difícil",
    "text": "Uma árvore binária com 31 nós tem quantas arestas?",
    "options": [
      "30",
      "31",
      "32",
      "62"
    ],
    "answer": 0
  },
  {
    "id": "v2-tech-8",
    "category": "Tecnologia",
    "difficulty": "Difícil",
    "text": "Qual estrutura de dados segue a política LIFO?",
    "options": [
      "Pilha",
      "Fila",
      "Fila de prioridade",
      "Lista circular, necessariamente"
    ],
    "answer": 0
  },
  {
    "id": "v2-astro-1",
    "category": "Astronomia",
    "difficulty": "Difícil",
    "text": "Qual planeta tem período de rotação sideral maior que o próprio período orbital?",
    "options": [
      "Vênus",
      "Marte",
      "Júpiter",
      "Netuno"
    ],
    "answer": 0
  },
  {
    "id": "v2-astro-2",
    "category": "Astronomia",
    "difficulty": "Difícil",
    "text": "Qual é o nome da maior lua de Netuno?",
    "options": [
      "Tritão",
      "Titã",
      "Europa",
      "Calisto"
    ],
    "answer": 0
  },
  {
    "id": "v2-astro-3",
    "category": "Astronomia",
    "difficulty": "Difícil",
    "text": "Qual elemento é produzido principalmente pela fusão de hidrogênio no núcleo do Sol atualmente?",
    "options": [
      "Hélio",
      "Carbono",
      "Ferro",
      "Oxigênio"
    ],
    "answer": 0
  },
  {
    "id": "v2-astro-4",
    "category": "Astronomia",
    "difficulty": "Difícil",
    "text": "Qual objeto estelar é sustentado principalmente pela pressão de degenerescência dos elétrons?",
    "options": [
      "Anã branca",
      "Estrela de nêutrons",
      "Buraco negro",
      "Gigante vermelha"
    ],
    "answer": 0
  },
  {
    "id": "v2-astro-5",
    "category": "Astronomia",
    "difficulty": "Difícil",
    "text": "Qual unidade mede distância, e não tempo?",
    "options": [
      "Ano-luz",
      "Segundo sideral",
      "Dia solar",
      "Ano tropical"
    ],
    "answer": 0
  },
  {
    "id": "v2-astro-6",
    "category": "Astronomia",
    "difficulty": "Difícil",
    "text": "Entre Marte e Júpiter fica principalmente qual região do Sistema Solar?",
    "options": [
      "Cinturão de asteroides",
      "Cinturão de Kuiper",
      "Nuvem de Oort",
      "Heliopausa"
    ],
    "answer": 0
  },
  {
    "id": "v2-astro-7",
    "category": "Astronomia",
    "difficulty": "Difícil",
    "text": "Qual fase da Lua é necessária para ocorrer um eclipse solar?",
    "options": [
      "Lua nova",
      "Lua cheia",
      "Quarto crescente",
      "Quarto minguante"
    ],
    "answer": 0
  },
  {
    "id": "v2-astro-8",
    "category": "Astronomia",
    "difficulty": "Difícil",
    "text": "Qual missão levou humanos à superfície da Lua pela primeira vez?",
    "options": [
      "Apollo 11",
      "Apollo 8",
      "Gemini 4",
      "Vostok 1"
    ],
    "answer": 0
  },
  {
    "id": "v3-calc-1",
    "category": "Introdução ao cálculo",
    "difficulty": "Médio",
    "text": "Qual é lim(x → 2) de (3x + 1)?",
    "options": [
      "7",
      "5",
      "6",
      "O limite não existe"
    ],
    "answer": 0
  },
  {
    "id": "v3-calc-2",
    "category": "Introdução ao cálculo",
    "difficulty": "Médio",
    "text": "Qual é lim(x → 1) de (x² − 1)/(x − 1)?",
    "options": [
      "2",
      "0",
      "1",
      "O limite não existe"
    ],
    "answer": 0
  },
  {
    "id": "v3-calc-3",
    "category": "Introdução ao cálculo",
    "difficulty": "Médio",
    "text": "Qual é lim(x → 0) de sen(x)/x, com x em radianos?",
    "options": [
      "1",
      "0",
      "−1",
      "O limite não existe"
    ],
    "answer": 0
  },
  {
    "id": "v3-calc-4",
    "category": "Introdução ao cálculo",
    "difficulty": "Médio",
    "text": "Qual é lim(x → +∞) de 1/x?",
    "options": [
      "0",
      "1",
      "+∞",
      "−∞"
    ],
    "answer": 0
  },
  {
    "id": "v3-calc-5",
    "category": "Introdução ao cálculo",
    "difficulty": "Difícil",
    "text": "Qual é lim(x → 0) de (√(1 + x) − 1)/x?",
    "options": [
      "1/2",
      "0",
      "1",
      "2"
    ],
    "answer": 0
  },
  {
    "id": "v3-calc-6",
    "category": "Introdução ao cálculo",
    "difficulty": "Médio",
    "text": "Se os limites laterais de f em a são finitos e diferentes, o que ocorre com lim(x → a) f(x)?",
    "options": [
      "Não existe",
      "É a média dos limites laterais",
      "É sempre zero",
      "É igual a f(a)"
    ],
    "answer": 0
  },
  {
    "id": "v3-calc-7",
    "category": "Introdução ao cálculo",
    "difficulty": "Difícil",
    "text": "Qual é lim(x → +∞) de (2x² + 3)/(5x² − 1)?",
    "options": [
      "2/5",
      "5/2",
      "0",
      "+∞"
    ],
    "answer": 0
  },
  {
    "id": "v3-calc-8",
    "category": "Introdução ao cálculo",
    "difficulty": "Médio",
    "text": "Qual é lim(x → 0⁺) de 1/x?",
    "options": [
      "+∞",
      "−∞",
      "0",
      "1"
    ],
    "answer": 0
  },
  {
    "id": "v3-calc-9",
    "category": "Introdução ao cálculo",
    "difficulty": "Médio",
    "text": "Qual condição garante que f seja contínua em a?",
    "options": [
      "f(a) existe e é igual ao limite de f(x) quando x → a",
      "Basta que f(a) exista",
      "Basta que o limite exista",
      "Os limites laterais devem ser diferentes"
    ],
    "answer": 0
  },
  {
    "id": "v3-calc-10",
    "category": "Introdução ao cálculo",
    "difficulty": "Médio",
    "text": "Para x ≠ 2, f(x) = (x² − 4)/(x − 2). Qual valor definir para f(2) torna a função contínua em 2?",
    "options": [
      "4",
      "0",
      "2",
      "Não existe tal valor"
    ],
    "answer": 0
  },
  {
    "id": "v3-calc-11",
    "category": "Introdução ao cálculo",
    "difficulty": "Médio",
    "text": "Qual é a derivada de f(x) = 5x²?",
    "options": [
      "10x",
      "5x",
      "10x²",
      "5x³/3"
    ],
    "answer": 0
  },
  {
    "id": "v3-calc-12",
    "category": "Introdução ao cálculo",
    "difficulty": "Médio",
    "text": "Se f(x) = x², qual é a inclinação da reta tangente ao gráfico em x = 3?",
    "options": [
      "6",
      "3",
      "9",
      "12"
    ],
    "answer": 0
  },
  {
    "id": "v3-calc-13",
    "category": "Introdução ao cálculo",
    "difficulty": "Médio",
    "text": "Qual é a derivada de uma função constante f(x) = 9?",
    "options": [
      "0",
      "9",
      "1",
      "9x"
    ],
    "answer": 0
  },
  {
    "id": "v3-calc-14",
    "category": "Introdução ao cálculo",
    "difficulty": "Difícil",
    "text": "Qual é a derivada de f(x) = (2x + 1)³?",
    "options": [
      "6(2x + 1)²",
      "3(2x + 1)²",
      "2(2x + 1)²",
      "(2x + 1)⁴/4"
    ],
    "answer": 0
  },
  {
    "id": "v3-calc-15",
    "category": "Introdução ao cálculo",
    "difficulty": "Médio",
    "text": "Qual é a integral indefinida de 2x em relação a x?",
    "options": [
      "x² + C",
      "2x² + C",
      "2 + C",
      "x + C"
    ],
    "answer": 0
  },
  {
    "id": "v3-calc-16",
    "category": "Introdução ao cálculo",
    "difficulty": "Médio",
    "text": "Quanto vale a integral definida de x, de 0 até 2?",
    "options": [
      "2",
      "1",
      "4",
      "0"
    ],
    "answer": 0
  },
  {
    "id": "v3-prog-1",
    "category": "Introdução à programação",
    "difficulty": "Médio",
    "text": "Em JavaScript: let x = 3; x = x + 2; Qual é o valor final de x?",
    "options": [
      "5",
      "3",
      "2",
      "6"
    ],
    "answer": 0
  },
  {
    "id": "v3-prog-2",
    "category": "Introdução à programação",
    "difficulty": "Médio",
    "text": "Em JavaScript, quanto vale 17 % 5?",
    "options": [
      "2",
      "3",
      "5",
      "0"
    ],
    "answer": 0
  },
  {
    "id": "v3-prog-3",
    "category": "Introdução à programação",
    "difficulty": "Médio",
    "text": "Em JavaScript, qual é o resultado de 5 === '5'?",
    "options": [
      "false",
      "true",
      "5",
      "Erro de sintaxe"
    ],
    "answer": 0
  },
  {
    "id": "v3-prog-4",
    "category": "Introdução à programação",
    "difficulty": "Médio",
    "text": "Em JavaScript, quanto vale 2 + 3 * 4?",
    "options": [
      "14",
      "20",
      "24",
      "18"
    ],
    "answer": 0
  },
  {
    "id": "v3-prog-5",
    "category": "Introdução à programação",
    "difficulty": "Médio",
    "text": "Em JavaScript, o array const a = [10, 20, 30]; tem qual valor em a[1]?",
    "options": [
      "20",
      "10",
      "30",
      "undefined"
    ],
    "answer": 0
  },
  {
    "id": "v3-prog-6",
    "category": "Introdução à programação",
    "difficulty": "Médio",
    "text": "Em JavaScript: let s = 0; for (let i = 1; i <= 3; i++) { s += i; } Quanto vale s ao final?",
    "options": [
      "6",
      "3",
      "4",
      "7"
    ],
    "answer": 0
  },
  {
    "id": "v3-prog-7",
    "category": "Introdução à programação",
    "difficulty": "Médio",
    "text": "Em JavaScript, quantas vezes executa o corpo de for (let i = 0; i < 5; i++)?",
    "options": [
      "5",
      "4",
      "6",
      "0"
    ],
    "answer": 0
  },
  {
    "id": "v3-prog-8",
    "category": "Introdução à programação",
    "difficulty": "Médio",
    "text": "Em JavaScript: function dobro(n) { return n * 2; } Quanto vale dobro(4)?",
    "options": [
      "8",
      "4",
      "2",
      "16"
    ],
    "answer": 0
  },
  {
    "id": "v3-prog-9",
    "category": "Introdução à programação",
    "difficulty": "Médio",
    "text": "Em JavaScript: let x = 4; if (x > 5) { x = 10; } else { x = 2; } Qual é o valor final de x?",
    "options": [
      "2",
      "4",
      "5",
      "10"
    ],
    "answer": 0
  },
  {
    "id": "v3-prog-10",
    "category": "Introdução à programação",
    "difficulty": "Médio",
    "text": "Em JavaScript: let n = 1; while (n < 8) { n *= 2; } Qual é o valor final de n?",
    "options": [
      "8",
      "4",
      "16",
      "7"
    ],
    "answer": 0
  },
  {
    "id": "v3-prog-11",
    "category": "Introdução à programação",
    "difficulty": "Médio",
    "text": "Em JavaScript, qual expressão verifica se n é um número inteiro par, supondo n inteiro?",
    "options": [
      "n % 2 === 0",
      "n / 2 === 0",
      "n % 2 === 1",
      "n * 2 === 0"
    ],
    "answer": 0
  },
  {
    "id": "v3-prog-12",
    "category": "Introdução à programação",
    "difficulty": "Médio",
    "text": "Em uma função recursiva, qual é a principal finalidade do caso base?",
    "options": [
      "Encerrar a recursão em uma condição definida",
      "Garantir que a função chame a si mesma para sempre",
      "Declarar todas as variáveis como globais",
      "Eliminar os parâmetros da função"
    ],
    "answer": 0
  },
  {
    "id": "v3-prog-13",
    "category": "Introdução à programação",
    "difficulty": "Médio",
    "text": "Em JavaScript, qual é o valor de true && false?",
    "options": [
      "false",
      "true",
      "undefined",
      "Erro de sintaxe"
    ],
    "answer": 0
  },
  {
    "id": "v3-prog-14",
    "category": "Introdução à programação",
    "difficulty": "Médio",
    "text": "Em JavaScript: let a = 2; let b = a; b = 7; Quanto vale a ao final?",
    "options": [
      "2",
      "7",
      "9",
      "undefined"
    ],
    "answer": 0
  },
  {
    "id": "v3-prog-15",
    "category": "Introdução à programação",
    "difficulty": "Difícil",
    "text": "Em JavaScript: const a = [1, 2]; const b = a; b.push(3); Quanto vale a.length?",
    "options": [
      "3",
      "2",
      "1",
      "Erro: const impede alterar o array"
    ],
    "answer": 0
  },
  {
    "id": "v3-prog-16",
    "category": "Introdução à programação",
    "difficulty": "Médio",
    "text": "Em JavaScript, o que faz break dentro de um laço?",
    "options": [
      "Encerra o laço mais próximo",
      "Pula apenas a iteração atual",
      "Reinicia o laço",
      "Encerra sempre o programa inteiro"
    ],
    "answer": 0
  },
  {
    "id": "v4-arch-1",
    "category": "Arquitetura e Organização de Computadores",
    "difficulty": "Médio",
    "text": "Qual é a função geral do contador de programa (PC) em uma CPU?",
    "options": [
      "Guardar o endereço associado à sequência de execução de instruções",
      "Guardar todos os dados da memória RAM",
      "Converter corrente alternada em contínua",
      "Armazenar permanentemente o sistema operacional"
    ],
    "answer": 0
  },
  {
    "id": "v4-arch-2",
    "category": "Arquitetura e Organização de Computadores",
    "difficulty": "Médio",
    "text": "Qual componente da CPU executa operações aritméticas e lógicas?",
    "options": [
      "ULA (Unidade Lógica e Aritmética)",
      "MMU",
      "Controlador de disco",
      "Fonte de alimentação"
    ],
    "answer": 0
  },
  {
    "id": "v4-arch-3",
    "category": "Arquitetura e Organização de Computadores",
    "difficulty": "Médio",
    "text": "Na organização clássica de von Neumann, instruções e dados compartilham o quê?",
    "options": [
      "A mesma memória principal",
      "Obrigatoriamente o mesmo registrador",
      "O mesmo valor numérico",
      "Sempre a mesma linha de cache"
    ],
    "answer": 0
  },
  {
    "id": "v4-arch-4",
    "category": "Arquitetura e Organização de Computadores",
    "difficulty": "Médio",
    "text": "Acessar novamente em breve um dado usado recentemente é exemplo de qual princípio?",
    "options": [
      "Localidade temporal",
      "Localidade espacial",
      "Endereçamento imediato",
      "Paralelismo de instruções"
    ],
    "answer": 0
  },
  {
    "id": "v4-arch-5",
    "category": "Arquitetura e Organização de Computadores",
    "difficulty": "Médio",
    "text": "Acessar posições de memória próximas umas das outras é exemplo de qual princípio?",
    "options": [
      "Localidade espacial",
      "Localidade temporal",
      "Execução especulativa",
      "Memória somente de leitura"
    ],
    "answer": 0
  },
  {
    "id": "v4-arch-6",
    "category": "Arquitetura e Organização de Computadores",
    "difficulty": "Médio",
    "text": "O principal benefício do pipeline, em condições ideais, é qual?",
    "options": [
      "Aumentar a quantidade de instruções concluídas por unidade de tempo",
      "Eliminar todas as dependências entre instruções",
      "Garantir que cada instrução individual leve menos tempo",
      "Dispensar a busca de instruções na memória"
    ],
    "answer": 0
  },
  {
    "id": "v4-arch-7",
    "category": "Arquitetura e Organização de Computadores",
    "difficulty": "Difícil",
    "text": "Em um pipeline, uma instrução tenta ler um operando antes que uma instrução anterior termine de escrevê-lo. Qual é o risco?",
    "options": [
      "RAW: leitura após escrita",
      "WAR: escrita após leitura",
      "WAW: escrita após escrita",
      "Conflito de endereços IP"
    ],
    "answer": 0
  },
  {
    "id": "v4-arch-8",
    "category": "Arquitetura e Organização de Computadores",
    "difficulty": "Médio",
    "text": "Qual técnica permite transferir blocos entre um dispositivo de E/S e a memória sem a CPU copiar cada palavra?",
    "options": [
      "DMA (Acesso Direto à Memória)",
      "Polling obrigatório de cada byte",
      "Recursão",
      "Tradução de endereços DNS"
    ],
    "answer": 0
  },
  {
    "id": "v4-arch-9",
    "category": "Arquitetura e Organização de Computadores",
    "difficulty": "Médio",
    "text": "Qual componente traduz endereços virtuais em endereços físicos na organização usual de memória virtual?",
    "options": [
      "MMU (Unidade de Gerenciamento de Memória)",
      "ULA",
      "Contador de programa",
      "Controlador de teclado"
    ],
    "answer": 0
  },
  {
    "id": "v4-arch-10",
    "category": "Arquitetura e Organização de Computadores",
    "difficulty": "Médio",
    "text": "Em uma hierarquia típica, qual destas estruturas fica dentro da CPU e oferece acesso mais rápido?",
    "options": [
      "Registradores",
      "Memória RAM principal",
      "SSD",
      "Disco rígido magnético"
    ],
    "answer": 0
  },
  {
    "id": "v4-arch-11",
    "category": "Arquitetura e Organização de Computadores",
    "difficulty": "Médio",
    "text": "Uma memória endereçada por byte usa endereços de 16 bits. Qual é o tamanho máximo do espaço endereçável?",
    "options": [
      "64 KiB",
      "16 KiB",
      "32 KiB",
      "64 MiB"
    ],
    "answer": 0
  },
  {
    "id": "v4-arch-12",
    "category": "Arquitetura e Organização de Computadores",
    "difficulty": "Difícil",
    "text": "Uma cache tem 256 linhas de 64 bytes. Desconsiderando tags e controle, qual é sua capacidade de dados?",
    "options": [
      "16 KiB",
      "4 KiB",
      "64 KiB",
      "256 KiB"
    ],
    "answer": 0
  },
  {
    "id": "v4-arch-13",
    "category": "Arquitetura e Organização de Computadores",
    "difficulty": "Médio",
    "text": "O valor de 32 bits 0x12345678 é armazenado em little-endian. Qual byte fica no menor endereço?",
    "options": [
      "0x78",
      "0x12",
      "0x34",
      "0x56"
    ],
    "answer": 0
  },
  {
    "id": "v4-arch-14",
    "category": "Arquitetura e Organização de Computadores",
    "difficulty": "Difícil",
    "text": "Uma CPU de 1 GHz executa 1 milhão de instruções com CPI médio igual a 2. Sem outros custos, qual é o tempo de execução?",
    "options": [
      "2 ms",
      "1 ms",
      "0,5 ms",
      "2 s"
    ],
    "answer": 0
  },
  {
    "id": "v4-arch-15",
    "category": "Arquitetura e Organização de Computadores",
    "difficulty": "Médio",
    "text": "Qual é o intervalo de inteiros representáveis em complemento de dois com 8 bits?",
    "options": [
      "−128 a 127",
      "−127 a 127",
      "0 a 255",
      "−128 a 128"
    ],
    "answer": 0
  },
  {
    "id": "v4-arch-16",
    "category": "Arquitetura e Organização de Computadores",
    "difficulty": "Difícil",
    "text": "Uma CPU opera a 2 GHz. Qual é a duração de um ciclo de clock?",
    "options": [
      "0,5 ns",
      "2 ns",
      "0,5 ms",
      "2 μs"
    ],
    "answer": 0
  },
  {
    "id": "v5-geo-01",
    "category": "Geografia",
    "difficulty": "Médio",
    "text": "Qual é a capital da Austrália?",
    "options": [
      "Canberra",
      "Sydney",
      "Melbourne",
      "Perth"
    ],
    "answer": 0
  },
  {
    "id": "v5-geo-02",
    "category": "Geografia",
    "difficulty": "Médio",
    "text": "Qual rio atravessa a cidade de Paris?",
    "options": [
      "Sena",
      "Tâmisa",
      "Danúbio",
      "Reno"
    ],
    "answer": 0
  },
  {
    "id": "v5-geo-03",
    "category": "Geografia",
    "difficulty": "Médio",
    "text": "Qual cordilheira acompanha grande parte da costa oeste da América do Sul?",
    "options": [
      "Andes",
      "Alpes",
      "Himalaia",
      "Atlas"
    ],
    "answer": 0
  },
  {
    "id": "v5-geo-04",
    "category": "Geografia",
    "difficulty": "Fácil",
    "text": "Qual linha imaginária divide a Terra em hemisférios Norte e Sul?",
    "options": [
      "Linha do Equador",
      "Meridiano de Greenwich",
      "Trópico de Capricórnio",
      "Círculo Polar Ártico"
    ],
    "answer": 0
  },
  {
    "id": "v5-geo-05",
    "category": "Geografia",
    "difficulty": "Médio",
    "text": "Qual meridiano é a referência convencional de longitude zero?",
    "options": [
      "Greenwich",
      "Equador",
      "Trópico de Câncer",
      "Círculo Polar Antártico"
    ],
    "answer": 0
  },
  {
    "id": "v5-geo-06",
    "category": "Geografia",
    "difficulty": "Médio",
    "text": "Qual país tem Lisboa como capital?",
    "options": [
      "Portugal",
      "Espanha",
      "Itália",
      "Grécia"
    ],
    "answer": 0
  },
  {
    "id": "v5-geo-07",
    "category": "Geografia",
    "difficulty": "Médio",
    "text": "Em qual país fica o sítio arqueológico de Machu Picchu?",
    "options": [
      "Peru",
      "Bolívia",
      "Equador",
      "Colômbia"
    ],
    "answer": 0
  },
  {
    "id": "v5-geo-08",
    "category": "Geografia",
    "difficulty": "Médio",
    "text": "Qual país é atravessado pelo canal que liga os oceanos Atlântico e Pacífico na América Central?",
    "options": [
      "Panamá",
      "Costa Rica",
      "Nicarágua",
      "Honduras"
    ],
    "answer": 0
  },
  {
    "id": "v5-geo-09",
    "category": "Geografia",
    "difficulty": "Difícil",
    "text": "Qual destes países faz fronteira terrestre com a Alemanha e a Espanha?",
    "options": [
      "França",
      "Bélgica",
      "Suíça",
      "Portugal"
    ],
    "answer": 0
  },
  {
    "id": "v5-geo-10",
    "category": "Geografia",
    "difficulty": "Médio",
    "text": "Qual bioma brasileiro está associado ao clima semiárido e a plantas adaptadas à escassez de água?",
    "options": [
      "Caatinga",
      "Pampa",
      "Pantanal",
      "Mata de araucárias"
    ],
    "answer": 0
  },
  {
    "id": "v5-geo-11",
    "category": "Geografia",
    "difficulty": "Médio",
    "text": "Qual estado brasileiro tem Manaus como capital?",
    "options": [
      "Amazonas",
      "Pará",
      "Acre",
      "Roraima"
    ],
    "answer": 0
  },
  {
    "id": "v5-geo-12",
    "category": "Geografia",
    "difficulty": "Fácil",
    "text": "Em qual continente ficam os países Quênia e Tanzânia?",
    "options": [
      "África",
      "Ásia",
      "Europa",
      "Oceania"
    ],
    "answer": 0
  },
  {
    "id": "v5-geo-13",
    "category": "Geografia",
    "difficulty": "Médio",
    "text": "Qual oceano banha a costa leste do Brasil?",
    "options": [
      "Atlântico",
      "Pacífico",
      "Índico",
      "Ártico"
    ],
    "answer": 0
  },
  {
    "id": "v5-geo-14",
    "category": "Geografia",
    "difficulty": "Difícil",
    "text": "Qual mar fica entre a península Arábica e o nordeste da África?",
    "options": [
      "Mar Vermelho",
      "Mar Cáspio",
      "Mar Báltico",
      "Mar Negro"
    ],
    "answer": 0
  },
  {
    "id": "v5-geo-15",
    "category": "Geografia",
    "difficulty": "Médio",
    "text": "Qual país tem forma de arquipélago e inclui as ilhas Honshu e Hokkaido?",
    "options": [
      "Japão",
      "Filipinas",
      "Nova Zelândia",
      "Indonésia"
    ],
    "answer": 0
  },
  {
    "id": "v5-geo-16",
    "category": "Geografia",
    "difficulty": "Médio",
    "text": "Como se chama o movimento de placas tectônicas que se afastam umas das outras?",
    "options": [
      "Divergente",
      "Convergente",
      "Transformante",
      "Estacionário"
    ],
    "answer": 0
  },
  {
    "id": "v5-geo-17",
    "category": "Geografia",
    "difficulty": "Médio",
    "text": "Qual país possui a região da Patagônia junto com a Argentina?",
    "options": [
      "Chile",
      "Peru",
      "Paraguai",
      "Equador"
    ],
    "answer": 0
  },
  {
    "id": "v5-geo-18",
    "category": "Geografia",
    "difficulty": "Médio",
    "text": "Qual é a capital do Canadá?",
    "options": [
      "Ottawa",
      "Toronto",
      "Vancouver",
      "Montreal"
    ],
    "answer": 0
  },
  {
    "id": "v5-geo-19",
    "category": "Geografia",
    "difficulty": "Fácil",
    "text": "Qual continente abriga o Polo Sul geográfico?",
    "options": [
      "Antártida",
      "Europa",
      "Oceania",
      "América do Sul"
    ],
    "answer": 0
  },
  {
    "id": "v5-geo-20",
    "category": "Geografia",
    "difficulty": "Médio",
    "text": "Em um mapa com escala 1:100.000, 1 cm representa qual distância real?",
    "options": [
      "1 km",
      "100 m",
      "10 km",
      "100 km"
    ],
    "answer": 0
  },
  {
    "id": "v5-lol-01",
    "category": "League of Legends",
    "difficulty": "Fácil",
    "text": "No Summoner's Rift padrão, qual estrutura inimiga precisa ser destruída para vencer?",
    "options": [
      "Nexus",
      "Loja",
      "Rio",
      "Acampamento de lobos"
    ],
    "answer": 0
  },
  {
    "id": "v5-lol-02",
    "category": "League of Legends",
    "difficulty": "Fácil",
    "text": "No Summoner's Rift padrão, quantos jogadores formam cada equipe no início?",
    "options": [
      "5",
      "3",
      "4",
      "6"
    ],
    "answer": 0
  },
  {
    "id": "v5-lol-03",
    "category": "League of Legends",
    "difficulty": "Médio",
    "text": "Quantas rotas principais existem no Summoner's Rift?",
    "options": [
      "3",
      "1",
      "2",
      "4"
    ],
    "answer": 0
  },
  {
    "id": "v5-lol-04",
    "category": "League of Legends",
    "difficulty": "Médio",
    "text": "Destruir um inibidor inimigo permite que sua equipe gere qual tipo de tropa naquela rota?",
    "options": [
      "Superminions",
      "Sentinelas de controle",
      "Dragões",
      "Barões"
    ],
    "answer": 0
  },
  {
    "id": "v5-lol-05",
    "category": "League of Legends",
    "difficulty": "Médio",
    "text": "Qual campeã é conhecida como a Raposa de Nove Caudas?",
    "options": [
      "Ahri",
      "Ashe",
      "Lux",
      "Sona"
    ],
    "answer": 0
  },
  {
    "id": "v5-lol-06",
    "category": "League of Legends",
    "difficulty": "Médio",
    "text": "Qual campeã é ligada a Freljord e usa um arco de gelo?",
    "options": [
      "Ashe",
      "Caitlyn",
      "Miss Fortune",
      "Samira"
    ],
    "answer": 0
  },
  {
    "id": "v5-lol-07",
    "category": "League of Legends",
    "difficulty": "Médio",
    "text": "De qual região vem Lux, a Dama da Luz?",
    "options": [
      "Demacia",
      "Noxus",
      "Zaun",
      "Águas de Sentina"
    ],
    "answer": 0
  },
  {
    "id": "v5-lol-08",
    "category": "League of Legends",
    "difficulty": "Médio",
    "text": "Qual campeão é conhecido como o Guardião das Correntes?",
    "options": [
      "Thresh",
      "Braum",
      "Taric",
      "Alistar"
    ],
    "answer": 0
  },
  {
    "id": "v5-lol-09",
    "category": "League of Legends",
    "difficulty": "Médio",
    "text": "Qual campeão ioniano luta com espada e usa o vento como arma?",
    "options": [
      "Yasuo",
      "Garen",
      "Darius",
      "Olaf"
    ],
    "answer": 0
  },
  {
    "id": "v5-lol-10",
    "category": "League of Legends",
    "difficulty": "Médio",
    "text": "Qual campeão usa o Puxão Biônico para trazer um inimigo até si?",
    "options": [
      "Blitzcrank",
      "Malphite",
      "Amumu",
      "Rammus"
    ],
    "answer": 0
  },
  {
    "id": "v5-lol-11",
    "category": "League of Legends",
    "difficulty": "Fácil",
    "text": "Qual destes campeões é um yordle ligado aos escoteiros de Bandópolis?",
    "options": [
      "Teemo",
      "Draven",
      "Lucian",
      "Sett"
    ],
    "answer": 0
  },
  {
    "id": "v5-lol-12",
    "category": "League of Legends",
    "difficulty": "Médio",
    "text": "Qual campeã é conhecida como a Filha das Estrelas e por curar aliados?",
    "options": [
      "Soraka",
      "Akali",
      "Katarina",
      "Riven"
    ],
    "answer": 0
  },
  {
    "id": "v5-lol-13",
    "category": "League of Legends",
    "difficulty": "Difícil",
    "text": "Qual habilidade de Ahri aplica o efeito de Encanto no inimigo atingido?",
    "options": [
      "Encanto",
      "Fogo de Raposa",
      "Furto de Essência",
      "Ímpeto Espiritual"
    ],
    "answer": 0
  },
  {
    "id": "v5-lol-14",
    "category": "League of Legends",
    "difficulty": "Difícil",
    "text": "Qual habilidade de Lux lança uma proteção que pode conceder escudo aos aliados?",
    "options": [
      "Barreira Prismática",
      "Ligação da Luz",
      "Singularidade Lucente",
      "Centelha Final"
    ],
    "answer": 0
  },
  {
    "id": "v5-lol-15",
    "category": "League of Legends",
    "difficulty": "Médio",
    "text": "Qual campeão oferece uma lanterna que aliados podem usar para se aproximar dele?",
    "options": [
      "Thresh",
      "Zed",
      "Tryndamere",
      "Nasus"
    ],
    "answer": 0
  },
  {
    "id": "v5-val-01",
    "category": "Valorant",
    "difficulty": "Fácil",
    "text": "No modo padrão de Spike do VALORANT, qual equipe tenta plantar a Spike?",
    "options": [
      "Atacante",
      "Defensora",
      "Ambas ao mesmo tempo",
      "Apenas espectadores"
    ],
    "answer": 0
  },
  {
    "id": "v5-val-02",
    "category": "Valorant",
    "difficulty": "Fácil",
    "text": "Quantos jogadores compõem cada equipe em uma partida padrão 5v5 de VALORANT?",
    "options": [
      "5",
      "4",
      "6",
      "7"
    ],
    "answer": 0
  },
  {
    "id": "v5-val-03",
    "category": "Valorant",
    "difficulty": "Médio",
    "text": "Qual é a função de Sage no VALORANT?",
    "options": [
      "Sentinela",
      "Duelista",
      "Iniciador",
      "Controlador"
    ],
    "answer": 0
  },
  {
    "id": "v5-val-04",
    "category": "Valorant",
    "difficulty": "Médio",
    "text": "Qual destas agentes pode reviver um aliado com sua habilidade suprema?",
    "options": [
      "Sage",
      "Raze",
      "Jett",
      "Reyna"
    ],
    "answer": 0
  },
  {
    "id": "v5-val-05",
    "category": "Valorant",
    "difficulty": "Médio",
    "text": "Qual é a função de Sova?",
    "options": [
      "Iniciador",
      "Sentinela",
      "Duelista",
      "Controlador"
    ],
    "answer": 0
  },
  {
    "id": "v5-val-06",
    "category": "Valorant",
    "difficulty": "Difícil",
    "text": "A flecha de reconhecimento de Sova revela inimigos próximos sob qual condição relevante?",
    "options": [
      "Estarem na linha de visão da flecha",
      "Estarem em qualquer ponto do mapa",
      "Estarem sempre atrás de paredes",
      "Terem comprado armadura pesada"
    ],
    "answer": 0
  },
  {
    "id": "v5-val-07",
    "category": "Valorant",
    "difficulty": "Fácil",
    "text": "Qual destas agentes é brasileira?",
    "options": [
      "Raze",
      "Sage",
      "Jett",
      "Viper"
    ],
    "answer": 0
  },
  {
    "id": "v5-val-08",
    "category": "Valorant",
    "difficulty": "Médio",
    "text": "Qual é a função de Raze?",
    "options": [
      "Duelista",
      "Controlador",
      "Sentinela",
      "Iniciador"
    ],
    "answer": 0
  },
  {
    "id": "v5-val-09",
    "category": "Valorant",
    "difficulty": "Médio",
    "text": "Qual é a função de Gekko?",
    "options": [
      "Iniciador",
      "Sentinela",
      "Controlador",
      "Duelista"
    ],
    "answer": 0
  },
  {
    "id": "v5-val-10",
    "category": "Valorant",
    "difficulty": "Difícil",
    "text": "Qual criatura de Gekko pode plantar ou desarmar a Spike?",
    "options": [
      "Wingman",
      "Dizzy",
      "Mosh",
      "Thrash"
    ],
    "answer": 0
  },
  {
    "id": "v5-val-11",
    "category": "Valorant",
    "difficulty": "Médio",
    "text": "Qual é a função de Jett?",
    "options": [
      "Duelista",
      "Sentinela",
      "Controlador",
      "Iniciador"
    ],
    "answer": 0
  },
  {
    "id": "v5-val-12",
    "category": "Valorant",
    "difficulty": "Médio",
    "text": "Brimstone pertence a qual função?",
    "options": [
      "Controlador",
      "Duelista",
      "Iniciador",
      "Sentinela"
    ],
    "answer": 0
  },
  {
    "id": "v5-val-13",
    "category": "Valorant",
    "difficulty": "Médio",
    "text": "Cypher pertence a qual função?",
    "options": [
      "Sentinela",
      "Duelista",
      "Controlador",
      "Iniciador"
    ],
    "answer": 0
  },
  {
    "id": "v5-val-14",
    "category": "Valorant",
    "difficulty": "Médio",
    "text": "Viper pertence a qual função?",
    "options": [
      "Controlador",
      "Sentinela",
      "Duelista",
      "Iniciador"
    ],
    "answer": 0
  },
  {
    "id": "v5-val-15",
    "category": "Valorant",
    "difficulty": "Médio",
    "text": "Qual agente usa Paranoia e pode se teleportar pelo campo de batalha?",
    "options": [
      "Omen",
      "Breach",
      "Chamber",
      "Phoenix"
    ],
    "answer": 0
  },
  {
    "id": "v5-geral-01",
    "category": "Conhecimentos gerais",
    "difficulty": "Fácil",
    "text": "Qual elemento químico é representado pelo símbolo H?",
    "options": [
      "Hidrogênio",
      "Hélio",
      "Háfnio",
      "Mercúrio"
    ],
    "answer": 0
  },
  {
    "id": "v5-geral-02",
    "category": "Conhecimentos gerais",
    "difficulty": "Médio",
    "text": "Qual proteína das hemácias transporta a maior parte do oxigênio no sangue?",
    "options": [
      "Hemoglobina",
      "Insulina",
      "Colágeno",
      "Queratina"
    ],
    "answer": 0
  },
  {
    "id": "v5-geral-03",
    "category": "Conhecimentos gerais",
    "difficulty": "Médio",
    "text": "Cogumelos pertencem a qual reino biológico?",
    "options": [
      "Fungi",
      "Animalia",
      "Plantae",
      "Protista"
    ],
    "answer": 0
  },
  {
    "id": "v5-geral-04",
    "category": "Conhecimentos gerais",
    "difficulty": "Médio",
    "text": "Qual músculo tem papel central na inspiração, separando tórax e abdômen?",
    "options": [
      "Diafragma",
      "Bíceps",
      "Masseter",
      "Trapézio"
    ],
    "answer": 0
  },
  {
    "id": "v5-geral-05",
    "category": "Conhecimentos gerais",
    "difficulty": "Fácil",
    "text": "Qual é o maior órgão do corpo humano em área superficial?",
    "options": [
      "Pele",
      "Coração",
      "Fígado",
      "Pâncreas"
    ],
    "answer": 0
  },
  {
    "id": "v5-geral-06",
    "category": "Conhecimentos gerais",
    "difficulty": "Médio",
    "text": "Qual organela, além do núcleo, possui DNA próprio nas células humanas?",
    "options": [
      "Mitocôndria",
      "Lisossomo",
      "Complexo de Golgi",
      "Retículo endoplasmático"
    ],
    "answer": 0
  },
  {
    "id": "v5-geral-07",
    "category": "Conhecimentos gerais",
    "difficulty": "Médio",
    "text": "Por que o som não se propaga no vácuo ideal?",
    "options": [
      "Porque precisa de um meio material",
      "Porque o vácuo é sempre muito frio",
      "Porque sua velocidade fica infinita",
      "Porque ele se transforma em luz"
    ],
    "answer": 0
  },
  {
    "id": "v5-geral-08",
    "category": "Conhecimentos gerais",
    "difficulty": "Médio",
    "text": "Qual combinação explica principalmente as estações do ano na Terra?",
    "options": [
      "Inclinação do eixo terrestre e translação",
      "Mudança diária da massa da Terra",
      "Alternância da gravidade do Sol",
      "Apenas a distância Terra-Lua"
    ],
    "answer": 0
  },
  {
    "id": "v5-geral-09",
    "category": "Conhecimentos gerais",
    "difficulty": "Médio",
    "text": "Qual unidade do SI mede pressão?",
    "options": [
      "Pascal",
      "Joule",
      "Coulomb",
      "Henry"
    ],
    "answer": 0
  },
  {
    "id": "v5-geral-10",
    "category": "Conhecimentos gerais",
    "difficulty": "Fácil",
    "text": "Em condições usuais de pressão de 1 atm, a água pura congela perto de qual temperatura?",
    "options": [
      "0 °C",
      "10 °C",
      "50 °C",
      "100 °C"
    ],
    "answer": 0
  },
  {
    "id": "v5-geral-11",
    "category": "Conhecimentos gerais",
    "difficulty": "Difícil",
    "text": "O empuxo em um corpo imerso em fluido corresponde a qual quantidade, pelo princípio de Arquimedes?",
    "options": [
      "Peso do fluido deslocado",
      "Massa total do recipiente",
      "Peso do corpo em qualquer situação",
      "Volume do corpo multiplicado pela temperatura"
    ],
    "answer": 0
  },
  {
    "id": "v5-geral-12",
    "category": "Conhecimentos gerais",
    "difficulty": "Fácil",
    "text": "Qual grandeza é medida por um termômetro?",
    "options": [
      "Temperatura",
      "Pressão atmosférica",
      "Velocidade do vento",
      "Umidade relativa"
    ],
    "answer": 0
  },
  {
    "id": "v5-geral-13",
    "category": "Conhecimentos gerais",
    "difficulty": "Médio",
    "text": "Quem escreveu Dom Quixote?",
    "options": [
      "Miguel de Cervantes",
      "William Shakespeare",
      "Dante Alighieri",
      "Fernando Pessoa"
    ],
    "answer": 0
  },
  {
    "id": "v5-geral-14",
    "category": "Conhecimentos gerais",
    "difficulty": "Médio",
    "text": "Quem pintou A Noite Estrelada, de 1889?",
    "options": [
      "Vincent van Gogh",
      "Claude Monet",
      "Leonardo da Vinci",
      "Henri Matisse"
    ],
    "answer": 0
  },
  {
    "id": "v5-geral-15",
    "category": "Conhecimentos gerais",
    "difficulty": "Médio",
    "text": "Qual artista brasileira pintou Abaporu?",
    "options": [
      "Tarsila do Amaral",
      "Anita Malfatti",
      "Lygia Clark",
      "Tomie Ohtake"
    ],
    "answer": 0
  },
  {
    "id": "v5-geral-16",
    "category": "Conhecimentos gerais",
    "difficulty": "Médio",
    "text": "Qual compositor é autor da Nona Sinfonia que inclui a Ode à Alegria?",
    "options": [
      "Ludwig van Beethoven",
      "Wolfgang Amadeus Mozart",
      "Richard Wagner",
      "Franz Schubert"
    ],
    "answer": 0
  },
  {
    "id": "v5-geral-17",
    "category": "Conhecimentos gerais",
    "difficulty": "Médio",
    "text": "Na gramática, a palavra “rapidamente” exerce tipicamente qual classe?",
    "options": [
      "Advérbio",
      "Artigo",
      "Pronome pessoal",
      "Numeral"
    ],
    "answer": 0
  },
  {
    "id": "v5-geral-18",
    "category": "Conhecimentos gerais",
    "difficulty": "Médio",
    "text": "Qual é o antônimo de “efêmero”?",
    "options": [
      "Duradouro",
      "Breve",
      "Passageiro",
      "Transitório"
    ],
    "answer": 0
  },
  {
    "id": "v5-geral-19",
    "category": "Conhecimentos gerais",
    "difficulty": "Médio",
    "text": "Uma palavra proparoxítona tem a sílaba tônica em qual posição?",
    "options": [
      "Antepenúltima",
      "Última",
      "Penúltima",
      "Sempre na primeira, independentemente do tamanho"
    ],
    "answer": 0
  },
  {
    "id": "v5-geral-20",
    "category": "Conhecimentos gerais",
    "difficulty": "Difícil",
    "text": "Como se chama o recurso que imita um som com uma palavra, como “tic-tac”?",
    "options": [
      "Onomatopeia",
      "Metáfora",
      "Pleonasmo",
      "Paradoxo"
    ],
    "answer": 0
  },
  {
    "id": "v5-geral-21",
    "category": "Conhecimentos gerais",
    "difficulty": "Fácil",
    "text": "Quantos anéis compõem o símbolo olímpico tradicional?",
    "options": [
      "5",
      "4",
      "6",
      "7"
    ],
    "answer": 0
  },
  {
    "id": "v5-geral-22",
    "category": "Conhecimentos gerais",
    "difficulty": "Médio",
    "text": "Em uma partida de vôlei de quadra, quantos jogadores de cada equipe ficam em quadra?",
    "options": [
      "6",
      "5",
      "7",
      "11"
    ],
    "answer": 0
  },
  {
    "id": "v5-geral-23",
    "category": "Conhecimentos gerais",
    "difficulty": "Médio",
    "text": "Qual peça do xadrez se move em L e pode saltar sobre outras peças?",
    "options": [
      "Cavalo",
      "Bispo",
      "Torre",
      "Rainha"
    ],
    "answer": 0
  },
  {
    "id": "v5-geral-24",
    "category": "Conhecimentos gerais",
    "difficulty": "Fácil",
    "text": "Quantas casas existem em um tabuleiro de xadrez padrão?",
    "options": [
      "64",
      "32",
      "48",
      "100"
    ],
    "answer": 0
  },
  {
    "id": "v5-geral-25",
    "category": "Conhecimentos gerais",
    "difficulty": "Médio",
    "text": "Em qual país europeu começou o Renascimento, em cidades como Florença?",
    "options": [
      "Itália",
      "França",
      "Alemanha",
      "Inglaterra"
    ],
    "answer": 0
  },
  {
    "id": "v5-geral-26",
    "category": "Conhecimentos gerais",
    "difficulty": "Médio",
    "text": "Em qual ano terminou a Segunda Guerra Mundial?",
    "options": [
      "1945",
      "1918",
      "1939",
      "1950"
    ],
    "answer": 0
  },
  {
    "id": "v5-geral-27",
    "category": "Conhecimentos gerais",
    "difficulty": "Médio",
    "text": "Qual documento inglês de 1215 é lembrado por limitar o poder do rei?",
    "options": [
      "Magna Carta",
      "Declaração de Independência dos EUA",
      "Código de Hamurábi",
      "Tratado de Versalhes"
    ],
    "answer": 0
  },
  {
    "id": "v5-geral-28",
    "category": "Conhecimentos gerais",
    "difficulty": "Difícil",
    "text": "Qual invenção é associada a Gutenberg na Europa do século XV?",
    "options": [
      "Imprensa com tipos móveis metálicos",
      "Motor a vapor industrial",
      "Telégrafo elétrico",
      "Rádio de ondas curtas"
    ],
    "answer": 0
  },
  {
    "id": "v5-geral-29",
    "category": "Conhecimentos gerais",
    "difficulty": "Médio",
    "text": "Qual sigla identifica a Organização das Nações Unidas em português?",
    "options": [
      "ONU",
      "OMS",
      "OIT",
      "OTAN"
    ],
    "answer": 0
  },
  {
    "id": "v5-geral-30",
    "category": "Conhecimentos gerais",
    "difficulty": "Médio",
    "text": "Qual órgão da ONU tem a principal responsabilidade pela manutenção da paz e da segurança internacionais?",
    "options": [
      "Conselho de Segurança",
      "Tribunal de Contas Europeu",
      "Banco Central Europeu",
      "Comitê Olímpico Internacional"
    ],
    "answer": 0
  },
  {
    "id": "v5-geral-31",
    "category": "Conhecimentos gerais",
    "difficulty": "Médio",
    "text": "Em informática, o que significa a sigla CPU em português?",
    "options": [
      "Unidade Central de Processamento",
      "Controle Primário de Usuários",
      "Canal Privado Universal",
      "Central de Programas Únicos"
    ],
    "answer": 0
  },
  {
    "id": "v5-geral-32",
    "category": "Conhecimentos gerais",
    "difficulty": "Fácil",
    "text": "Qual dispositivo é usado principalmente para digitar texto em um computador?",
    "options": [
      "Teclado",
      "Monitor",
      "Caixa de som",
      "Projetor"
    ],
    "answer": 0
  },
  {
    "id": "v5-geral-33",
    "category": "Conhecimentos gerais",
    "difficulty": "Médio",
    "text": "Qual extensão é normalmente associada a um documento no formato PDF?",
    "options": [
      ".pdf",
      ".mp3",
      ".jpg",
      ".exe"
    ],
    "answer": 0
  },
  {
    "id": "v5-geral-34",
    "category": "Conhecimentos gerais",
    "difficulty": "Médio",
    "text": "Qual tipo de software gerencia o hardware e oferece serviços básicos para aplicativos?",
    "options": [
      "Sistema operacional",
      "Editor de imagens",
      "Planilha eletrônica",
      "Leitor de QR Code"
    ],
    "answer": 0
  },
  {
    "id": "v5-geral-35",
    "category": "Conhecimentos gerais",
    "difficulty": "Difícil",
    "text": "Qual gás compõe a maior parte da atmosfera terrestre seca?",
    "options": [
      "Nitrogênio",
      "Oxigênio",
      "Dióxido de carbono",
      "Hélio"
    ],
    "answer": 0
  },
  {
    "id": "v5-geral-36",
    "category": "Conhecimentos gerais",
    "difficulty": "Médio",
    "text": "Em uma cadeia alimentar, qual é o papel típico de um produtor?",
    "options": [
      "Produzir matéria orgânica a partir de fontes inorgânicas",
      "Alimentar-se exclusivamente de carnívoros",
      "Decompor somente plástico",
      "Consumir necessariamente outros produtores"
    ],
    "answer": 0
  },
  {
    "id": "v5-geral-37",
    "category": "Conhecimentos gerais",
    "difficulty": "Médio",
    "text": "Qual vitamina pode ser sintetizada na pele humana com participação da radiação solar UVB?",
    "options": [
      "Vitamina D",
      "Vitamina C",
      "Vitamina B12",
      "Vitamina K, exclusivamente"
    ],
    "answer": 0
  },
  {
    "id": "v5-geral-38",
    "category": "Conhecimentos gerais",
    "difficulty": "Fácil",
    "text": "Qual instrumento é usado para observar objetos muito pequenos, como muitas células?",
    "options": [
      "Microscópio",
      "Telescópio",
      "Periscópio",
      "Sismógrafo"
    ],
    "answer": 0
  },
  {
    "id": "v5-geral-39",
    "category": "Conhecimentos gerais",
    "difficulty": "Médio",
    "text": "Em uma mistura de água e areia, qual técnica separa a areia por uma barreira porosa?",
    "options": [
      "Filtração",
      "Destilação fracionada",
      "Fusão",
      "Sublimação"
    ],
    "answer": 0
  },
  {
    "id": "v5-geral-40",
    "category": "Conhecimentos gerais",
    "difficulty": "Difícil",
    "text": "Qual metal é líquido a aproximadamente 20 °C e 1 atm?",
    "options": [
      "Mercúrio",
      "Ferro",
      "Alumínio",
      "Cobre"
    ],
    "answer": 0
  },
  {
    "id": "v5-extra-01",
    "category": "Matemática",
    "difficulty": "Médio",
    "text": "Quanto é 20% de 150?",
    "options": [
      "30",
      "15",
      "20",
      "45"
    ],
    "answer": 0
  },
  {
    "id": "v5-extra-02",
    "category": "Matemática",
    "difficulty": "Médio",
    "text": "Qual é o mínimo múltiplo comum de 6 e 8?",
    "options": [
      "24",
      "12",
      "36",
      "48"
    ],
    "answer": 0
  },
  {
    "id": "v5-extra-03",
    "category": "Matemática",
    "difficulty": "Médio",
    "text": "Um produto de R$ 80 recebe desconto de 25%. Qual é o preço final?",
    "options": [
      "R$ 60",
      "R$ 55",
      "R$ 65",
      "R$ 75"
    ],
    "answer": 0
  },
  {
    "id": "v5-extra-04",
    "category": "Matemática",
    "difficulty": "Médio",
    "text": "Qual é a média aritmética de 4, 7 e 10?",
    "options": [
      "7",
      "6",
      "8",
      "9"
    ],
    "answer": 0
  },
  {
    "id": "v5-extra-05",
    "category": "Matemática",
    "difficulty": "Médio",
    "text": "Em um dado justo de seis faces, qual é a probabilidade de sair um número maior que 4?",
    "options": [
      "1/3",
      "1/6",
      "1/2",
      "2/3"
    ],
    "answer": 0
  },
  {
    "id": "v5-extra-06",
    "category": "Matemática",
    "difficulty": "Médio",
    "text": "Um retângulo tem lados de 7 cm e 3 cm. Qual é seu perímetro?",
    "options": [
      "20 cm",
      "21 cm",
      "10 cm",
      "14 cm"
    ],
    "answer": 0
  },
  {
    "id": "v5-extra-07",
    "category": "Lógica",
    "difficulty": "Médio",
    "text": "Complete a progressão aritmética: 5, 9, 13, 17, ...",
    "options": [
      "21",
      "19",
      "22",
      "25"
    ],
    "answer": 0
  },
  {
    "id": "v5-extra-08",
    "category": "Matemática",
    "difficulty": "Médio",
    "text": "Se 3x + 5 = 20, quanto vale x?",
    "options": [
      "5",
      "3",
      "4",
      "6"
    ],
    "answer": 0
  },
  {
    "id": "v5-extra-09",
    "category": "Matemática",
    "difficulty": "Fácil",
    "text": "Qual fração equivale a 0,25?",
    "options": [
      "1/4",
      "1/2",
      "3/4",
      "1/5"
    ],
    "answer": 0
  },
  {
    "id": "v5-extra-10",
    "category": "Matemática",
    "difficulty": "Difícil",
    "text": "Um capital cresce 10% em um ano e mais 10% no ano seguinte. Qual é o crescimento acumulado?",
    "options": [
      "21%",
      "20%",
      "22%",
      "10%"
    ],
    "answer": 0
  }
].concat(v6Questions,v7Questions,v8Questions,v9Questions,v10Questions)
  // Reclassificação só no catálogo: IDs, gabaritos e histórico anteriores permanecem válidos.
  .map(question => question.difficulty === 'Difícil' ? {...question, difficulty:'Médio'} : question)
  .concat(v11Questions,v12Questions);
