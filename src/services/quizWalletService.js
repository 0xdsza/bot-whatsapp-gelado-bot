import {eloFor} from './quizScoring.js';
import {quizExtraKey,quizExtras,InputError} from './communityStore.js';
import {messageActor} from './communityStore.js';
import {messageIdentity} from './messageIdentityService.js';
import {quizActorPolicy} from './quizAccessService.js';

// Chamadores fazem toda leitura/alteração dentro de communityStore.update.
export function bindQuizWallet(g,actors){
    const d=g.quizDaily;d.extras ||= {};d.extraAliases ||= {};d.gameSpent ||= {};
    const keys=[...new Set(actors.map(actor=>quizExtraKey(d,actor)))],key=keys[0];
    const counts=keys.reduce((n,k)=>n+(d.counts[k]||0),0);
    const extras=keys.reduce((n,k)=>n+(d.extras[k]||0),0);
    const spent=keys.reduce((n,k)=>n+(d.gameSpent[k]||0),0);
    for(const old of keys){delete d.counts[old];delete d.extras[old];delete d.gameSpent[old];}
    for(const alias of Object.keys(d.extraAliases))if(keys.includes(d.extraAliases[alias]))d.extraAliases[alias]=key;
    for(const actor of actors)d.extraAliases[actor]=key;
    d.counts[key]=counts;d.extras[key]=extras;d.gameSpent[key]=spent;
    return key;
}
export function quizWallet(g,actor){
    const d=g.quizDaily,key=quizExtraKey(d,actor);
    const aliases=[actor,key,...Object.keys(d?.extraAliases||{}).filter(a=>d.extraAliases[a]===key)];
    const elo=eloFor(Math.max(0,...aliases.map(a=>g.scores[a]?.points||0)));
    const used=d?.counts?.[key]||0,spent=d?.gameSpent?.[key]||0;
    const {unlimited,bonus}=quizActorPolicy(aliases),dailyLimit=elo.dailyLimit+bonus;
    const normal=Math.max(0,dailyLimit-used-spent),extras=quizExtras(d,actor);
    const available=unlimited?Infinity:bonus?Math.min(normal+extras,Math.max(0,dailyLimit-used)):normal+extras;
    return {key,elo,used,spent,normal,extras,available,unlimited,bonus,dailyLimit};
}
export function bindMessageQuizWallet(g,message) {
    const identity=messageIdentity(message),actor=messageActor(message);
    const actors=identity.phone?[`${identity.phone}@s.whatsapp.net`,...(identity.enriched&&identity.matched?identity.jids||[]:[]),actor]:[actor];
    return bindQuizWallet(g,[...new Set(actors)]);
}
export const quizBalanceText=wallet=>wallet.unlimited?'ilimitado':String(wallet.available);
export function debitQuizUses(g,actor,amount){
    const w=quizWallet(g,actor),d=g.quizDaily;
    if(!Number.isSafeInteger(amount)||amount<1||w.available<amount)throw new InputError(`Saldo insuficiente: ${w.available} uso(s) de quiz disponível(is).`);
    if(w.unlimited)return;
    const extraDebit=Math.min(w.extras,amount);d.extras ||= {};d.gameSpent ||= {};
    d.extras[w.key]=w.extras-extraDebit;d.gameSpent[w.key]=(d.gameSpent[w.key]||0)+amount-extraDebit;
}
export function creditQuizUses(g,actor,amount){
    if(!Number.isSafeInteger(amount)||amount<1)throw new InputError('Crédito inválido.');
    const key=quizExtraKey(g.quizDaily,actor);g.quizDaily.extras ||= {};
    g.quizDaily.extras[key]=(g.quizDaily.extras[key]||0)+amount;
}
