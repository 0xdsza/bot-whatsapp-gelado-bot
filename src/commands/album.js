import {sendReply,sendMessage} from '../services/evolutionApi.js';
import {InputError,messageMentions} from '../services/communityService.js';
import {getAlbum,viewAlbumCard,proposeTrade,acceptTrade,cancelTrade} from '../services/imageRankService.js';
import {whatsappNumber,resolveDuelNumbers} from '../services/duelIdentityService.js';
const safe=fn=>async(m,i,args=[])=>{try{await fn(m,i,args);}catch(e){if(e instanceof InputError)await sendReply(i,m.key.remoteJid,e.message,m.key.id);else throw e;}};
const actor=m=>{const id=m.key.participant||m.participant;if(!id)throw new InputError('Não consegui identificar seu contato.');return id;};
export const albumCommand=safe(async(m,i,args)=>{
    const group=m.key.remoteJid;const [user]=await resolveDuelNumbers(group,actor(m));
    if(args[0]==='ver'){await viewAlbumCard(i,group,user,args[1]);return;}
    const album=await getAlbum(user,args[0]===undefined?1:Number(args[0]),group);
    const text=`🎴 *Seu álbum deste grupo*\n${album.distinct}/${album.deck} cartas diferentes • ${album.total} exemplares\n\n`+(album.cards.length?album.cards.map(c=>`${c.id.slice(0,8)} • ${c.name} • ${c.rarity} ×${c.quantity}`).join('\n'):album.total?'Nenhuma carta nesta página. Use !album para voltar.':'Peça !random para começar sua coleção.')+`\n\nPágina ${album.page}/${album.pages} • !album 2\n!album ver ID • !trocar @pessoa SEU_ID ID_DELA\nCartas recebidas por !random passam a entrar no álbum a partir desta atualização.`+(album.pending.length?'\n\n📬 *Propostas pendentes*\n'+album.pending.map(t=>`${t.id.slice(0,8)} • ${t.from===user?'Enviada':'Recebida'}: ${t.give} ↔ ${t.want}`).join('\n')+'\n!trocar aceitar ID • !trocar cancelar ID':'');
    await sendReply(i,group,text,m.key.id);
});
export const tradeCommand=safe(async(m,i,args)=>{
    const group=m.key.remoteJid,user=whatsappNumber(actor(m));let text;
    if(args[0]==='aceitar')text=await acceptTrade(group,user,args[1]);
    else if(args[0]==='cancelar')text=await cancelTrade(group,user,args[1]);
    else{
        const target=messageMentions(m)[0];if(!target||args.length!==3)throw new InputError('Uso: !trocar @pessoa SEU_ID ID_DELA\nConsulte os IDs em !album. A proposta dura 10 minutos e só transfere cartas ao ser aceita.');
        const t=await proposeTrade(group,user,whatsappNumber(target),args[1],args[2]);
        await sendMessage(i,group,`🔄 @${whatsappNumber(target)}, proposta de troca!\nOferece: ${t.give}\nRecebe de você: ${t.want}\n\n!trocar aceitar ${t.id.slice(0,8)}\n!trocar cancelar ${t.id.slice(0,8)}\nExpira em 10 minutos.`,[target]);return;
    }
    await sendReply(i,group,text,m.key.id);
});
