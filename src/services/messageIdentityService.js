import {getGroupMetadata} from './evolutionApi.js';
const identities=new WeakMap(),groups=new Map();
export function normalizedJid(value){
    if(typeof value!=='string')return null;
    const match=/^(\d+)(?::\d+)?@(s\.whatsapp\.net|lid)$/.exec(value);
    return match?`${match[1]}@${match[2]}`:null;
}
const number=jid=>jid.split('@')[0];
function directIdentity(message){
    const jid=normalizedJid(message.key?.participant||message.participant||'');
    return {jid,phone:jid?.endsWith('@s.whatsapp.net')?number(jid):null,aliases:jid?[number(jid)]:[],enriched:false};
}
export const messageIdentity=message=>identities.get(message)||directIdentity(message);
async function participants(group,instance,refresh){
    const now=Date.now(),cached=groups.get(group);
    if(!refresh&&cached?.until>now)return cached.rows;
    const data=await getGroupMetadata(instance,group),meta=Array.isArray(data)?data[0]:data;
    const rows=meta?.participants||meta?.data?.participants;
    if(!Array.isArray(rows))throw new Error('Participantes indisponíveis.');
    groups.set(group,{rows,until:now+60000});
    while(groups.size>200)groups.delete(groups.keys().next().value);
    return rows;
}
export async function resolveGroupIdentity(group,jid,instance,{refresh=false}={}){
    const normalized=normalizedJid(jid);if(!normalized)throw new Error('Contato inválido.');
    const rows=await participants(group,instance,refresh);
    const matches=rows.filter(p=>[p.jid,p.id,p.phoneNumber,p.lid].some(value=>normalizedJid(value)===normalized));
    if(matches.length>1)throw new Error('Identidade ambígua.');
    const aliases=[normalized,...matches.flatMap(p=>[p.jid,p.id,p.phoneNumber,p.lid].map(normalizedJid).filter(Boolean))];
    const phones=[...new Set(aliases.filter(v=>v.endsWith('@s.whatsapp.net')).map(number))];
    if(phones.length>1)throw new Error('Identidade ambígua.');
    if(!phones.length)throw new Error('Não consegui identificar o telefone deste contato.');
    return {jid:normalized,phone:phones[0],jids:[...new Set(aliases)],aliases:[...new Set(aliases.map(number))],enriched:true,matched:matches.length===1};
}
export async function prepareMessageIdentity(message,instance,{enrich=false}={}){
    let identity=messageIdentity(message);
    if(identity.enriched||!identity.jid)return identity;
    if(enrich||!identity.phone){
        identity=await resolveGroupIdentity(message.key.remoteJid,identity.jid,instance);identities.set(message,identity);
    }
    return identity;
}
