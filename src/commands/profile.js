import {learningProfile} from '../services/learningService.js';
import { sendReply } from '../services/evolutionApi.js';
import { getUserProfile } from '../services/imageRankService.js';

const profileCommand = async (message, instance) => {
    try {
        const userNumber = message.key.participant?.replace('@lid', '').replace('@s.whatsapp.net', '') || 
                          message.key.remoteJid?.replace('@s.whatsapp.net', '');
        
        const profile = await getUserProfile(userNumber, message.pushName, message.key.remoteJid);
        const learning=await learningProfile(message);
        const stats=learning.stats;
        const elo=learning.elo;const left=Math.max(0,elo.dailyLimit-learning.quizzesToday);
        const details=[`🏆 *Quiz neste grupo*`,
            `🎖️ Elo: *${elo.label}* • ${elo.points} pts • Posição: ${learning.position?learning.position+'º':'—'}`,
            elo.next?`📈 Faltam ${elo.toNext} pts para ${elo.next} (divisão: ${elo.min}–${elo.max})`:'👑 Elo máximo alcançado',
            `🎯 Quizzes hoje: ${learning.quizzesToday}/${elo.dailyLimit} • restam ${left} (renova à meia-noite)`,
            `✅ ${learning.score.wins} acertos premiados`,
            stats?`Precisão desde a atualização: ${stats.correct}/${stats.attempts} (${stats.attempts?Math.round(stats.correct/stats.attempts*100):0}%)`:'Precisão e temas começarão a ser registrados nas próximas respostas.',
            ...Object.entries(stats?.byTheme||{}).map(([name,s])=>`${name}: ${s.correct}/${s.attempts} acertos`),
            `Desafios de quiz: ${stats?.challengeWins||0} vitórias / ${stats?.challengePlayed||0} partidas`,
            `Questões para revisar: ${learning.reviewCount}`,`Medalhas mensais: ${learning.medals.length?learning.medals.slice(-12).map(m=>`${m.medal} ${m.month}`).join(' • '):'nenhuma ainda'}`];
        await sendReply(instance, message.key.remoteJid, profile+'\n\n'+details.join('\n'), message.key.id);
    } catch (error) {
        console.error('Error in profile command:', error);
        await sendReply(instance, message.key.remoteJid, 'Erro ao buscar perfil.', message.key.id);
    }
};

export default profileCommand;
