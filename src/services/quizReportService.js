import {pinnedQuizRank} from './quizPinnedRank.js';
import {formatQuizExpiry} from './quizExpiryText.js';
import {communityStore,InputError} from './communityStore.js';
import {getGroupMetadata} from './evolutionApi.js';
import {normalizedJid} from './messageIdentityService.js';
import {bindQuizWallet,quizWallet} from './quizWalletService.js';
import {brazilDay} from './learningService.js';
import {accuracyPenalty} from './quizScoring.js';

const safeName=value=>String(value||'').replace(/[\r\n*_~`@]/g,'').trim().slice(0,45);
export function buildQuizReport(g={},data,now=Date.now()) {
    const group=Array.isArray(data)?data[0]:data;
    const participants=group?.participants||group?.data?.participants;
    if(!Array.isArray(participants))throw new InputError('Não consegui consultar os participantes deste grupo agora. Tente novamente.');
    const members=new Map(),byAlias=new Map();
    for(const p of participants){
        const aliases=[...new Set([p.jid,p.id,p.phoneNumber,p.lid].map(normalizedJid).filter(Boolean))];
        if(!aliases.length)continue;
        const key=aliases.find(id=>id.endsWith('@s.whatsapp.net'))||aliases[0];
        const row=members.get(key)||{key,aliases:new Set(),name:safeName(p.name||p.pushName||p.notify)};
        for(const alias of aliases){row.aliases.add(alias);byAlias.set(alias,row);}
        members.set(key,row);
    }
    // Somente vínculos verificados já persistidos; nomes/textos nunca vinculam identidades.
    for(const links of [g.quizDaily?.extraAliases,g.achievementAliases])for(const [alias,target] of Object.entries(links||{})){
        const left=byAlias.get(alias),right=byAlias.get(target),row=left||right;
        if(!row||left&&right&&left!==right)continue;
        for(const id of [alias,target])if(id==='owner'||normalizedJid(id)){row.aliases.add(id);byAlias.set(id,row);}
    }
    const pin=pinnedQuizRank(g),pinnedMember=pin?members.get(`${pin.phone}@s.whatsapp.net`):null;
    if(pinnedMember)for(const alias of pin.aliases){
        const other=byAlias.get(alias);if(other&&other!==pinnedMember)continue;
        pinnedMember.aliases.add(alias);byAlias.set(alias,pinnedMember);
    }
    const copy=structuredClone(g),today=brazilDay(now);
    const daily=g.quizDaily?.date===today?structuredClone(g.quizDaily):{date:today,counts:{}};
    daily.extraAliases={};copy.quizDaily=daily;copy.scores ||= {};
    const rows=[];
    for(const member of members.values()){
        const aliases=[member.key,...[...member.aliases].filter(id=>id!==member.key)];
        bindQuizWallet(copy,aliases,now);
        const wallet=quizWallet(copy,member.key,now);
        const stats=aliases.map(id=>g.stats?.[id]).filter(Boolean);
        const attempts=stats.reduce((n,s)=>n+(s.attempts||0),0),correct=stats.reduce((n,s)=>n+(s.correct||0),0);
        const score=aliases.map(id=>g.scores?.[id]).find(s=>s?.name);
        const name=safeName(stats.find(s=>s.name)?.name||score?.name||member.name)||`Contato ${member.key.split('@')[0]}`;
        rows.push({key:member.key,name,...(member===pinnedMember?{position:0}:{}),available:wallet.available,used:wallet.used,spent:wallet.spent,extras:wallet.extras,donated:wallet.donated,donationExpiresAt:wallet.donationExpiresAt,
            dailyLimit:wallet.dailyLimit,bonus:wallet.bonus,unlimited:wallet.unlimited,attempts,correct,
            accuracy:attempts?correct/attempts:0,penaltyExtra:accuracyPenalty(correct,attempts)});
    }
    return {name:safeName(group.subject||group.name)||'Este grupo',date:today,asOf:now,dailyExpiresAt:rows.length?quizWallet(copy,rows[0].key,now).dailyExpiresAt:null,rows};
}
export async function groupQuizReport(group,instance,now=Date.now()) {
    const [state,data]=await Promise.all([communityStore.read(),getGroupMetadata(instance,group)]);
    return buildQuizReport(state.groups[group]||{},data,now);
}
export function reportPage(rows,rawPage,pageSize=10){
    if(rawPage!==undefined&&!/^[1-9]\d*$/.test(rawPage))throw new InputError('Informe uma página válida, por exemplo: !usos 2 ou !precisao 2.');
    const page=Number(rawPage||1),pages=Math.max(1,Math.ceil(rows.length/pageSize));
    if(!Number.isSafeInteger(page)||page>pages)throw new InputError(`Essa página não existe. Há ${pages} página(s).`);
    return {page,pages,offset:(page-1)*pageSize,rows:rows.slice((page-1)*pageSize,page*pageSize),total:rows.length};
}
export function formatUsageReport(report,rawPage){
    const sorted=[...report.rows].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR')||a.key.localeCompare(b.key));
    const p=reportPage(sorted,rawPage);
    if(!p.total)return '📊 Nenhum participante identificado para consultar os usos neste grupo.';
    const lines=p.rows.map(r=>{
        const base=`${r.unlimited?'👑':r.bonus?'🛡️':'👤'} *${r.name}*\n${r.unlimited?`♾️ Disponíveis: ilimitados • 🧠 Abertos hoje: ${r.used}`:`🎯 Disponíveis: *${r.available}* • 🧠 Abertos hoje: ${r.used}\n📦 Cota: ${r.dailyLimit}${r.bonus?' (elo +20)':''} • 🎁 Extras: ${r.extras} • 🎮 Cota gasta em jogos: ${r.spent}`}`;
        const donated=r.donated||0,other=r.extras-donated,asOf=report.asOf??Date.now();
        return base+(donated?`\n⏳ ${donated} doados • ${formatQuizExpiry(r.donationExpiresAt,asOf)}`:'')+(other>0&&report.dailyExpiresAt?`\n⏳ ${other} extras diários • ${formatQuizExpiry(report.dailyExpiresAt,asOf)}`:'');
    });
    return `📊 *USOS DE QUIZ DO GRUPO*\n🏠 ${report.name} • ${report.date.split('-').reverse().join('/')}\n━━━━━━━━━━━━━━━━━━\n\n${lines.join('\n\n')}\n\n📄 Página ${p.page}/${p.pages} • ${p.total} participantes\n${p.page<p.pages?`➡️ !usos ${p.page+1}\n`:''}🕛 Cotas renovam à meia-noite de Brasília.\n📌 Só este grupo. Consultar não gasta usos; valores consideram jogos, extras e !zerar.`;
}
export function formatAccuracyReport(report,rawPage){
    const eligible=report.rows.filter(r=>r.attempts>0),pinned=eligible.filter(r=>r.position===0);
    const sorted=eligible.filter(r=>r.position!==0).sort((a,b)=>b.accuracy-a.accuracy||b.attempts-a.attempts||b.correct-a.correct||a.name.localeCompare(b.name,'pt-BR')||a.key.localeCompare(b.key));
    const p=reportPage(sorted,rawPage);
    if(!p.total&&!pinned.length)return '🎯 Ainda não há respostas registradas para o ranking de precisão deste grupo.';
    const format=(r,prefix)=>`${prefix} *${r.name}* — *${(r.accuracy*100).toLocaleString('pt-BR',{maximumFractionDigits:2})}%*\n✅ ${r.correct}/${r.attempts} acertos • ❌ ${r.attempts-r.correct} erros${r.penaltyExtra?` • ⚠️ +${r.penaltyExtra} no próximo erro`:''}`;
    const lines=[...pinned.map(r=>format(r,'👑 0.')),...p.rows.map((r,i)=>format(r,['🥇','🥈','🥉'][p.offset+i]||`${p.offset+i+1}.`))];
    return `🎯 *RANKING DE PRECISÃO*\n🏠 ${report.name}\n━━━━━━━━━━━━━━━━━━\n\n${lines.join('\n\n')}\n\n📄 Página ${p.page}/${p.pages} • ${p.total+pinned.length} participantes com respostas\n${p.page<p.pages?`➡️ !precisao ${p.page+1}\n`:''}⚖️ Maior precisão; empate: mais respostas.\n📌 Pelo menos uma resposta registrada. Quiz e desafios deste grupo; treino não conta. Atualiza após a apuração.`;
}
