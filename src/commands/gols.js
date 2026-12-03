import { sendReply } from '../services/evolutionApi.js';
import { getCurrentScores } from '../services/sportsService.js';
export default async function golsCommand(message, instance) {
    let text;
    try { text = await getCurrentScores(); }
    catch { text = 'Não consegui consultar os placares agora. Tente novamente em alguns instantes.'; }
    await sendReply(instance, message.key.remoteJid, text, message.key.id);
}
