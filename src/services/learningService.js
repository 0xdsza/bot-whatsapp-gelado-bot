import {pinnedQuizRank,isPinnedQuizActor,presentedQuizRanking,quizScoreActor} from './quizPinnedRank.js';
import {rankedQuizScores as sorted,previousQuizRank} from './quizScoreHistory.js';
import {messageIdentity} from './messageIdentityService.js';
import {appliedAccuracyPenalty} from './quizAccuracyPolicy.js';
import {ensureQuizQuestionHistory,recordQuizQuestionAsked,rotationPriorityPool} from './quizRotationService.js';
import {quizWallet,bindMessageQuizWallet} from './quizWalletService.js';
import {recordAchievement} from './achievementService.js';
import {quizDifficulty,quizPoints,quizPenalty,eloFor} from './quizScoring.js';
import {randomInt,randomUUID} from 'node:crypto';
import {communityStore as store,groupState,InputError,messageActor,displayName} from './communityStore.js';
import {quizQuestions} from '../content/quizQuestions.js';
import {quizExplanations} from '../content/quizExplanations.js';
import {resolveDuelNumbers,whatsappNumber} from './duelIdentityService.js';
import {groupAllows,recordEvent} from './operationsService.js';
const normalize=value=>String(value||'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().trim();
const aliases={biblia:'Bíblia',penal:'Direito Penal',direitopenal:'Direito Penal',calculo:'Introdução ao cálculo',programacao:'Introdução à programação',arquitetura:'Arquitetura e Organização de Computadores',organizacao:'Arquitetura e Organização de Computadores',aoc:'Arquitetura e Organização de Computadores',matematica:'Matemática',logica:'Lógica',fisica:'Física',quimica:'Química',biologia:'Biologia',geografia:'Geografia',historia:'História',cultura:'Cultura',tecnologia:'Tecnologia',astronomia:'Astronomia',lol:'League of Legends',valorant:'Valorant',geral:'Conhecimentos gerais',direito:'Direito e Constituição',constituicao:'Direito e Constituição',farmacia:'Farmácia',pop:'Mundo Pop',divas:'Mundo Pop',futebol:'Futebol'};
Object.assign(aliases,{politica:'Política e Ciências Sociais',sociologia:'Política e Ciências Sociais',cienciasocial:'Política e Ciências Sociais',cienciassociais:'Política e Ciências Sociais',historiabrasil:'História do Brasil',historiadobrasil:'História do Brasil',filosofia:'Filosofia'});
export const quizThemes=()=>Object.entries(aliases).filter(([key])=>!['organizacao','aoc','sociologia','cienciasocial','cienciassociais','historiadobrasil','direitopenal'].includes(key));
export const quizCatalog=()=>Object.entries(quizQuestions.reduce((counts,q)=>{counts[q.category]=(counts[q.category]||0)+1;return counts;},{})).sort(([a],[b])=>a.localeCompare(b,'pt-BR'));
export function quizFilter({theme,difficulty}={}){
    const category=theme?aliases[normalize(theme)]||quizQuestions.find(q=>normalize(q.category)===normalize(theme))?.category:undefined;
    if(theme&&!category)throw new InputError('Tema desconhecido. Use !quiz temas para consultar.');
    const levels={facil:'Fácil',medio:'Médio',media:'Médio',intermediario:'Médio',intermediaria:'Médio',dificil:'Difícil',todos:undefined};
    const level=normalize(difficulty);
    if(difficulty&&!Object.hasOwn(levels,level))throw new InputError('Dificuldade: facil, medio, dificil ou todos.');
    const filter={category,difficulty:levels[level]};
    if(!questionPool(filter).length)throw new InputError('Não há questões nessa combinação de tema e dificuldade. Use !quiz temas.');
    return filter;
}
const questionPool=filter=>quizQuestions.filter(q=>(!filter?.category||q.category===filter.category)&&(!filter?.difficulty||quizDifficulty(q.difficulty)===quizDifficulty(filter.difficulty)));
// Quando o grupo já esgotou as fáceis e médias de uma categoria, sobram só difíceis
// inéditas e o sorteio passaria a servir quase só difícil. O nível é sorteado então
// espelhando a composição do acervo (mais médio, depois difícil e fácil).
let levelShares;
const bankShares=()=>{
    levelShares ||= quizQuestions.reduce((counts,q)=>{const level=quizDifficulty(q.difficulty);counts[level]=(counts[level]||0)+1;return counts;},{});
    return levelShares;
};
function pickByLevel(pool,pick){
    const counts=pool.reduce((acc,q)=>{const level=quizDifficulty(q.difficulty);acc[level]=(acc[level]||0)+1;return acc;},{});
    const levels=Object.keys(counts);
    if(levels.length<2)return pool[pick(pool.length)];
    const shares=bankShares();
    const total=levels.reduce((sum,level)=>sum+(shares[level]||counts[level]),0);
    let ticket=pick(total),chosen=levels.at(-1);
    for(const level of levels){const weight=shares[level]||counts[level];if(ticket<weight){chosen=level;break;}ticket-=weight;}
    const candidates=pool.filter(q=>quizDifficulty(q.difficulty)===chosen);
    return candidates[pick(candidates.length)];
}
export function selectLearningQuestion(recent=[],lastCategory,filter={},pick=randomInt,excluded=[],themeRun,history){
    const all=questionPool(filter).filter(q=>!excluded.includes(q.id));if(!all.length)throw new InputError('Não há perguntas para esse filtro.');
    const seen=q=>history?(history[q.id]?.legacySeen||Number.isFinite(history[q.id]?.lastAskedAt)):recent.includes(q.id);
    let topics=[...new Set(all.map(q=>q.category))];
    if(!filter.category&&themeRun?.count>=2){
        const others=topics.filter(c=>c!==themeRun.category);
        const fallback=history?[]:[...new Set(all.map(q=>q.category))].filter(c=>c!==themeRun.category);
        if(others.length||fallback.length)topics=others.length?others:fallback;
    }
    const notLast=topics.filter(c=>c!==lastCategory);if(notLast.length)topics=notLast;
    // Rodízio estrito: tema há mais tempo sem aparecer; sorteio apenas entre empates.
    const lastUse=category=>{let newest=-Infinity;for(const q of all)if(q.category===category&&Number.isFinite(history?.[q.id]?.lastAskedAt))newest=Math.max(newest,history[q.id].lastAskedAt);return newest;};
    const age=Object.fromEntries(topics.map(c=>[c,lastUse(c)]));
    const oldest=Math.min(...topics.map(c=>age[c]));
    const oldestTopics=topics.filter(c=>age[c]===oldest);
    const category=oldestTopics[pick(oldestTopics.length)];
    const themePool=all.filter(q=>q.category===category),themeUnseen=themePool.filter(q=>!seen(q));
    const pool=history?rotationPriorityPool(themePool,history):(themeUnseen.length?themeUnseen:themePool);
    return pickByLevel(pool,pick);
}
export function buildQuestion(question,now=Date.now(),duration=60000){
    const choices=question.options.map((text,index)=>({text,correct:index===question.answer}));
    for(let i=choices.length-1;i>0;i--){const j=randomInt(i+1);[choices[i],choices[j]]=[choices[j],choices[i]];}
    return {id:randomUUID(),questionId:question.id,category:question.category,difficulty:quizDifficulty(question.difficulty),text:question.text,explanation:quizExplanations[question.id],options:choices.map(c=>c.text),answer:choices.findIndex(c=>c.correct),attempts:{},expiresAt:now+duration,status:'open'};
}
export const explanationText=round=>round.explanation||quizExplanations[round.questionId]||'Esta rodada foi criada antes das explicações. As próximas perguntas já incluem a resolução.';
export const monthKey=(now=Date.now())=>new Date(now-3*3600000).toISOString().slice(0,7);
export function closeSeasons(g,now=Date.now()){
    const current=monthKey(now);
    for(const [key,season]of Object.entries(g.seasons))if(key<current&&!season.closedAt){season.closedAt=now;season.winners=sorted(season.scores).slice(0,3).map((s,i)=>({actor:s.actor,name:s.name,points:s.points,medal:['🥇','🥈','🥉'][i]}));}
}
export function recordQuizAttempt(g,actor,name,round,correct,now=Date.now()){
    actor=quizScoreActor(g,actor);
    recordAchievement(g,actor,{id:round.id,type:'quiz',correct,now});
    const stats=g.stats[actor] ||= {name,attempts:0,correct:0,byTheme:{},since:now,challengeWins:0,challengePlayed:0};
    stats.name=name;stats.attempts++;stats.correct+=Number(correct);stats.byTheme ||= {};
    const theme=stats.byTheme[round.category||'Geral'] ||= {attempts:0,correct:0};theme.attempts++;theme.correct+=Number(correct);
    const review=g.reviews[actor] ||= {wrongIds:[],recent:[],round:null};
    if(!correct&&!review.wrongIds.includes(round.questionId))review.wrongIds.push(round.questionId);
    if(correct)review.wrongIds=review.wrongIds.filter(id=>id!==round.questionId);
}
function applyQuizDelta(g,actor,name,delta,correct,now){
    actor=quizScoreActor(g,actor);
    closeSeasons(g,now);
    const score=g.scores[actor] ||= {name,points:0,wins:0};score.name=name;score.points=Math.max(0,score.points+delta);score.wins+=Number(correct);
    const season=g.seasons[monthKey(now)] ||= {scores:{},startedAt:now};
    const monthly=season.scores[actor] ||= {name,points:0,wins:0};monthly.name=name;monthly.points+=delta;monthly.wins+=Number(correct);
    return {...score,delta};
}
export function awardQuizPoints(g,actor,name,now=Date.now(),round,amount){
    const awarded=amount??quizPoints(round?.difficulty)*(round?.multiplier||1);
    if(!Number.isSafeInteger(awarded)||awarded<1)throw new InputError('Pontuação de quiz inválida.');
    return {...applyQuizDelta(g,actor,name,awarded,true,now),awarded};
}
export function penalizeQuizPoints(g,actor,name,now=Date.now(),round,prior,verifiedActor){
    actor=quizScoreActor(g,actor);
    const stats=g.stats[actor],accuracyExtra=appliedAccuracyPenalty(g,actor,prior?.correct??stats?.correct??0,prior?.attempts??Math.max(0,(stats?.attempts||0)-1),verifiedActor);
    const lost=quizPenalty(round?.difficulty)+accuracyExtra;
    return {...applyQuizDelta(g,actor,name,-lost,false,now),lost,accuracyExtra};
}
export async function seasonRanking(group,month=monthKey(),now=Date.now()){
    if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))throw new InputError('Use o mês no formato AAAA-MM.');
    return store.update(s=>{const g=groupState(s,group);closeSeasons(g,now);return {month,scores:sorted(g.seasons[month]?.scores).slice(0,10),winners:g.seasons[month]?.winners||[]};});
}
export async function seasonHistory(group,now=Date.now()){
    return store.update(s=>{const g=groupState(s,group);closeSeasons(g,now);return Object.entries(g.seasons).filter(([,v])=>v.closedAt).sort(([a],[b])=>b.localeCompare(a)).slice(0,12).map(([month,v])=>({month,winners:v.winners}));});
}
export const brazilDay=(now=Date.now())=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(now));
export async function learningProfile(message,now=Date.now()){
    return store.update(s=>{const g=groupState(s,message.key.remoteJid);closeSeasons(g,now);const actor=messageActor(message),identity=messageIdentity(message);
        const actors=[actor,identity.jid,identity.phone?identity.phone+'@s.whatsapp.net':null,...(identity.enriched&&identity.matched?identity.jids||[]:[])];
        const rankActor=isPinnedQuizActor(g,actors)?pinnedQuizRank(g).actor:actor;
        const stats=g.stats[rankActor];const ranking=presentedQuizRanking(g,sorted(g.scores));const ranked=ranking.find(x=>x.actor===rankActor);const position=ranked?.position??null;
        if(g.quizDaily?.date!==brazilDay(now))g.quizDaily={date:brazilDay(now),counts:{}};
        bindMessageQuizWallet(g,message,now);
        const score=g.scores[rankActor]||{points:0,wins:0};const wallet=quizWallet(g,actor,now);const daily=wallet.used;
        const grants=s.quizGrants?.date===brazilDay(now)?s.quizGrants.actors[wallet.key.split('@')[0]]:null;
        const quizGrantRemaining=wallet.bonus?Math.max(0,50-(grants?.used??(grants?.count||0)*5)):null;
        const previousRank=previousQuizRank(g,actors);
        return {score,previousRank,elo:isPinnedQuizActor(g,actors)?eloFor(score.points):wallet.elo,quizUnlimited:wallet.unlimited,quizDailyLimit:wallet.dailyLimit,quizBonus:wallet.bonus,quizGrantRemaining,quizzesToday:daily,quizExtras:wallet.extras,quizDonated:wallet.donated,quizDonationExpiresAt:wallet.donationExpiresAt,quizOtherExtras:wallet.extras-wallet.donated,quizDailyExpiresAt:wallet.dailyExpiresAt,quizSnapshotAt:now,quizRemaining:wallet.available,quizGameSpent:wallet.spent,position,stats:stats||null,medals:Object.entries(g.seasons).flatMap(([month,v])=>(v.winners||[]).filter(w=>w.actor===actor).map(w=>({month,...w}))),reviewCount:g.reviews[rankActor]?.wrongIds.length||0};});
}
export async function startReview(message,now=Date.now()){
    return store.update(s=>{const g=groupState(s,message.key.remoteJid),actor=messageActor(message);const review=g.reviews[actor] ||= {wrongIds:[],recent:[],round:null};
        if(review.round?.status==='open'&&review.round.expiresAt>now)return {round:review.round,remaining:review.wrongIds.length};
        const pool=quizQuestions.filter(q=>review.wrongIds.includes(q.id));if(!pool.length)throw new InputError('Você não tem questões erradas para revisar neste grupo. Os erros são registrados a partir desta atualização.');
        const unseen=pool.filter(q=>!review.recent.includes(q.id)),question=(unseen.length?unseen:pool)[randomInt((unseen.length?unseen:pool).length)];
        review.round=buildQuestion(question,now,300000);review.recent=[...(unseen.length?review.recent:[]),question.id].slice(-quizQuestions.length);return {round:review.round,remaining:review.wrongIds.length};});
}
export async function answerReview(message,letter,now=Date.now()){
    const answer=String(letter).toUpperCase();if(!/^[ABCD]$/.test(answer))throw new InputError('Responda com !revisao A, B, C ou D.');
    return store.update(s=>{const g=groupState(s,message.key.remoteJid),review=g.reviews[messageActor(message)],round=review?.round;
        if(!round||round.status!=='open'||round.expiresAt<=now)throw new InputError('Não há revisão aberta para você. Use !revisao.');
        const correct='ABCD'.indexOf(answer)===round.answer;round.status='answered';if(correct)review.wrongIds=review.wrongIds.filter(id=>id!==round.questionId);
        return {correct,answer:round.options[round.answer],explanation:explanationText(round),remaining:review.wrongIds.length};});
}
const actorNumber=message=>message.key?.participant||message.participant;
async function challengeNumber(message){
    if(!actorNumber(message))throw new InputError('Não consegui identificar seu contato para o desafio.');
    try{return (await resolveDuelNumbers(message.key.remoteJid,actorNumber(message)))[0];}catch{throw new InputError('Não consegui conferir os participantes. Tente novamente.');}
}
const challengeStatus=c=>c&&['invited','playing'].includes(c.status);
export function formatChallenge(c,now=Date.now()){
    const r=c.round;
    return `⚔️ *Desafio • pergunta ${c.index+1}/5*\n${c.players.map(p=>`${p.name}: ${p.points}`).join(' × ')}\n\n${r.category} • ${r.difficulty} • +${quizPoints(r.difficulty)} por acerto / −${quizPenalty(r.difficulty)} por erro\n${r.text}\n\n${r.options.map((o,i)=>`${'ABCD'[i]}) ${o}`).join('\n')}\n\n!desafio A, B, C ou D • Uma resposta por participante.\n⏳ ${Math.max(0,Math.ceil((r.expiresAt-now)/1000))}s. A resposta só aparece após ambos responderem ou acabar o tempo.`;
}
function advanceChallenge(g,c,now){
    const r=c.round;let summary=`Resposta: ${'ABCD'[r.answer]}) ${r.options[r.answer]}\n💡 ${explanationText(r)}`;
    for(const p of c.players){const answer=r.attempts[p.number];if(answer===undefined)continue;const correct=answer===r.answer;
        recordQuizAttempt(g,p.actor,p.name,r,correct,now);
        const result=correct?awardQuizPoints(g,p.actor,p.name,now,r):penalizeQuizPoints(g,p.actor,p.name,now,r,r.priorAccuracy?.[p.number],`${p.number}@s.whatsapp.net`);
        const delta=correct?result.awarded:-result.lost;p.points+=delta;
        if(correct)p.correct=(p.correct||0)+1;
        summary+=`\n${p.name}: ${delta>0?'+':''}${delta} pontos.`;}
    if(c.index===4){c.status='finished';c.finishedAt=now;const [a,b]=c.players;const winner=a.points===b.points?null:a.points>b.points?a:b;
        for(const p of c.players){const stats=g.stats[quizScoreActor(g,p.actor)] ||= {name:p.name,attempts:0,correct:0,byTheme:{},since:now};stats.challengePlayed=(stats.challengePlayed||0)+1;if(winner===p)stats.challengeWins=(stats.challengeWins||0)+1;}
        return summary+`\n\n🏁 *Resultado final*\n${c.players.map(p=>`${p.name}: ${p.points} pontos (${p.correct||0}/5 acertos)`).join('\n')}\n${winner?'🏆 Vencedor(a): '+winner.name:'🤝 Empate!'}\nAcertos: fácil +${quizPoints('Fácil')}, médio +${quizPoints('Médio')}, difícil +${quizPoints('Difícil')}. Erros: fácil −${quizPenalty('Fácil')}, médio −${quizPenalty('Médio')}, difícil −${quizPenalty('Difícil')}. Os mesmos valores entram no elo do quiz e na temporada.`;
    }
    c.index++;c.round=buildQuestion(quizQuestions.find(q=>q.id===c.questionIds[c.index]),now);recordQuizQuestionAsked(g,c.round.questionId,now,'challenge');
    return summary+'\n\n'+formatChallenge(c,now);
}
export async function inviteChallenge(message,target,now=Date.now()){
    if(!target)throw new InputError('Uso: !desafio @pessoa. São cinco perguntas para os dois participantes.');
    let numbers;try{numbers=await resolveDuelNumbers(message.key.remoteJid,actorNumber(message),target);}catch{throw new InputError('Não consegui conferir os participantes. Tente novamente.');}
    if(!actorNumber(message)||numbers.some(n=>!n))throw new InputError('Não consegui identificar os participantes.');
    const [number,other]=numbers;if(number===other)throw new InputError('Escolha outra pessoa para desafiar.');
    return store.update(s=>{const g=groupState(s,message.key.remoteJid);if(challengeStatus(g.challenge)&&g.challenge.expiresAt>now)throw new InputError('Já existe um desafio ativo neste grupo.');
        g.challenge={id:randomUUID(),status:'invited',players:[{number,actor:messageActor(message),name:displayName(message),points:0},{number:other,actor:null,name:'Desafiado(a)',points:0}],createdAt:now,expiresAt:now+300000};
        return `⚔️ ${displayName(message)} desafiou @${whatsappNumber(target)} para 5 perguntas!\nO desafiado deve enviar !desafio aceitar em até 5 minutos.\n!desafio cancelar encerra o convite.`;});
}
export async function acceptChallenge(message,now=Date.now()){
    const number=await challengeNumber(message);
    return store.update(s=>{const g=groupState(s,message.key.remoteJid),c=g.challenge;
        if(!c||c.status!=='invited'||c.expiresAt<=now)throw new InputError('Não há convite válido neste grupo.');
        if(c.players[1].number!==number)throw new InputError('Este desafio não é para você.');
        c.players[1].actor=messageActor(message);c.players[1].name=displayName(message);c.status='playing';c.index=0;c.questionIds=[];
        let category;for(let i=0;i<5;i++){const q=selectLearningQuestion(g.recent,category,{},randomInt,c.questionIds,undefined,ensureQuizQuestionHistory(g));c.questionIds.push(q.id);category=q.category;}
        c.round=buildQuestion(quizQuestions.find(q=>q.id===c.questionIds[0]),now);recordQuizQuestionAsked(g,c.round.questionId,now,'challenge');c.expiresAt=now+10*60000;
        return formatChallenge(c,now);});
}
export async function answerChallenge(message,letter,now=Date.now()){
    if(!/^[ABCD]$/i.test(letter))throw new InputError('Use !desafio A, B, C ou D.');const number=await challengeNumber(message);
    return store.update(s=>{const g=groupState(s,message.key.remoteJid),c=g.challenge;
        if(!c||c.status!=='playing'||c.expiresAt<=now)throw new InputError('Não há desafio em andamento.');
        if(!c.players.some(p=>p.number===number))throw new InputError('Só os dois participantes podem responder.');
        if(c.round.expiresAt<=now)throw new InputError('O tempo desta pergunta acabou. Aguarde a próxima.');
        if(Object.hasOwn(c.round.attempts,number))throw new InputError('Sua resposta já foi registrada.');
        const actor=c.players.find(p=>p.number===number).actor,stats=g.stats[quizScoreActor(g,actor)];
        c.round.priorAccuracy ||= {};c.round.priorAccuracy[number]={correct:stats?.correct||0,attempts:stats?.attempts||0};
        c.round.attempts[number]='ABCD'.indexOf(letter.toUpperCase());
        return Object.keys(c.round.attempts).length===2?advanceChallenge(g,c,now):'✅ Resposta registrada. Aguarde a outra pessoa responder ou o tempo acabar.';});
}
export async function cancelChallenge(message,now=Date.now()){
    const number=await challengeNumber(message);
    return store.update(s=>{const c=groupState(s,message.key.remoteJid).challenge;if(!challengeStatus(c))throw new InputError('Não há desafio ativo.');
        if(!c.players.some(p=>p.number===number)&&!message.key.fromMe)throw new InputError('Apenas os participantes ou o dono podem cancelar.');c.status='cancelled';c.finishedAt=now;return 'Desafio cancelado.';});
}
export async function runLearningTimers({now=Date.now(),send,instance}={}){
    const snapshot=await store.read();
    for(const [group,old]of Object.entries(snapshot.groups)){
        if(Object.entries(old.seasons||{}).some(([key,v])=>key<monthKey(now)&&!v.closedAt))await store.update(s=>closeSeasons(groupState(s,group),now));
        const c=old.challenge;
        if(!challengeStatus(c)||!(await groupAllows(group,'desafio')))continue;
        if(c.status==='invited'&&c.expiresAt>now)continue;
        if(c.status==='playing'&&c.round?.expiresAt>now&&c.expiresAt>now)continue;
        const text=await store.update(s=>{const g=groupState(s,group),current=g.challenge;if(!challengeStatus(current))return null;
            if(current.expiresAt<=now){current.status='expired';return '⏰ O desafio expirou. Use !desafio @pessoa para outro.';}
            if(current.status==='playing'&&current.round.expiresAt<=now)return '⏰ Tempo da pergunta encerrado.\n'+advanceChallenge(g,current,now);return null;});
        if(text&&send)try{await send(instance,group,text);}catch{await recordEvent('error','Falha ao enviar atualização do desafio.');}
    }
}
export async function learningOverview(group){
    const state=await store.read();const groups=Object.entries(state.groups).filter(([id])=>!group||id===group);const result={attempts:0,correct:0,participants:0,themes:{}};
    for(const [,g]of groups)for(const stats of Object.values(g.stats||{})){result.participants+=Number((stats.attempts||0)>0);result.attempts+=stats.attempts||0;result.correct+=stats.correct||0;
        for(const [name,v]of Object.entries(stats.byTheme||{})){const theme=result.themes[name] ||= {attempts:0,correct:0};theme.attempts+=v.attempts;theme.correct+=v.correct;}}
    return result;
}
export async function challengeStatusText(group,now=Date.now()){
    const c=(await store.read()).groups[group]?.challenge;if(!c)throw new InputError('Não há desafio neste grupo. Use !desafio @pessoa.');
    if(c.status==='playing')return formatChallenge(c,now);
    if(c.status==='invited')return `Convite de ${c.players[0].name} aguardando aceite.\nO desafiado deve usar !desafio aceitar. Prazo: ${Math.max(0,Math.ceil((c.expiresAt-now)/1000))}s.`;
    return `Desafio ${c.status==='finished'?'concluído':c.status==='cancelled'?'cancelado':'expirado'}.\n`+c.players.map(p=>`${p.name}: ${p.points} pontos (${p.correct||0}/5 acertos)`).join('\n');
}

