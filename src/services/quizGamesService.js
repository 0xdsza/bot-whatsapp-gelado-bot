import {randomInt} from 'node:crypto';
import {recordAchievement} from './achievementService.js';
import {communityStore as store,groupState,InputError} from './communityStore.js';
import {brazilDay} from './learningService.js';
import {bindQuizWallet,quizWallet,debitQuizUses,creditQuizUses,quizBalanceText} from './quizWalletService.js';
export const quizSoloGames=new Set(['adm','dado','dice','caraoucoroa','ppt','roleta','roulette','caixa','raspadinha','tesouro','slot','meteoro']);
export const quizDuelGames=new Set(['duel','dueldado','jokenpo','parimpar']);
const choices={adm:Array.from({length:100},(_,i)=>String(i+1)),dado:['1','2','3','4','5','6'],dice:['1','2','3','4','5','6'],dueldado:['1','2','3','4','5','6'],caraoucoroa:['cara','coroa'],duel:['cara','coroa'],ppt:['pedra','papel','tesoura'],jokenpo:['pedra','papel','tesoura'],parimpar:['par','impar']};
const beats={pedra:'tesoura',papel:'pedra',tesoura:'papel'};
export function validateQuizGame(game,choice,amount){
    if(!quizSoloGames.has(game)&&!quizDuelGames.has(game))throw new InputError('Jogo de quiz inválido.');
    if(!Number.isSafeInteger(amount)||amount<1||amount>20)throw new InputError('Aposte de 1 a 20 usos de quiz.');
    if(choices[game]&&!choices[game].includes(choice))throw new InputError(`Escolha ${choices[game].join(', ')}. Exemplo: !${game} ${quizDuelGames.has(game)?'@pessoa ':''}${choices[game][0]} quiz 1`);
}
export function resolveQuizSolo(game,choice,amount,pick=randomInt){
    if(game==='adm'){const roll=String(pick(1,101));return {delta:roll===choice?99*amount:-amount,text:`🎯 Número sorteado: ${roll} • sua escolha: ${choice}`};}
    if(game==='dado'||game==='dice'){const roll=String(pick(1,7));return {delta:roll===choice?5*amount:-amount,text:`🎲 Dado: ${roll} • sua escolha: ${choice}`};}
    if(game==='caraoucoroa'){const roll=['cara','coroa'][pick(0,2)];return {delta:roll===choice?amount:-amount,text:`🪙 ${roll} • sua escolha: ${choice}`};}
    if(game==='ppt'){const bot=choices.ppt[pick(0,3)];return {delta:bot===choice?0:beats[choice]===bot?amount:-amount,text:`✊ Você: ${choice} • bot: ${bot}`};}
    if(game==='slot'){
        const symbols=['🍒','🍋','⭐','💎','7️⃣','🍀'],roll=Array.from({length:3},()=>symbols[pick(0,6)]),unique=new Set(roll).size;
        return {delta:(unique===1?5:unique===2?1:-1)*amount,text:`🎰 ${roll.join(' | ')}`};
    }
    // Modos quiz das caixas, roleta e sorteios: 45% perde, 25% devolve, 25% +1x, 5% prêmio maior.
    const roll=pick(0,100),jackpot=['tesouro','meteoro'].includes(game)?5:3;
    return {delta:(roll<45?-1:roll<70?0:roll<95?1:jackpot)*amount,text:`🎁 ${game}: ${roll<45?'azar':roll<70?'aposta devolvida':roll<95?'prêmio':'prêmio máximo!'}`};
}
export function resolveQuizDuel(game,first,second,pick=randomInt){
    if(game==='jokenpo')return {winner:first===second?null:beats[first]===second?0:1,text:`✊ ${first} × ${second}`};
    if(game==='duel'){const roll=['cara','coroa'][pick(0,2)];return {winner:roll===first?0:1,text:`🪙 Resultado: ${roll}`};}
    if(game==='parimpar'){const a=pick(0,6),b=pick(0,6),result=(a+b)%2?'impar':'par';return {winner:first===result?0:1,text:`🖐️ ${a} + ${b} = ${a+b} (${result})`};}
    const roll=String(pick(1,7));return {winner:roll===first?0:roll===second?1:null,text:`🎲 Dado: ${roll} • escolhas: ${first} × ${second}`};
}
function dailyGroup(s,group,now){const g=groupState(s,group);if(g.quizDaily?.date!==brazilDay(now))g.quizDaily={date:brazilDay(now),counts:{}};return g;}
function requireBalance(g,actor,amount,now){const w=quizWallet(g,actor,now);if(w.available<amount)throw new InputError(`Saldo insuficiente: ${w.available} uso(s) de quiz disponível(is).`);}
function receipt(g,id,fn){
    g.quizGameReceipts ||= [];const previous=g.quizGameReceipts.find(r=>r.id===id);if(previous)return previous.text;
    const text=fn();g.quizGameReceipts.push({id,text});g.quizGameReceipts=g.quizGameReceipts.slice(-200);return text;
}
export async function playQuizSolo({group,actors,game,choice,amount,id,now=Date.now(),pick=randomInt}){
    validateQuizGame(game,choice,amount);if(!quizSoloGames.has(game))throw new InputError('Este jogo exige um adversário.');
    return store.update(s=>{const g=dailyGroup(s,group,now),actor=bindQuizWallet(g,actors,now);
        return receipt(g,id,()=>{requireBalance(g,actor,amount,now);const result=resolveQuizSolo(game,choice,amount,pick);
            if(result.delta<0)debitQuizUses(g,actor,-result.delta,now);else if(result.delta>0)creditQuizUses(g,actor,result.delta);
            recordAchievement(g,actor,{id,type:'game',now});
            return `${result.text}\n${result.delta>0?`🏆 Ganhou ${result.delta}`:result.delta<0?`💸 Perdeu ${-result.delta}`:'🤝 Empate: nenhum'} uso(s) de quiz.\nSaldo: ${quizBalanceText(quizWallet(g,actor,now))} • válido até meia-noite neste grupo.`;
        });
    });
}
export async function startQuizDuel({group,actors,targetActors,game,choice,amount,id,now=Date.now()}){
    validateQuizGame(game,choice,amount);if(!quizDuelGames.has(game))throw new InputError('Este jogo é contra o bot.');
    return store.update(s=>{const g=dailyGroup(s,group,now),actor=bindQuizWallet(g,actors,now),target=bindQuizWallet(g,targetActors,now);
        if(actor===target)throw new InputError('Você não pode duelar consigo mesmo.');
        return receipt(g,id,()=>{
            if(g.quizDuel?.expiresAt>now&&g.quizDuel.date===brazilDay(now))throw new InputError('Já existe um duelo valendo quiz aberto neste grupo.');
            requireBalance(g,actor,amount,now);requireBalance(g,target,amount,now);
            g.quizDuel={game,actor,target,choice,amount,date:brazilDay(now),expiresAt:now+300000};
            return `⚔️ Duelo valendo ${amount} uso(s) de quiz! Escolha do desafiante registrada.\n@${target.split('@')[0]}, aceite em até 5 minutos com !${game} aceitar${['duel','jokenpo'].includes(game)?'':` ${game==='dueldado'?'1–6':'par/impar'}`} quiz.\n${game==='jokenpo'?'Sua mão será sorteada ao aceitar, para não haver vantagem por ver a escolha no grupo.\n':''}O perdedor transfere ${amount} uso(s) ao vencedor. Empate devolve a aposta.\nCancelar: !${game} cancelar quiz`;
        });
    });
}
export async function finishQuizDuel({group,actors,game,choice,cancel=false,id,now=Date.now(),pick=randomInt}){
    return store.update(s=>{const g=dailyGroup(s,group,now),actor=bindQuizWallet(g,actors,now);
        return receipt(g,id,()=>{
            const duel=g.quizDuel;if(!duel||duel.game!==game)throw new InputError('Não há duelo de quiz deste jogo aberto.');
            if(duel.expiresAt<=now||duel.date!==brazilDay(now)){delete g.quizDuel;return '⌛ Duelo expirado. Nenhum uso de quiz foi transferido.';}
            if(cancel){if(![duel.actor,duel.target].includes(actor))throw new InputError('Só os participantes podem cancelar.');delete g.quizDuel;return '✅ Duelo cancelado. Nenhum uso de quiz foi transferido.';}
            if(actor!==duel.target)throw new InputError('Este duelo não é para você.');
            if(game==='jokenpo'&&choice!==undefined)throw new InputError('No jokenpô valendo quiz, sua mão é sorteada ao aceitar: !jokenpo aceitar quiz');
            if(!['duel','jokenpo'].includes(game))validateQuizGame(game,choice,duel.amount);
            if(['parimpar','dueldado'].includes(game)&&choice===duel.choice)throw new InputError('Escolha uma opção diferente do desafiante.');
            if(quizWallet(g,duel.actor,now).available<duel.amount||quizWallet(g,duel.target,now).available<duel.amount){delete g.quizDuel;return '❌ Duelo cancelado por saldo insuficiente. Nenhum uso foi transferido.';}
            const result=resolveQuizDuel(game,duel.choice,game==='jokenpo'?choices.jokenpo[pick(0,3)]:choice,pick);
            delete g.quizDuel;
            for(const participant of [duel.actor,duel.target])recordAchievement(g,participant,{id,type:'game',now});
            if(result.winner===null)return `${result.text}\n🤝 Empate! Nenhum uso de quiz foi transferido.`;
            const players=[duel.actor,duel.target],winner=players[result.winner],loser=players[1-result.winner];
            debitQuizUses(g,loser,duel.amount,now);creditQuizUses(g,winner,duel.amount);
            return `${result.text}\n🏆 @${winner.split('@')[0]} venceu e recebeu ${duel.amount} uso(s) de quiz de @${loser.split('@')[0]}.\nSaldo do vencedor: ${quizBalanceText(quizWallet(g,winner,now))} • do perdedor: ${quizBalanceText(quizWallet(g,loser,now))}.`;
        });
    });
}
