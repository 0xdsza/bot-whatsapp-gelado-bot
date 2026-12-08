import {communityStore} from './communityStore.js';
import {recordQuizPollVote,recordCommandAttempt} from './imageRankService.js';
import {isOwner} from './permissions.js';
import {messageIdentity,prepareMessageIdentity} from './messageIdentityService.js';

// Chamado apenas após reconhecer um voto válido e reservar seu ID de mensagem.
export async function observeQuizVote(message,instance,letter,now=Date.now()){
    const group=message.key?.remoteJid,pollId=message.quizPollId;
    if(!pollId||!message.key?.id||!group||!/^([A-D])$/.test(letter))return null;
    const round=(await communityStore.read()).groups[group]?.round;
    const at=Number.isFinite(message.receivedAt)?message.receivedAt:now;
    if(round?.status!=='open'||round.poll?.id!==pollId||
        Number.isFinite(round.expiresAt)&&round.expiresAt<=at||
        Number.isFinite(round.openedAt)&&at<round.openedAt)return null;
    let identity=messageIdentity(message);
    try{identity=await prepareMessageIdentity(message,instance,{enrich:true});}catch{}
    if(isOwner(message)||!identity.phone)return null;
    return recordQuizPollVote({group,pollId,phone:identity.phone,aliases:identity.aliases,letter,eventId:message.key.id,now});
}

export async function observeCommandAttempt(message,instance,now=Date.now()){
    let identity=messageIdentity(message);
    try{identity=await prepareMessageIdentity(message,instance,{enrich:true});}catch{}
    if(isOwner(message)||!identity.phone)return null;
    return recordCommandAttempt({group:message.key?.remoteJid,phone:identity.phone,aliases:identity.aliases,eventId:message.key?.id,now});
}
