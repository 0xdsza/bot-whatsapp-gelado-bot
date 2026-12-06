import {communityStore,groupState,InputError} from './communityStore.js';
import {isOwner} from './permissions.js';
import {prepareMessageIdentity} from './messageIdentityService.js';
import {snapshotQuizRanking} from './quizScoreHistory.js';
import {monthKey,closeSeasons} from './learningService.js';

export async function resetGroupQuizScores(message,instance,now=Date.now()){
    if(!isOwner(message))try{await prepareMessageIdentity(message,instance);}catch{}
    if(!isOwner(message))throw new InputError('🔒 Só o superadmin pode usar !resetar.');
    const group=message.key?.remoteJid;
    if(!group?.endsWith('@g.us')||!message.key?.id)throw new InputError('Use !resetar dentro de um grupo.');
    const id=`${instance}:${message.key.id}`;
    return communityStore.update(state=>{
        const g=groupState(state,group);
        g.quizScoreResetReceipts ||= {};
        if(Object.hasOwn(g.quizScoreResetReceipts,id))return {...g.quizScoreResetReceipts[id],alreadyDone:true};
        closeSeasons(g,now);
        const month=monthKey(now),season=g.seasons[month];
        const ranking=snapshotQuizRanking(g.scores);
        const seasonPlayers=Object.keys(season?.scores||{}).length;
        // Um reset sem novos registros não substitui o rank anterior já salvo.
        if(ranking.length||seasonPlayers){
            g.quizScoreResetHistory ||= [];
            g.quizScoreResetHistory.push({id,at:now,ranking,
                aliases:[structuredClone(g.quizDaily?.extraAliases||{}),structuredClone(g.achievementAliases||{})],
                ...(season?{season:{month,...structuredClone(season)}}:{})});
        }
        g.scores={};
        if(season){season.scores={};season.winners=[];season.startedAt=now;delete season.closedAt;}
        let cancelled=0;
        if(g.round?.status==='open'){
            g.round.status='cancelled';g.round.closedAt=now;g.round.cancellationReason='score-reset';cancelled++;
        }
        if(g.round?.resultDelivery==='pending')g.round.resultDelivery='cancelled';
        if(['invited','playing'].includes(g.challenge?.status)){
            g.challenge.status='cancelled';g.challenge.finishedAt=now;g.challenge.cancellationReason='score-reset';cancelled++;
        }
        g.scoreResetAt=now;
        const result={id,at:now,players:ranking.length,seasonPlayers,cancelled,empty:!ranking.length&&!seasonPlayers};
        g.quizScoreResetReceipts[id]=result;
        return result;
    });
}
