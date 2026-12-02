import {groupAllows} from '../services/operationsService.js';
import {sendMessage} from '../services/evolutionApi.js';
import {resolveGroupIdentity} from '../services/messageIdentityService.js';
import {messageMentions,InputError} from '../services/communityService.js';
import {communityStore} from '../services/communityStore.js';
import {checkBan} from '../services/imageRankService.js';
import {quizSoloGames,quizDuelGames,playQuizSolo,startQuizDuel,finishQuizDuel} from '../services/quizGamesService.js';
export const handlesQuizGame=(game,args)=> (quizSoloGames.has(game)||quizDuelGames.has(game))&&args.some(v=>v.toLowerCase()==='quiz');
async function identity(group,jid,instance){
    let target;try{target=await resolveGroupIdentity(group,jid,instance,{refresh:true});}catch{throw new InputError('Não consegui conferir os participantes. Tente novamente.');}
    if(!target.matched)throw new InputError('O participante precisa estar neste grupo.');
    if(await checkBan([target.phone,...target.aliases]))throw new InputError('Um dos participantes está banido do bot.');
    return [`${target.phone}@s.whatsapp.net`,...target.jids.filter(v=>v!==`${target.phone}@s.whatsapp.net`)];
}
export async function quizGameCommand(message,instance,args,game){
    const group=message.key.remoteJid;
    try{
        if(!(await groupAllows(group,'quiz')))throw new InputError('O quiz está desativado neste grupo.');
        const tokens=args.map(v=>v.toLowerCase()),index=tokens.indexOf('quiz');
        if(tokens.lastIndexOf('quiz')!==index)throw new InputError('Informe quiz uma única vez.');
        const before=tokens.slice(0,index),after=tokens.slice(index+1);
        const actor=await identity(group,message.key.participant||message.participant,instance);
        if(message.key.fromMe)actor.push('owner');
        const id=`${instance}:${message.key.id}:${game}`;
        if(!message.key.id)throw new InputError('Mensagem sem identificador. Tente novamente.');
        let text;
        if(quizDuelGames.has(game)&&['aceitar','cancelar'].includes(before[0])){
            if(after.length||before.length>(['duel','jokenpo'].includes(game)||before[0]==='cancelar'?1:2))throw new InputError(`Use !${game} ${before[0]}${['duel','jokenpo'].includes(game)||before[0]==='cancelar'?'':' sua-escolha'} quiz`);
            // Reconfere também o autor do convite antes de transferir saldos.
            const pending=(await communityStore.read()).groups[group]?.quizDuel;
            if(pending)await identity(group,pending.actor,instance);
            text=await finishQuizDuel({group,actors:actor,game,choice:before[1],cancel:before[0]==='cancelar',id});
        }else{
            if(after.length>1||after.length&&!/^\d+$/.test(after[0]))throw new InputError('Informe uma aposta inteira de 1 a 20 usos após quiz.');
            const amount=after.length?Number(after[0]):1;
            if(quizDuelGames.has(game)){
                const mentions=messageMentions(message);
                if(mentions.length!==1||before.length!==2)throw new InputError(`Use !${game} @pessoa sua-escolha quiz 1`);
                const target=await identity(group,mentions[0],instance);
                text=await startQuizDuel({group,actors:actor,targetActors:target,game,choice:before[1],amount,id});
            }else{
                const requiresChoice=['adm','dado','dice','caraoucoroa','ppt'].includes(game);
                if(before.length!==(requiresChoice?1:0))throw new InputError(`Use !${game}${requiresChoice?' sua-escolha':''} quiz 1`);
                text=await playQuizSolo({group,actors:actor,game,choice:before[0],amount,id});
            }
        }
        const mentions=[...new Set([...text.matchAll(/@(\d+)/g)].map(m=>`${m[1]}@s.whatsapp.net`))];
        await sendMessage(instance,group,text,mentions);
    }catch(error){if(error instanceof InputError)await sendMessage(instance,group,error.message);else throw error;}
}

export const quizGamesHelp=`🎲 *Jogos valendo usos de quiz*

Contra o bot:
• !dado 4 quiz 1 (ou !dice 4 quiz 1): acerto +5, erro −1, por uso apostado.
• !caraoucoroa cara quiz 1: acerto +1, erro −1.
• !ppt pedra quiz 1: vitória +1, derrota −1, empate 0.
• !adm 42 quiz 1: escolhe 1–100; acerto +99, erro −1 (sem cargo de administrador).
• !slot quiz 1: três símbolos iguais +5, par +1, diferentes −1.
• !roleta quiz 1 (ou !roulette), !caixa quiz 1, !raspadinha quiz 1, !tesouro quiz 1, !meteoro quiz 1.
Nos sorteios: 45% perde 1×, 25% devolve a aposta, 25% ganha 1× e 5% ganha 3× (5× em tesouro/meteoro).

Entre participantes:
• !duel @pessoa cara quiz 2 → !duel aceitar quiz
• !dueldado @pessoa 4 quiz 2 → !dueldado aceitar 2 quiz
• !jokenpo @pessoa pedra quiz 2 → !jokenpo aceitar quiz
• !parimpar @pessoa par quiz 2 → !parimpar aceitar impar quiz
No jokenpô, a mão de quem aceita é sorteada para evitar vantagem por ver a escolha do outro no grupo. No duelo do dado, se não sair nenhum dos números, a aposta é devolvida.
• Cancelar: !jokenpo cancelar quiz (use o nome do jogo).

Aposta: 1–20 usos, padrão 1. Os valores de ganho são lucros líquidos. É preciso ter toda a aposta disponível antes de jogar.
Duelo expira em 5 minutos e confere o saldo dos dois ao aceitar. Sem saldo ou em caso de empate, não transfere.
Usa a cota diária e os extras do grupo; perdas gastam extras primeiro, ganhos viram extras. Saldo renova à meia-noite de Brasília. Consulte !perfil.
Sem a palavra quiz, os jogos continuam no modo de sempre.`;
export async function quizGamesHelpCommand(message,instance){await sendMessage(instance,message.key.remoteJid,quizGamesHelp);}