// Explicit administrative reset, never executed automatically at app startup.
export async function resetQuizScores({id,now=Date.now()}={}){
    if(typeof id!=='string'||!/^[a-z0-9-]{5,80}$/i.test(id))throw new Error('Identificador de reset obrigatório.');
    return store.update(s=>{
        s.scoreResets ||= {};
        if(s.scoreResets[id])return {...s.scoreResets[id],alreadyDone:true};
        let groups=0,players=0,seasons=0,rounds=0;
        for(const g of Object.values(s.groups)){
            groups++;players+=Object.keys(g.scores||{}).length;g.scores={};
            for(const [month,season]of Object.entries(g.seasons||{}))if(!season.closedAt||month>=monthKey(now)){
                season.scores={};season.winners=[];if(month>=monthKey(now))delete season.closedAt;seasons++;
            }
            if(g.round?.status==='open'){g.round.status='cancelled';rounds++;}
            if(challengeStatus(g.challenge)){g.challenge.status='cancelled';g.challenge.finishedAt=now;rounds++;}
            for(const review of Object.values(g.reviews||{}))if(review.round?.status==='open')review.round.status='cancelled';
            g.scoreResetAt=now;
        }
        const result={id,at:now,groups,players,seasons,rounds};s.scoreResets[id]=result;return result;
    });
}
