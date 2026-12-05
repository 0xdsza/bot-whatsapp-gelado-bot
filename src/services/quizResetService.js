import {communityStore,groupState,InputError} from './communityStore.js';
import {isOwner} from './permissions.js';
import {prepareMessageIdentity} from './messageIdentityService.js';
import {brazilDay} from './learningService.js';

export async function resetDailyQuizUses(message,instance,now=Date.now()) {
    if(!isOwner(message))try{await prepareMessageIdentity(message,instance);}catch{}
    if(!isOwner(message))throw new InputError('🔒 Só o superadmin pode usar !zerar.');
    const group=message.key?.remoteJid;
    if(!group?.endsWith('@g.us')||!message.key.id)throw new InputError('Use !zerar dentro de um grupo.');
    return communityStore.update(s=>{
        const g=groupState(s,group),date=brazilDay(now);
        if(g.quizDaily?.date!==date)g.quizDaily={date,counts:{}};
        const daily=g.quizDaily,id=`${instance}:${message.key.id}`;
        daily.resetReceipts ||= [];
        if(daily.resetReceipts.includes(id))return false;
        daily.counts={};daily.gameSpent={};daily.donationOpenings={};
        daily.resetReceipts.push(id);daily.resetReceipts=daily.resetReceipts.slice(-1000);
        return true;
    });
}
