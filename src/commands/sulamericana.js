import { sendReply } from '../services/evolutionApi.js';
import { getFootballGames } from '../services/sportsService.js';

export default async function sulamericanaCommand(message, instance) {
    let text;
    try {
        text = await getFootballGames('sulamericana');
    } catch (error) {
        console.error('Consulta sulamericana:', error.message);
        text = 'Não consegui consultar a fonte agora. Tente novamente em alguns instantes.';
    }
    await sendReply(instance, message.key.remoteJid, text, message.key.id);
}
