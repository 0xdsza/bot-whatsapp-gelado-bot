import {quizScoreActor} from './quizPinnedRank.js';
import {communityStore as store,groupState,InputError,messageActor,displayName} from './communityStore.js';
import {messageIdentity} from './messageIdentityService.js';
import {recordQuizAttempt,awardQuizPoints,penalizeQuizPoints,explanationText} from './learningService.js';
import {quizPoints,eloFor} from './quizScoring.js';
import {serialWork} from './storage.js';

export const QUIZ_WINDOW_MS=6000;
let scheduler;
const timers=new Map();
export function installQuizScheduler(callback){scheduler=callback;}
export function scheduleQuizEnd(group,round){
    if(!scheduler||!round?.timed||round.phase!=='collecting'||round.status!=='open'||!Number.isFinite(round.expiresAt))return;
    if(timers.get(group)?.id===round.id)return;
    clearTimeout(timers.get(group)?.timer);
    const timer=setTimeout(()=>{timers.delete(group);serialWork(scheduler).catch(e=>console.error('Fechamento do quiz:',e.message));},Math.max(0,round.expiresAt-Date.now()));
    timer.unref();timers.set(group,{id:round.id,timer});
}
export async function activateTimedQuiz(group,roundId,poll,now=Date.now()){
    const round=await store.update(s=>{
        const r=groupState(s,group).round;
        if(!r?.timed||r.id!==roundId||r.status!=='open'||r.phase!=='preparing')return null;
        if(poll)r.poll=poll;
        r.phase='collecting';r.openedAt=now;r.expiresAt=null;return r;
    });
    if(round)scheduleQuizEnd(group,round);
    return !!round;
}
export function collectTimedAnswer(round,message,answer,now=Date.now(),g){
    if(round.phase!=='collecting')throw new InputError('⏳ Aguarde o envio da enquete para responder.');
    const at=Number.isFinite(message.receivedAt)&&message.receivedAt<=now?message.receivedAt:now;
    if(at<round.openedAt||(Number.isFinite(round.expiresAt)&&at>=round.expiresAt))throw new InputError('⏰ Os 6 segundos desta rodada já terminaram.');
    const actor=messageActor(message),identity=messageIdentity(message),key=identity.phone?`${identity.phone}@s.whatsapp.net`:actor;
    if(Object.hasOwn(round.attempts,key))throw new InputError('Você já respondeu esta pergunta. Só o primeiro voto conta.');
    if(!Number.isFinite(round.expiresAt)){round.firstVoteAt=at;round.expiresAt=at+QUIZ_WINDOW_MS;scheduleQuizEnd(message.key.remoteJid,round);}
    round.attempts[key]=answer;
    round.responses ||= [];
    const stats=g?.stats?.[quizScoreActor(g,actor)];
    round.responses.push({key,actor,name:displayName(message),answer,at,order:round.responses.length,priorCorrect:stats?.correct||0,priorAttempts:stats?.attempts||0});
    return {pending:true};
}
export const timedAward=(base,place)=>Math.max(1,Math.floor(base/2**place));
export function formatTimedResult(round){
    const correct=round.results.filter(r=>r.correct),wrong=round.results.filter(r=>!r.correct);
    return `🏁 *RESULTADO DO QUIZ*\n━━━━━━━━━━━━━━━━━━\n\n✅ *Resposta:* ${'ABCD'[round.answer]}) ${round.options[round.answer]}\n💡 ${explanationText(round)}\n\n🏆 *QUEM ACERTOU*\n${correct.length?correct.map((r,i)=>`${['🥇','🥈','🥉'][i]||'✅'} ${r.name} — *+${r.awarded}* pts${r.promoted?' • ⬆️ '+r.elo:''}`).join('\n'):'Ninguém acertou nesta rodada.'}\n\n${wrong.length?'❌ *QUEM ERROU*\n'+wrong.map(r=>`▫️ ${r.name} — −${r.lost} pts`).join('\n')+'\n\n':''}⏱️ ${round.results.length} resposta(s) válida(s) nos 6 segundos após o primeiro voto.\n📌 Só o primeiro voto conta; prêmio pela ordem de chegada ao bot.\n🎮 !quiz para a próxima • !quiz ranking • !quiz resultado`;
}
export function resultParts(text){
    const parts=[];let part='';
    for(const line of text.split('\n')){if(part.length+line.length+1>3500){parts.push(part.trim());part='';}part+=line+'\n';}
    if(part.trim())parts.push(part.trim());return parts;
}
export async function settleTimedQuiz(group,now=Date.now()){
    return store.update(s=>{
        const g=groupState(s,group),r=g.round;
        if(!r?.timed||r.status!=='open'||r.phase!=='collecting'||!Number.isFinite(r.expiresAt)||r.expiresAt>now)return null;
        r.results=[];let place=0;
        for(const response of [...(r.responses||[])].sort((a,b)=>a.at-b.at||a.order-b.order)){
            const correct='ABCD'.indexOf(response.answer)===r.answer;
            recordQuizAttempt(g,response.actor,response.name,r,correct,now);
            const before=eloFor(g.scores[quizScoreActor(g,response.actor)]?.points);
            const score=correct?awardQuizPoints(g,response.actor,response.name,now,r,timedAward(quizPoints(r.difficulty),place++)):penalizeQuizPoints(g,response.actor,response.name,now,r,{correct:response.priorCorrect,attempts:response.priorAttempts},response.key);
            const elo=eloFor(score.points);
            r.results.push({...response,correct,points:score.points,awarded:score.awarded||0,lost:score.lost||0,accuracyExtra:score.accuracyExtra||0,elo:elo.label,promoted:elo.label!==before.label});
        }
        r.status='answered';r.phase='settled';r.closedAt=now;r.resultDelivery='pending';
        r.resultText=formatTimedResult(r);g.lastQuizResult={roundId:r.id,text:r.resultText,at:now};
        return r;
    });
}
export async function claimTimedResult(group,roundId){
    return store.update(s=>{const r=groupState(s,group).round;if(r?.id!==roundId||r.resultDelivery!=='pending')return null;r.resultDelivery='sending';return r;});
}
export async function finishTimedResult(group,roundId,state){
    return store.update(s=>{const r=groupState(s,group).round;if(r?.id===roundId&&r.resultDelivery==='sending')r.resultDelivery=state;});
}
export async function recoverTimedQuizzes(){
    return store.update(s=>{let uncertain=0;for(const g of Object.values(s.groups)){
        if(g.round?.timed&&g.round.phase==='preparing'&&g.round.status==='open')g.round.status='cancelled';
        if(g.round?.resultDelivery==='sending'){g.round.resultDelivery='uncertain';uncertain++;}
    }return uncertain;});
}
