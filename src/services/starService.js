// Estrela da Sorte: um quiz difícil que vale pontos em dobro, sem gastar o limite diário.
// Cai 2x por dia em um grupo ativo sorteado, ou quando o dono usa !star.
import {randomInt} from 'node:crypto';
import {communityStore as store,groupState} from './communityStore.js';
import {selectLearningQuestion,buildQuestion,brazilDay,explanationText} from './learningService.js';
import {quizPoints,quizPenalty} from './quizScoring.js';
import {quizPollName,quizPollOptions,attachQuizPoll} from './communityService.js';
import {sendMessage,sendPoll} from './evolutionApi.js';
import {readOperations,groupAllows,recordEvent} from './operationsService.js';
import {serialWork} from './storage.js';
import {quizQuestions} from '../content/quizQuestions.js';

export const STAR_MULTIPLIER=2,STAR_DURATION=90000,STARS_PER_DAY=2;
const WINDOW_START=10,WINDOW_END=22;// horário de Brasília
const ACTIVE_WINDOW=3*86400000;// grupo com quiz nos últimos 3 dias
const PICKER_TTL=3600000;
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const brasiliaMidnight=day=>Date.parse(`${day}T00:00:00-03:00`);

// Duas quedas por dia: uma entre 10h e 16h e outra entre 16h e 22h, em minuto sorteado.
export function planStars(day,pick=randomInt){
    const from=brasiliaMidnight(day)+WINDOW_START*3600000,half=(WINDOW_END-WINDOW_START)*3600000/STARS_PER_DAY;
    return Array.from({length:STARS_PER_DAY},(_,i)=>from+i*half+pick(Math.floor(half/60000))*60000);
}

// Grupos que podem receber a estrela: ativos no bot e com o quiz liberado, por nome.
export async function starTargets(){
    const {groups}=await readOperations();const list=[];
    for(const [jid,info]of Object.entries(groups||{})){
        if(!info.enabled||!jid.endsWith('@g.us')||!(await groupAllows(jid,'quiz')))continue;
        list.push({jid,label:String(info.name&&info.name!==jid?info.name:'Grupo '+jid.slice(-8,-5)).replace(/[\r\n]/g,' ').trim()});
    }
    return list.sort((a,b)=>a.label.localeCompare(b.label,'pt-BR'));
}

export async function queueStar(group,by,now=Date.now()){
    return store.update(s=>{
        const g=groupState(s,group);
        if(g.pendingStar)return {already:true,waiting:g.round?.status==='open'};
        g.pendingStar={by,at:now};
        return {already:false,waiting:g.round?.status==='open'};
    });
}

export async function saveStarPicker(picker){return store.update(s=>{s.starPicker=picker;return picker;});}
export async function starPicker(now=Date.now()){const picker=(await store.read()).starPicker;return picker&&picker.createdAt+PICKER_TTL>now?picker:null;}

export const starIntro=round=>`🌠 *ESTRELA DA SORTE!* ⭐\n\nUma pergunta *muito difícil* caiu do céu${round.category?` • ${round.category}`:''}.\n💫 Pontos em *dobro*: +${quizPoints(round.difficulty)*STAR_MULTIPLIER} para o primeiro acerto • Erro: −${quizPenalty(round.difficulty)}.\n⏳ ${Math.round(STAR_DURATION/1000)} segundos • Vale o primeiro voto.\n🎁 Não gasta o limite diário de quizzes.\n\nVote na enquete abaixo ou responda com *!quiz A*, B, C ou D.`;
const starText=round=>`${starIntro(round)}\n\n${round.text}\n\n${round.options.map((v,i)=>`${'ABCD'[i]}) ${v}`).join('\n')}`;
export const starExpiredText=round=>`💨 *A Estrela da Sorte se apagou...*\nNinguém acertou a tempo.\nResposta: ${'ABCD'[round.answer]}) ${round.options[round.answer]}\n💡 ${explanationText(round)}`;

// Abre a rodada da estrela, se não houver outra pergunta aberta no grupo.
export async function openStarRound(group,now=Date.now()){
    return store.update(s=>{
        const g=groupState(s,group);
        if(!g.pendingStar||g.round?.status==='open')return null;
        const question=selectLearningQuestion(g.recent,g.round?.category,{difficulty:'Difícil'});
        g.round={...buildQuestion(question,now,STAR_DURATION),star:true,multiplier:STAR_MULTIPLIER,createdBy:'estrela',starBy:g.pendingStar.by};
        g.recent=[...g.recent,question.id].slice(-quizQuestions.length);
        delete g.pendingStar;
        return g.round;
    });
}

async function dropStar(group,round,{send,poll,pause}){
    const instance=process.env.EVOLUTION_INSTANCE||'general';
    try{
        await send(instance,group,'🌌 Algo está brilhando no céu do grupo...\n✨ ✨ ✨',[],{direct:true});
        await pause(2000);
        await send(instance,group,starIntro(round),[],{direct:true});
        const sent=await poll(instance,group,quizPollName(round),quizPollOptions(round));
        if(sent?.key?.id&&await attachQuizPoll(group,round.id,sent.key.id,quizPollOptions(round)))return;
    }catch(error){
        console.error('Falha ao enviar a Estrela da Sorte:',error.response?.data||error.message);
        await recordEvent('error','Falha ao enviar a Estrela da Sorte; tentando em texto.');
    }
    try{await send(instance,group,starText(round));}catch{await recordEvent('error','Estrela da Sorte não pôde ser anunciada.');}
}

export async function runStarTimers({now=Date.now(),send=sendMessage,poll=sendPoll,pause=sleep,pick=randomInt}={}){
    // 1) Quedas aleatórias do dia.
    const day=brazilDay(now);
    const due=await store.update(s=>{
        if(s.starPlan?.date!==day)s.starPlan={date:day,times:planStars(day,pick),fired:Array(STARS_PER_DAY).fill(false)};
        const plan=s.starPlan;let count=0;
        plan.times.forEach((at,i)=>{if(!plan.fired[i]&&at<=now){plan.fired[i]=true;count++;}});
        return count;
    });
    for(let i=0;i<due;i++){
        const snapshot=await store.read();
        const active=(await starTargets()).filter(t=>{const g=snapshot.groups[t.jid];return g&&!g.pendingStar&&(g.round?.expiresAt||0)>now-ACTIVE_WINDOW;});
        if(!active.length){await recordEvent('info','Estrela da Sorte aleatória sem grupo ativo; pulada.');continue;}
        const target=active[pick(active.length)];await queueStar(target.jid,'aleatória',now);
        await recordEvent('info',`Estrela da Sorte aleatória sorteada para ${target.label}.`);
    }
    // 2) Estrelas a caminho caem quando o grupo está livre.
    for(const [group,g]of Object.entries((await store.read()).groups)){
        if(!g.pendingStar||g.round?.status==='open'||!(await groupAllows(group,'quiz')))continue;
        const round=await openStarRound(group,now);
        if(round)await dropStar(group,round,{send,poll,pause});
    }
}

export function startStarTimers(){
    const fail=error=>console.error('Estrela da Sorte:',error);
    const timer=setInterval(()=>serialWork(()=>runStarTimers()).catch(fail),15000);timer.unref();return timer;
}
