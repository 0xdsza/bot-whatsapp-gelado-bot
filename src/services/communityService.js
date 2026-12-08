import {rankedQuizScores} from './quizScoreHistory.js';
import {pinnedQuizRank,presentedQuizRanking,quizScoreActor} from './quizPinnedRank.js';
import {ensureQuizQuestionHistory,recordQuizQuestionAsked} from './quizRotationService.js';
import {sendQuizNextMenu} from './quizNextMenuService.js';
import {quizWallet,bindQuizWallet,bindMessageQuizWallet,consumeDonatedQuiz,expireQuizDonations,quizDonationDeadline,migrateLegacyQuizDonations} from './quizWalletService.js';
import {canGrantQuiz,isQuizAdmin} from './quizAccessService.js';
import {isOwner} from './permissions.js';
import {messageIdentity} from './messageIdentityService.js';
import {quizDifficulty,quizPoints,quizPenalty,eloFor} from './quizScoring.js';
import {brazilDay,quizFilter,selectLearningQuestion,buildQuestion,recordQuizAttempt,awardQuizPoints,penalizeQuizPoints,explanationText,runLearningTimers} from './learningService.js';
import { randomInt, randomUUID } from 'node:crypto';
import { jsonStore, serialWork } from './storage.js';
import { actorId, groupAllows, recordEvent } from './operationsService.js';
import { sendMessage } from './evolutionApi.js';
import { quizQuestions } from '../content/quizQuestions.js';
import {communityStore as store,groupState,quizExtraKey,InputError,displayName,messageActor} from './communityStore.js';
import {activateTimedQuiz,collectTimedAnswer,settleTimedQuiz,claimTimedResult,finishTimedResult,scheduleQuizEnd,installQuizScheduler,recoverTimedQuizzes,resultParts} from './timedQuizService.js';
export {InputError,displayName,messageActor} from './communityStore.js';
export function messageMentions(message){return [...new Set(message.contextInfo?.mentionedJid||message.message?.extendedTextMessage?.contextInfo?.mentionedJid||[])].filter(jid=>typeof jid==='string'&&/^[0-9:]+@(s\.whatsapp\.net|lid)$/.test(jid));}
export function parsePoll(text){
    const values=text.split('|').map(s=>s.trim());const name=values.shift();
    if(!name||name.length>255||values.length<2||values.length>10||values.some(v=>!v||v.length>100))throw new InputError('Uso: !enquete Pergunta | Opção 1 | Opção 2\nUse de 2 a 10 opções, com até 100 caracteres cada.');
    if(new Set(values.map(v=>v.toLocaleLowerCase('pt-BR'))).size!==values.length)throw new InputError('As opções da enquete precisam ser diferentes.');
    return {name,values};
}
export function parseDuration(value){
    const match=/^(\d+)(m|h|d)$/i.exec(value||'');
    if(!match)throw new InputError('Use uma duração como 30m, 2h ou 1d. Exemplo: !lembrete 30m beber água');
    const duration=Number(match[1])*{m:60000,h:3600000,d:86400000}[match[2].toLowerCase()];
    if(!Number.isSafeInteger(duration)||duration<60000||duration>365*86400000)throw new InputError('A duração deve ficar entre 1 minuto e 365 dias.');
    return duration;
}
export function validateBirthday(value){
    const m=/^(\d{2})\/(\d{2})$/.exec(value||'');if(!m)throw new InputError('Use dia/mês: !aniversario cadastrar 15/08');
    const day=Number(m[1]),month=Number(m[2]);const date=new Date(Date.UTC(2000,month-1,day));
    if(date.getUTCMonth()!==month-1||date.getUTCDate()!==day)throw new InputError('Essa data não existe. Use DD/MM, por exemplo 15/08.');
    return {day,month};
}
export function brazilDate(now=Date.now()){
    const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'}).formatToParts(new Date(now)).filter(p=>p.type!=='literal').map(p=>[p.type,Number(p.value)]));
    return {year:parts.year,month:parts.month,day:parts.day,hour:parts.hour};
}
const leap=year=>year%4===0&&(year%100!==0||year%400===0);
export function birthdayMatches(birthday,date){const day=birthday.month===2&&birthday.day===29&&!leap(date.year)?28:birthday.day;return birthday.month===date.month&&day===date.day;}
export async function setBirthday(message,value){
    const birthday=validateBirthday(value);const actor=messageActor(message);
    const jid=message.key.participant||(message.key.fromMe&&process.env.BOT_NUMBER?`${process.env.BOT_NUMBER}@s.whatsapp.net`:null);
    if(!jid)throw new InputError('Não consegui identificar seu contato para cadastrar o aniversário.');
    await store.update(s=>{const g=groupState(s,message.key.remoteJid);g.birthdays[actor]={...birthday,name:displayName(message),jid,updatedAt:Date.now()};});
}
export async function removeBirthday(message){return store.update(s=>delete groupState(s,message.key.remoteJid).birthdays[messageActor(message)]);}
export async function listBirthdays(group,now=Date.now()){
    const date=brazilDate(now);const g=(await store.read()).groups[group];
    const next=b=>{let y=date.year;let d=b.day===29&&b.month===2&&!leap(y)?28:b.day;if(b.month<date.month||(b.month===date.month&&d<date.day))y++;d=b.day===29&&b.month===2&&!leap(y)?28:b.day;return Date.UTC(y,b.month-1,d);};
    return Object.values(g?.birthdays||{}).sort((a,b)=>next(a)-next(b));
}
export function drawWinner(mentions,choose=randomInt){if(mentions.length<2)throw new InputError('Mencione pelo menos duas pessoas: !sorteio @pessoa1 @pessoa2');if(mentions.length>100)throw new InputError('O sorteio aceita até 100 participantes.');return mentions[choose(mentions.length)];}
export function selectQuizQuestion(recent = [], lastCategory, pick = randomInt) {
    const unseen = quizQuestions.filter(q => !recent.includes(q.id));
    const pool = unseen.length ? unseen : quizQuestions;
    const categories = [...new Set(pool.map(q => q.category))];
    const others = categories.filter(category => category !== lastCategory);
    const categoryPool = others.length ? others : categories;
    const category = categoryPool[pick(categoryPool.length)];
    const choices = pool.filter(q => q.category === category);
    return choices[pick(choices.length)];
}
export function formatQuestion(round,now=Date.now()){
    if(round.timed)return `🧠 *Quiz do grupo*\n\n${round.category} • ${quizDifficulty(round.difficulty)}\n\n${round.text}\n\n${round.options.map((v,i)=>`${'ABCD'[i]}) ${v}`).join('\n')}\n\nResponda com *!quiz A*, B, C ou D.\n⏳ ${Number.isFinite(round.expiresAt)?Math.max(0,Math.ceil((round.expiresAt-now)/1000))+' segundos restantes':'6 segundos a partir do primeiro voto'} • Só o primeiro voto conta.\n🏆 Acertos: ${quizPoints(round.difficulty)}, ${Math.max(1,Math.floor(quizPoints(round.difficulty)/2))}, ${Math.max(1,Math.floor(quizPoints(round.difficulty)/4))}… (mínimo 1). Erro base: −${quizPenalty(round.difficulty)} pts.\n🔒 Resposta e pontuação só após o prazo.`;
    return `🧠 *Quiz do grupo*\n\n${round.category ? `${round.category} • ${quizDifficulty(round.difficulty)}\n\n` : ''}${round.text}\n\n${round.options.map((v,i)=>`${'ABCD'[i]}) ${v}`).join('\n')}\n\nResponda com *!quiz A*, B, C ou D.\n⏳ ${Math.max(0,Math.ceil((round.expiresAt-now)/1000))} segundos • Uma tentativa por pessoa.\n🏆 Primeiro acerto: +${quizPoints(round.difficulty)} pontos • Erro base: −${quizPenalty(round.difficulty)} pontos.\n!quiz ranking mostra a classificação deste grupo.`;
}
// Limite diário por pessoa e grupo: 5 no Ferro e +1 por elo acima. Renova à meia-noite de Brasília.
export async function startQuiz(message,now=Date.now(),options,{unlimited=false,timed=false}={}){
    return store.update(s=>{
        const g=groupState(s,message.key.remoteJid);
        if(g.round?.timed&&(g.round.status==='open'&&g.round.phase==='collecting'||['pending','sending'].includes(g.round.resultDelivery)))return {round:g.round,existing:true};
        if(g.round?.status==='open'&&g.round.expiresAt>now)return {round:g.round,existing:true};
        const actor=messageActor(message),today=brazilDay(now);
        if(g.quizDaily?.date!==today)g.quizDaily={date:today,counts:{}};
        bindMessageQuizWallet(g,message,now);
        const wallet=quizWallet(g,actor,now),elo=wallet.elo,used=wallet.used;
        unlimited ||= wallet.unlimited;
        if(!unlimited&&wallet.available<1)throw new InputError(`🚫 Você já abriu ${used} de ${wallet.dailyLimit} quizzes hoje (${elo.label}${wallet.bonus?' + 20 do admin':''}).\nO limite renova à meia-noite. Cada elo acima dá +1 quiz por dia.`);
        const previous=g.quizFilter||{};
        const filter=options?quizFilter({theme:options.theme===undefined?previous.category:options.theme||undefined,difficulty:options.difficulty===undefined?previous.difficulty:options.difficulty||undefined}):previous;
        const question=selectLearningQuestion(g.recent,g.round?.category,filter,undefined,[],timed&&!filter.category?g.quizThemeRun:undefined,ensureQuizQuestionHistory(g));
        g.quizFilter=filter;
        if(!unlimited&&!consumeDonatedQuiz(g,actor,now)&&!wallet.normal)g.quizDaily.extras[wallet.key]--;
        g.round={...buildQuestion(question,now),createdBy:actor};g.quizDaily.counts[wallet.key]=used+1;
        if(timed)Object.assign(g.round,{timed:true,phase:'preparing',responses:[],expiresAt:null});
        g.quizThemeRun={category:question.category,count:g.quizThemeRun?.category===question.category?g.quizThemeRun.count+1:1};
        recordQuizQuestionAsked(g,question.id,now,'quiz');
        g.recent=g.recent.slice(-quizQuestions.length);
        return {round:g.round,existing:false};
    });
}
export async function grantQuizUses(group,actors,amount,now=Date.now(),{grantor,requestId}={}){
    const owner=grantor&&isOwner(grantor),limited=grantor&&!owner&&isQuizAdmin(grantor);
    if(grantor&&!canGrantQuiz(grantor))throw new InputError('🔒 Você não tem permissão para dar usos de quiz.');
    const max=limited?50:owner?Number.MAX_SAFE_INTEGER:100;
    if(!Number.isSafeInteger(amount)||amount<1||amount>max)throw new InputError(limited?'O admin de quiz pode distribuir até 50 usos extras por dia.':owner?'Informe uma quantidade inteira positiva de usos.':'Informe de 1 a 100 usos. Exemplo: !quiz dar @pessoa 5');
    if(limited&&!requestId)throw new InputError('Mensagem sem identificador. Tente novamente.');
    if(!actors.length||actors.some(actor=>!/^\d+@(s\.whatsapp\.net|lid)$/.test(actor)))throw new InputError('Mencione uma pessoa válida.');
    return store.update(s=>{
        let grants;
        if(limited){
            if(s.quizGrants?.date!==brazilDay(now))s.quizGrants={date:brazilDay(now),actors:{}};
            const phone=messageIdentity(grantor).phone;
            grants=s.quizGrants.actors[phone] ||= {count:0,used:0,receipts:[]};
            const prior=grants.receipts.find(r=>r.id===requestId);
            if(prior)return prior.total;
            grants.used ??= (grants.count||0)*5;
            if(grants.used+amount>50)throw new InputError(`🚫 Seu orçamento restante é ${Math.max(0,50-grants.used)} de 50 usos extras hoje. Renova à meia-noite de Brasília.`);
        }
        const g=groupState(s,group),today=brazilDay(now);
        if(g.quizDaily?.date!==today)g.quizDaily={date:today,counts:{}};
        const daily=g.quizDaily;
        expireQuizDonations(g,now);
        const previous=requestId&&daily.donationReceipts?.find(r=>r.id===requestId);
        if(previous)return previous.total;
        const total=[...new Set(actors.map(actor=>quizExtraKey(daily,actor)))].reduce((sum,k)=>sum+(daily.extras?.[k]||0),0)+amount;
        if(!Number.isSafeInteger(total))throw new InputError('O saldo excede a precisão numérica suportada.');
        if(!owner&&total>1000)throw new InputError('O saldo de extras não pode passar de 1000 usos por pessoa.');
        const key=bindQuizWallet(g,actors,now);daily.extras[key]=total;
        daily.donations[key]={amount:(daily.donations[key]?.amount||0)+amount,expiresAt:quizDonationDeadline(now)};
        if(requestId){daily.donationReceipts ||= [];daily.donationReceipts.push({id:requestId,total});}
        if(grants){grants.count++;grants.used+=amount;grants.receipts.push({id:requestId,total,amount});}
        return total;
    });
}
export const quizPollOptions=round=>round.options.map((v,i)=>`${'ABCD'[i]}) ${v}`.slice(0,100));
export const quizPollName=round=>round?.timed?'⏳ 6s após o primeiro voto • Só o primeiro voto conta':'🗳️ Escolha sua resposta';
export const formatPollIntro=round=>`🧠 *${round.category} • ${round.difficulty}*\n\n${round.text}`;
// Liga a enquete enviada à rodada; só vale se a mesma rodada ainda estiver aberta.
export async function attachQuizPoll(group,roundId,pollId,options){
    if((await store.read()).groups[group]?.round?.timed)return activateTimedQuiz(group,roundId,{id:pollId,options});
    return store.update(s=>{const r=groupState(s,group).round;if(!r||r.id!==roundId||r.status!=='open')return false;r.poll={id:pollId,options};return true;});
}
export const QUIZ_MENU_NEXT='▶️ Nova pergunta';
export async function attachQuizMenu(group,pollId){
    return store.update(s=>{groupState(s,group).quizMenu={id:pollId,options:[QUIZ_MENU_NEXT]};return true;});
}
// Converte um voto (já descriptografado pela API) no comando equivalente:
// enquete da rodada -> "quiz X"; enquete de menu -> "quiz".
export async function quizPollVote(group,update,now=Date.now()){
    const state=await store.read();
    // Enquete do !star: só escolhe o grupo de destino; o dono é conferido no webhook.
    const picker=state.starPicker;
    if(picker?.id&&picker.id===update?.pollCreationMessageKey?.id&&picker.group===group){
        const index=picker.labels.indexOf(update.vote?.selectedOptions?.[0]);
        return index>=0?{command:`star ${index+1}`,pollId:picker.id,starPicker:true}:null;
    }
    const g=state.groups[group];const round=g?.round;const pollId=update?.pollCreationMessageKey?.id;
    const selected=update?.vote?.selectedOptions||[];
    if(!pollId)return null;
    const open=round?.status==='open'&&(round.timed&&round.phase==='collecting'&&!Number.isFinite(round.expiresAt)||round.expiresAt>now);
    const menu=g?.quizMenu?.kind!=='button'&&g?.quizMenu?.id===pollId;
    if(!menu&&!(open&&round.poll?.id===pollId))return null;
    if(selected.length!==1){if(!selected.length&&update.vote?.encPayload&&!menu)console.warn('Voto do quiz sem opção legível; verifique o cache de enquetes do WhatsMiau.');return null;}
    if(menu){
        if(g.quizMenu.roundId&&g.quizMenu.roundId!==round?.id)return null;
        if(selected[0]===QUIZ_MENU_NEXT&&!open)return {command:'quiz',pollId};
        return null;
    }
    const index=round.poll.options.indexOf(selected[0]);
    return index>=0?{command:'quiz '+'ABCD'[index],letter:'ABCD'[index],pollId}:null;
}
export async function answerQuiz(message,letter,now=Date.now(),{pollId}={}){
    const answer=String(letter).toUpperCase();if(!/^[ABCD]$/.test(answer))throw new InputError('Responda com !quiz A, B, C ou D.');
    return store.update(s=>{
        const g=groupState(s,message.key.remoteJid);const round=g.round;const actor=quizScoreActor(g,messageActor(message));
        if(!round||round.status!=='open')throw new InputError('Não há pergunta aberta. Envie !quiz para começar.');
        if(!round.timed&&round.expiresAt<=now)throw new InputError('O tempo dessa pergunta acabou. Envie !quiz para iniciar outra.');
        if(pollId&&round.poll?.id!==pollId)throw new InputError('Essa enquete não é a pergunta aberta. Vote na enquete mais recente.');
        if(round.timed)return collectTimedAnswer(round,message,answer,now,g);
        if(Object.hasOwn(round.attempts,actor))throw new InputError('Você já respondeu esta pergunta. Aguarde a próxima rodada.');
        round.attempts[actor]=answer;
        const correct='ABCD'.indexOf(answer)===round.answer;
        recordQuizAttempt(g,actor,displayName(message),round,correct,now);
        if(!correct){const score=penalizeQuizPoints(g,actor,displayName(message),now,round,undefined,messageIdentity(message).phone?`${messageIdentity(message).phone}@s.whatsapp.net`:undefined);return {correct:false,lost:score.lost,points:score.points};}
        round.status='answered';round.winner=actor;
        const before=eloFor(g.scores[actor]?.points);const score=awardQuizPoints(g,actor,displayName(message),now,round);const elo=eloFor(score.points);
        if(round.star)g.stats[actor].stars=(g.stats[actor].stars||0)+1;
        return {correct:true,star:!!round.star,stars:g.stats[actor].stars||0,elo:elo.label,promoted:elo.label!==before.label?elo.label:null,name:score.name,points:score.points,awarded:score.awarded,answer:round.options[round.answer],explanation:explanationText(round)};
    });
}
export async function quizRanking(group){
    const g=(await store.read()).groups[group]||{};
    if(!pinnedQuizRank(g))return Object.values(g.scores||{}).map(s=>({...s,points:Math.max(0,s.points),elo:eloFor(s.points).label})).sort((a,b)=>b.points-a.points||b.wins-a.wins||a.name.localeCompare(b.name)).slice(0,10);
    return presentedQuizRanking(g,rankedQuizScores(g.scores)).slice(0,11).map(({actor,...score})=>({...score,points:Math.max(0,score.points),elo:eloFor(score.points).label}));
}
export async function stopQuiz(group){return store.update(s=>{const r=groupState(s,group).round;if(!r||r.status!=='open')throw new InputError('Não há rodada aberta.');r.status='cancelled';});}
export async function runCommunityTimers({now=Date.now(),send=sendMessage}={}){
    let snapshot=await store.read();
    if(Object.values(snapshot.groups).some(g=>Object.values(g.quizDaily?.donations||{}).some(d=>d.expiresAt<=now))){
        await store.update(s=>{for(const g of Object.values(s.groups))expireQuizDonations(g,now);});snapshot=await store.read();
    }
    const date=brazilDate(now);const instance=process.env.EVOLUTION_INSTANCE||'general';
    for(const [group,existing]of Object.entries(snapshot.groups)){
        if(existing.round?.timed&&await groupAllows(group,'quiz')){
            scheduleQuizEnd(group,existing.round);
            const settled=await settleTimedQuiz(group,now);
            const ready=settled||existing.round;
            if(ready.resultDelivery==='pending'){
                const claimed=await claimTimedResult(group,ready.id);
                if(claimed){
                    try{
                        for(const part of resultParts(claimed.resultText))await send(instance,group,part,[],{direct:true});
                        await finishTimedResult(group,ready.id,'sent');
                    }catch{await finishTimedResult(group,ready.id,'uncertain');await recordEvent('error','Resultado do quiz com entrega incerta; consulte !quiz resultado.');}
                    if(send===sendMessage)try{await sendQuizNextMenu(instance,group,ready.id);}catch{await recordEvent('error','Falha na enquete após resultado do quiz.');}
                }
            }
        }
        if(!existing.round?.timed&&existing.round?.status==='open'&&existing.round.expiresAt<=now&&await groupAllows(group,'quiz')){
            const expired=await store.update(s=>{const r=groupState(s,group).round;if(!r||r.status!=='open'||r.expiresAt>now)return null;r.status='expired';return r;});
            if(expired)try{await send(instance,group,expired.star?`💨 *A Estrela da Sorte se apagou...*\nNinguém acertou a tempo.\nResposta: ${'ABCD'[expired.answer]}) ${expired.options[expired.answer]}\n💡 ${explanationText(expired)}`:`⏰ Tempo do quiz encerrado!\nResposta: ${'ABCD'[expired.answer]}) ${expired.options[expired.answer]}\n💡 ${explanationText(expired)}\nEnvie !quiz para outra pergunta.`);}catch(error){await recordEvent('error','Falha ao anunciar encerramento do quiz.');}
        }
        if(date.hour<9||!(await groupAllows(group,'aniversario')))continue;
        for(const [actor,birthday]of Object.entries(existing.birthdays||{})){
            if(!birthdayMatches(birthday,date))continue;
            const key=`${date.year}:${actor}`;
            if(existing.birthdayDelivery?.[key])continue;
            const claimed=await store.update(s=>{const g=groupState(s,group);if(g.birthdayDelivery[key])return false;g.birthdayDelivery[key]={state:'sending',at:now};return true;});
            if(!claimed)continue;
            try{
                const tag=birthday.jid.split('@')[0].split(':')[0];
                await send(instance,group,`🎂 Hoje é aniversário de ${birthday.name}!\nParabéns, @${tag}! 🎉 Que seu dia seja especial!`,[birthday.jid]);
                await store.update(s=>{groupState(s,group).birthdayDelivery[key]={state:'sent',at:now};});
            }catch(error){await store.update(s=>{groupState(s,group).birthdayDelivery[key]={state:'uncertain',at:now};});await recordEvent('error','Falha no aviso de aniversário; entrega exige revisão.');}
        }
    }
    await runLearningTimers({now,send,instance});
}

export async function recoverCommunityTimers(){
    const uncertain=await recoverTimedQuizzes();
    if(uncertain)await recordEvent('error',`${uncertain} resultado(s) de quiz com entrega incerta após reinício; use !quiz resultado.`);
    const count=await store.update(s=>{let count=0;for(const group of Object.values(s.groups)){ensureQuizQuestionHistory(group);migrateLegacyQuizDonations(group);for(const delivery of Object.values(group.birthdayDelivery||{}))if(delivery.state==='sending'){delivery.state='uncertain';count++;}}return count;});
    if(count)await recordEvent('error',`${count} aviso(s) de aniversário estavam em envio no reinício. Confira a entrega antes de reenviar.`);
    return count;
}
export function startCommunityTimers(){
    installQuizScheduler(()=>runCommunityTimers());
    const fail=error=>console.error('Temporizadores dos grupos:',error);
    serialWork(async()=>{await recoverCommunityTimers();await runCommunityTimers();}).catch(fail);
    const timer=setInterval(()=>serialWork(()=>runCommunityTimers()).catch(fail),5000);timer.unref();return timer;
}
