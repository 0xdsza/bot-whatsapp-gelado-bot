import { sendReply } from '../services/evolutionApi.js';
import { getFootballStandings } from '../services/sportsService.js';

export default async function tabelaLibertadoresCommand(message, instance) {
    let text;
    try {
        text = await getFootballStandings('libertadores');
    } catch (error) {
        console.error('Consulta tabelaLibertadores:', error.message);
        text = 'Não consegui consultar a fonte agora. Tente novamente em alguns instantes.';
    }
    await sendReply(instance, message.key.remoteJid, text, message.key.id);
}
