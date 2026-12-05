import {eloFor} from './quizScoring.js';
import {quizExtraKey,quizExtras,InputError,messageActor} from './communityStore.js';
import {messageIdentity} from './messageIdentityService.js';
import {quizActorPolicy} from './quizAccessService.js';

export const QUIZ_DONATION_IDLE_MS=10*60*1000;
export const quizDailyDeadline=now=>(Math.floor((now-3*3600000)/86400000)+1)*86400000+3*3600000;
export const quizDonationDeadline=now=>Math.min(now+QUIZ_DONATION_IDLE_MS,quizDailyDeadline(now));
// Migrar uma vez os extras anteriores à regra, somente onde não há histórico de jogos.
export function migrateLegacyQuizDonations(g,now=Date.now()){
    if(g.quizLegacyDonationMigrationVersion===1)return 0;
    g.quizLegacyDonationMigrationVersion=1;
    const d=g.quizDaily,today=new Date(now-3*3600000).toISOString().slice(0,10);
    if(!d||d.date!==today||g.quizGameReceipts?.length)return 0;
    expireQuizDonations(g,now);let migrated=0;
    for(const [key,amount] of Object.entries(d.extras||{})){
        const prior=d.donations?.[key],untracked=amount-(prior?.amount||0);
        if(untracked<=0)continue;
        d.donations ||= {};
        d.donations[key]={amount,expiresAt:quizDonationDeadline(now)};
        migrated+=untracked;
    }
    return migrated;
}
export function expireQuizDonations(g,now=Date.now()){
    const d=g.quizDaily;if(!d)return 0;
    let expired=0;
    for(const [key,donation] of Object.entries(d.donations||{}))if(donation.expiresAt<=now){
        const amount=Math.min(d.extras?.[key]||0,donation.amount||0);
        if(d.extras)d.extras[key]=Math.max(0,(d.extras[key]||0)-amount);
        expired+=amount;delete d.donations[key];
    }
    return expired;
}
// Chamadores fazem alterações dentro de communityStore.update (relatórios usam cópia).
export function bindQuizWallet(g,actors,now=Date.now()){
    expireQuizDonations(g,now);
    const d=g.quizDaily;d.extras ||= {};d.extraAliases ||= {};d.gameSpent ||= {};d.donations ||= {};d.donationOpenings ||= {};
    const keys=[...new Set(actors.map(actor=>quizExtraKey(d,actor)))],key=keys[0];
    const counts=keys.reduce((n,k)=>n+(d.counts[k]||0),0);
    const extras=keys.reduce((n,k)=>n+(d.extras[k]||0),0);
    const spent=keys.reduce((n,k)=>n+(d.gameSpent[k]||0),0);
    const donationOpenings=keys.reduce((n,k)=>n+(d.donationOpenings[k]||0),0);
    const donations=keys.map(k=>d.donations[k]).filter(Boolean);
    for(const old of keys){delete d.counts[old];delete d.extras[old];delete d.gameSpent[old];delete d.donations[old];delete d.donationOpenings[old];}
    for(const alias of Object.keys(d.extraAliases))if(keys.includes(d.extraAliases[alias]))d.extraAliases[alias]=key;
    for(const actor of actors)d.extraAliases[actor]=key;
    d.counts[key]=counts;d.extras[key]=extras;d.gameSpent[key]=spent;d.donationOpenings[key]=donationOpenings;
    if(donations.length)d.donations[key]={amount:donations.reduce((n,v)=>n+v.amount,0),expiresAt:Math.max(...donations.map(v=>v.expiresAt))};
    return key;
}
export function quizWallet(g,actor,now=Date.now()){
    const d=g.quizDaily,key=quizExtraKey(d,actor);
    const aliases=[actor,key,...Object.keys(d?.extraAliases||{}).filter(a=>d.extraAliases[a]===key)];
    const elo=eloFor(Math.max(0,...aliases.map(a=>g.scores[a]?.points||0)));
    const used=d?.counts?.[key]||0,spent=d?.gameSpent?.[key]||0,donationOpenings=d?.donationOpenings?.[key]||0;
    const {unlimited,bonus}=quizActorPolicy(aliases),dailyLimit=elo.dailyLimit+bonus;
    const donation=d?.donations?.[key],rawExtras=quizExtras(d,actor);
    const expired=donation&&donation.expiresAt<=now?Math.min(rawExtras,donation.amount):0;
    const extras=rawExtras-expired,donated=donation&&donation.expiresAt>now?Math.min(extras,donation.amount):0;
    const normal=Math.max(0,dailyLimit-used+donationOpenings-spent);
    const available=unlimited?Infinity:bonus?Math.min(normal+extras,Math.max(0,dailyLimit-used)):normal+extras;
    return {key,elo,used,spent,normal,extras,donated,donationExpiresAt:donated?donation.expiresAt:null,dailyExpiresAt:quizDailyDeadline(now),available,unlimited,bonus,dailyLimit};
}
export function bindMessageQuizWallet(g,message,now=Date.now()) {
    const identity=messageIdentity(message),actor=messageActor(message);
    const actors=identity.phone?[`${identity.phone}@s.whatsapp.net`,...(identity.enriched&&identity.matched?identity.jids||[]:[]),actor]:[actor];
    return bindQuizWallet(g,[...new Set(actors)],now);
}
export function consumeDonatedQuiz(g,actor,now=Date.now()){
    expireQuizDonations(g,now);const w=quizWallet(g,actor,now);
    if(!w.donated)return false;
    const d=g.quizDaily,donation=d.donations[w.key];
    d.extras[w.key]--;donation.amount--;
    d.donationOpenings ||= {};d.donationOpenings[w.key]=(d.donationOpenings[w.key]||0)+1;
    if(donation.amount)donation.expiresAt=quizDonationDeadline(now);else delete d.donations[w.key];
    return true;
}
export const quizBalanceText=wallet=>wallet.unlimited?'ilimitado':String(wallet.available);
export function debitQuizUses(g,actor,amount,now=Date.now()){
    expireQuizDonations(g,now);const w=quizWallet(g,actor,now),d=g.quizDaily;
    if(!Number.isSafeInteger(amount)||amount<1||w.available<amount)throw new InputError(`Saldo insuficiente: ${w.available} uso(s) de quiz disponível(is).`);
    if(w.unlimited)return;
    const extraDebit=Math.min(w.extras,amount);d.extras ||= {};d.gameSpent ||= {};
    const donation=d.donations?.[w.key];
    if(donation){donation.amount-=Math.min(donation.amount,extraDebit);if(!donation.amount)delete d.donations[w.key];}
    d.extras[w.key]=w.extras-extraDebit;d.gameSpent[w.key]=(d.gameSpent[w.key]||0)+amount-extraDebit;
}
export function creditQuizUses(g,actor,amount){
    if(!Number.isSafeInteger(amount)||amount<1)throw new InputError('Crédito inválido.');
    const key=quizExtraKey(g.quizDaily,actor);g.quizDaily.extras ||= {};
    g.quizDaily.extras[key]=(g.quizDaily.extras[key]||0)+amount;
}
