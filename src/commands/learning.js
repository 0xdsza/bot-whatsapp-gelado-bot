import {sendReply,sendMessage} from '../services/evolutionApi.js';
import {InputError,messageMentions,formatQuestion} from '../services/communityService.js';
import {challengeStatusText,startReview,answerReview,inviteChallenge,acceptChallenge,answerChallenge,cancelChallenge,seasonRanking,seasonHistory} from '../services/learningService.js';
const safe=fn=>async(m,i,args=[])=>{try{await fn(m,i,args);}catch(e){if(e instanceof InputError)await sendReply(i,m.key.remoteJid,e.message,m.key.id);else throw e;}};
export const reviewCommand=safe(async(m,i,args)=>{
    const letter=args[0];let text;
    if(letter){if(!/^[abcd]$/i.test(letter))throw new InputError('Use !revisao ou !revisao A, B, C ou D.');const r=await answerReview(m,letter);text=`${r.correct?'✅ Acertou!':'❌ Resposta incorreta.'}\nResposta: ${r.answer}\n💡 ${r.explanation}\n\nQuestões pendentes: ${r.remaining}. Use !revisao para continuar.\nA revisão não altera a pontuação.`;}
    else{const {round,remaining}=await startReview(m);text='📚 *Sua revisão neste grupo*\n'+formatQuestion(round).replace('*Quiz do grupo*','*Revisão individual*').replaceAll('!quiz','!revisao').split('\n🏆')[0]+`\n${remaining} questão(ões) pendente(s). Treino sem pontos.`;}
    await sendReply(i,m.key.remoteJid,text,m.key.id);
});
export const challengeCommand=safe(async(m,i,args)=>{
    const action=args[0]?.toLowerCase();let text;
    if(action==='status')text=await challengeStatusText(m.key.remoteJid);
    else if(action==='aceitar')text=await acceptChallenge(m);
    else if(action==='cancelar')text=await cancelChallenge(m);
    else if(/^[abcd]$/.test(action||''))text=await answerChallenge(m,action);
    else {const target=messageMentions(m)[0];text=await inviteChallenge(m,target);await sendMessage(i,m.key.remoteJid,text,[target]);return;}
    await sendReply(i,m.key.remoteJid,text,m.key.id);
});
export const seasonCommand=safe(async(m,i,args)=>{
    let text;
    if(args[0]==='historico'){
        const seasons=await seasonHistory(m.key.remoteJid);text=seasons.length?'🏅 *Temporadas concluídas deste grupo*\n\n'+seasons.map(s=>s.month+'\n'+s.winners.map(w=>`${w.medal} ${w.name}: ${w.points} pontos`).join('\n')).join('\n\n'):'Ainda não há temporada encerrada. As medalhas são atribuídas ao fechar o mês de Brasília.';
    }else{
        const r=await seasonRanking(m.key.remoteJid,args[0]);text=`🏆 *Temporada ${r.month} • este grupo*\n\n`+(r.scores.length?r.scores.map((s,n)=>`${n+1}. ${s.name}: ${s.points} pontos (${s.wins} acertos)`).join('\n'):'Sem pontos neste mês.')+'\n\n!temporada historico • !temporada AAAA-MM\nO ranking geral continua em !quiz ranking.';
    }
    await sendReply(i,m.key.remoteJid,text,m.key.id);
});
