import {InputError} from './communityStore.js';
export const VOTE_BAN_REQUIRED=6;
export const VOTE_BAN_WINDOW_MS=2*60*1000;
export const VOTE_BAN_TARGET_MS=30*60*1000;
export const VOTE_BAN_CREATOR_MS=10*60*1000;
export const VOTE_BAN_OPTIONS=['✅ Sim, banir','❌ Não banir'];

// Executado dentro da transação serializada do banco de moderação.
function timedBan(db,person,duration,reason,now){
    const aliases=new Set([person.phone,...person.aliases]);
    const matching=Object.entries(db.bannedUsers).filter(([key,ban])=>aliases.has(key)||ban.aliases?.some(id=>aliases.has(id)));
    for(const [,ban] of matching)for(const id of ban.aliases||[])aliases.add(id);
    const until=now+duration;
    const stronger=matching.map(([,ban])=>ban).find(ban=>!ban.until||ban.until>=until);
    if(stronger)return {ban:stronger,retained:true};
    for(const [key] of matching)delete db.bannedUsers[key];
    const ban=db.bannedUsers[person.phone]={aliases:[...aliases],reason,until};
    return {ban,retained:false};
}
function settle(db,round,now){
    const yes=Object.values(round.votes).filter(v=>v==='yes').length;
    const approved=yes>=VOTE_BAN_REQUIRED;
    let penalty=null;
    if(approved)penalty={person:round.target,duration:VOTE_BAN_TARGET_MS,reason:'Voteban aprovado com 6 votos positivos (30 minutos).'};
    else if(!round.adminExempt)penalty={person:round.creator,duration:VOTE_BAN_CREATOR_MS,reason:'Voteban não atingiu 6 votos positivos (10 minutos).'};
    round.status='closed';round.approved=approved;round.closedAt=now;round.yes=yes;
    if(penalty){const {ban,retained}=timedBan(db,penalty.person,penalty.duration,penalty.reason,now);round.penalty={phone:penalty.person.phone,until:ban.until,duration:penalty.duration,retained};}
    round.delivery='pending';
}
export function applyVoteBanAction(db,action,payload,now=Date.now()){
    const rounds=db.voteBans||{};
    const round=rounds[payload.id];
    const result=(value,changed=false)=>({value,changed});
    if(action==='prepare'){
        if(Object.values(rounds).some(r=>r.group===payload.group&&['preparing','open'].includes(r.status)))throw new InputError('Já existe um voteban aberto neste grupo. Aguarde o resultado.');
        db.voteBans ||= {};
        const created={...payload,status:'preparing',createdAt:now,votes:{}};
        db.voteBans[created.id]=created;return result(created,true);
    }
    if(action==='activate'){
        if(round?.status!=='preparing'||!payload.pollId)return result(false);
        round.status='open';round.pollId=payload.pollId;round.openedAt=now;round.expiresAt=now+VOTE_BAN_WINDOW_MS;
        return result(round,true);
    }
    if(action==='cancel'){
        if(round?.status!=='preparing')return result(false);
        round.status='cancelled';round.closedAt=now;return result(true,true);
    }
    if(action==='poll')return result(Object.values(rounds).find(r=>r.group===payload.group&&r.pollId===payload.pollId&&r.status==='open')||null);
    if(action==='vote'){
        if(round?.status!=='open'||round.pollId!==payload.pollId||round.group!==payload.group)return result(false);
        const at=Number.isFinite(payload.at)&&payload.at<=now?payload.at:now;
        if(at>=round.expiresAt){settle(db,round,now);return result(false,true);}
        if(at<round.openedAt||!['yes','no'].includes(payload.choice)||!/^\d+$/.test(payload.phone)||Object.hasOwn(round.votes,payload.phone))return result(false);
        round.votes[payload.phone]=payload.choice;
        if(Object.values(round.votes).filter(v=>v==='yes').length>=VOTE_BAN_REQUIRED)settle(db,round,now);
        return result(true,true);
    }
    if(action==='due'){
        let changed=false;
        for(const r of Object.values(rounds))if(r.status==='open'&&now>=r.expiresAt){settle(db,r,now);changed=true;}
        return result(Object.values(rounds).filter(r=>r.delivery==='pending'),changed);
    }
    if(action==='claim'){
        if(round?.delivery!=='pending')return result(null);
        round.delivery='sending';return result(round,true);
    }
    if(action==='delivered'){
        if(round?.delivery!=='sending')return result(false);
        round.delivery=payload.ok?'sent':'uncertain';return result(true,true);
    }
    if(action==='recover'){
        let changed=false;
        for(const r of Object.values(rounds)){
            if(r.status==='preparing'){r.status='cancelled';r.closedAt=now;changed=true;}
            if(r.delivery==='sending'){r.delivery='uncertain';changed=true;}
        }
        return result(true,changed);
    }
    throw new Error('Operação de voteban inválida.');
}
