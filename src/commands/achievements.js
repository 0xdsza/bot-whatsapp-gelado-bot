import { sendReply } from '../services/evolutionApi.js';
import { InputError } from '../services/communityStore.js';
import { achievements, missions, userAchievements, chooseTitle } from '../services/achievementService.js';

export default async function achievementsCommand(message, instance, args = [], command = 'missoes') {
    let text;
    if (command === 'titulo') {
        try {
            if (args.length !== 1) throw new InputError('🏷️ Use !titulo ID (consulte !conquistas) ou !titulo remover.');
            const title = await chooseTitle(message, args[0].toLowerCase());
            text = title ? `✅ Título selecionado: ${title.icon} *${title.title}*\nEle aparece no seu !perfil e !me neste grupo.` : '✅ Título removido do perfil neste grupo.';
        } catch (error) { if (!(error instanceof InputError)) throw error; text = error.message; }
    } else {
        const view = await userAchievements(message);
        if (command === 'missoes') {
            const end = new Date(view.week.key + 'T03:00:00Z'); end.setUTCDate(end.getUTCDate() + 7);
            text = `🎯 *MISSÕES DA SEMANA*\n━━━━━━━━━━━━━━━━━━\n\n${missions.map(m => {
                const count = Math.min(view.week[m.metric], m.target), blocks = Math.floor(count / m.target * 5);
                return `${count === m.target ? '✅' : '▫️'} ${m.label}\n${'🟩'.repeat(blocks)}${'⬜'.repeat(5 - blocks)} ${count}/${m.target}`;
            }).join('\n\n')}\n\n${view.week.completed ? '🏅 Semana concluída! Título Missão Cumprida desbloqueado.' : '🏅 Complete as três para ganhar uma semana concluída e desbloquear títulos.'}\n🔄 Renova segunda-feira, ${end.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })}, às 00h de Brasília.\n\n📌 Só conta neste grupo, a partir da atualização. Quiz e desafios válidos contam; revisões não.\n🎮 Jogos: !dado, !caraoucoroa e !ppt, além dos jogos concluídos no modo quiz. Convites, cancelamentos e consultas não contam.\n🎨 Prêmios são títulos: sem bônus de pontos ou saldo.\n🏆 Veja !conquistas e escolha com !titulo ID.`;
        } else {
            text = `🏆 *SUAS CONQUISTAS NESTE GRUPO*\n━━━━━━━━━━━━━━━━━━\n\n${achievements.map(a => `${view.unlocked[a.id] ? a.icon : '🔒'} *${a.title}*${view.title?.id === a.id ? ' • em uso' : ''}\n${Math.min(view.totals[a.metric], a.target)}/${a.target} ${a.metric === 'correct' ? 'acertos' : a.metric === 'games' ? 'jogos concluídos' : 'semanas completas'} • !titulo ${a.id}`).join('\n\n')}\n\n🏷️ !titulo ID • !titulo remover\n🎯 !missoes para os objetivos semanais.\n✨ Títulos permanentes e cosméticos; progresso próprio de cada grupo, a partir da atualização.`;
        }
    }
    await sendReply(instance, message.key.remoteJid, text, message.key.id);
}
