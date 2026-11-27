import { sendReply } from '../services/evolutionApi.js';
import { getFootballStandings } from '../services/sportsService.js';

export default async function tabelaBrasileiraoCommand(message, instance) {
    let text;
    try {
        text = await getFootballStandings('brasileirao');
    } catch (error) {
        console.error('Consulta tabelaBrasileirao:', error.message);
        text = 'Não consegui consultar a fonte agora. Tente novamente em alguns instantes.';
    }
    await sendReply(instance, message.key.remoteJid, text, message.key.id);
}
