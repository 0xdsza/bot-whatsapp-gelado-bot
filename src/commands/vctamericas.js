import { sendReply } from '../services/evolutionApi.js';
import { getVctAmericas } from '../services/sportsService.js';

export default async function vctamericasCommand(message, instance) {
    let text;
    try {
        text = await getVctAmericas();
    } catch (error) {
        console.error('Consulta vctamericas:', error.message);
        text = 'Não consegui consultar a fonte agora. Tente novamente em alguns instantes.';
    }
    await sendReply(instance, message.key.remoteJid, text, message.key.id);
}
