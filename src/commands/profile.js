import {prepareMessageIdentity} from '../services/messageIdentityService.js';
import {formatQuizExpiry} from '../services/quizExpiryText.js';
import {learningProfile} from '../services/learningService.js';
import {userAchievements,titleLine} from '../services/achievementService.js';
import {accuracyPenalty} from '../services/quizScoring.js';
import { sendReply } from '../services/evolutionApi.js';
import { getUserProfile } from '../services/imageRankService.js';

// !perfil mostra só o quiz; !me e !profile mantêm o perfil completo (cartas, saldos e duelos).
const profileCommand = async (message, instance, args = [], commandName) => {
    try {
        try{await prepareMessageIdentity(message,instance,{enrich:true});}catch{}
        const userNumber = message.key.participant?.replace('@lid', '').replace('@s.whatsapp.net', '') || 
                          message.key.remoteJid?.replace('@s.whatsapp.net', '');
        
        const quizOnly = commandName === 'perfil';
        const profile = quizOnly ? null : await getUserProfile(userNumber, message.pushName, message.key.remoteJid);
        const learning=await learningProfile(message);
        const achievements=await userAchievements(message);
        const stats=learning.stats;
        const elo=learning.elo;const left=learning.quizRemaining;
        const previous=learning.previousRank;
        const previousLines=previous?[
            '📜 *Rank anterior*',
            `🎖️ ${previous.elo.label} • ${previous.points} pts • Posição: ${previous.position}º`,
            `🗓️ Salvo em ${new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'}).format(new Date(previous.resetAt))}`,
        ]:['📜 Rank anterior: ainda não registrado neste grupo'];
        const name=String(message.pushName||'Participante').replace(/[\r\n*_~`]/g,'').slice(0,60);
        const details=[quizOnly?`🧠 *Perfil do quiz • ${name}*`:`🏆 *Quiz neste grupo*`,
            `🎖️ Elo: *${elo.label}* • ${elo.points} pts • Posição: ${learning.position!==null&&learning.position!==undefined?learning.position+'º':'—'}`,
            elo.next?`📈 Faltam ${elo.toNext} pts para ${elo.next} (divisão: ${elo.min}–${elo.max})`:'👑 Elo máximo alcançado',
            ...previousLines,
            learning.quizUnlimited?`👑 Superadmin: quiz ilimitado • ${learning.quizzesToday} aberturas hoje`:`🎯 Quizzes hoje: ${learning.quizzesToday}/${learning.quizDailyLimit}${learning.quizBonus?' (+20 do admin)':''} • restam ${left}${learning.quizExtras?` (${learning.quizExtras} extras)`:""} (renova à meia-noite)`,
            ...(learning.quizDonated?[`🎁 Doações: ${learning.quizDonated} • ${formatQuizExpiry(learning.quizDonationExpiresAt,learning.quizSnapshotAt)} • cada uso renova 10 min`]:[]),
            ...(learning.quizOtherExtras?[`🎁 Outros extras: ${learning.quizOtherExtras} • ${formatQuizExpiry(learning.quizDailyExpiresAt,learning.quizSnapshotAt)} • validade diária`]:[]),
            ...(learning.quizBonus?[`🛡️ Admin do quiz • 🎁 ${learning.quizGrantRemaining}/50 usos extras para distribuir hoje (todos os grupos) • 🔨 Pode banir/desbanir usuários comuns`]:[]),
            ...(learning.quizGameSpent?[`🎲 Usos da cota normal gastos em jogos: ${learning.quizGameSpent}`]:[]),
            `✅ ${learning.score.wins} acertos premiados • ⭐ ${stats?.stars||0} Estrela(s) da Sorte`,
            stats?`📊 Respostas: ${stats.attempts} • ✔️ ${stats.correct} certas • ✖️ ${stats.attempts-stats.correct} erradas • Precisão ${stats.attempts?Math.round(stats.correct/stats.attempts*100):0}%`:'Precisão e temas começarão a ser registrados nas próximas respostas.',
            `⚠️ Penalidade extra por precisão no próximo erro: +${accuracyPenalty(stats?.correct||0,stats?.attempts||0)} ponto(s)`,
            ...(Object.keys(stats?.byTheme||{}).length?['','📚 *Por tema*']:[]),
            ...Object.entries(stats?.byTheme||{}).sort((a,b)=>b[1].attempts-a[1].attempts).map(([name,s])=>`• ${name}: ${s.correct}/${s.attempts} (${Math.round(s.correct/s.attempts*100)}%)`),
            '',
            `Desafios de quiz: ${stats?.challengeWins||0} vitórias / ${stats?.challengePlayed||0} partidas`,
            `Questões para revisar: ${learning.reviewCount}`,`Medalhas mensais: ${learning.medals.length?learning.medals.slice(-12).map(m=>`${m.medal} ${m.month}`).join(' • '):'nenhuma ainda'}`];
        details.push('',titleLine(achievements),`🏆 ${Object.keys(achievements.unlocked).length} conquistas • ${achievements.totals.weeks} semanas completas • !missoes`);
        await sendReply(instance, message.key.remoteJid, (profile?profile+'\n\n':'')+details.join('\n'), message.key.id);
    } catch (error) {
        console.error('Error in profile command:', error);
        await sendReply(instance, message.key.remoteJid, 'Erro ao buscar perfil.', message.key.id);
    }
};

export default profileCommand;
