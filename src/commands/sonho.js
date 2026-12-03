import { sendReply } from '../services/evolutionApi.js';
import { getRelegationDream } from '../services/relegationService.js';
export default async function sonhoCommand(message, instance) {
    let text;
    try { text = await getRelegationDream(); }
    catch { text = '🌠 Não consegui conferir todos os placares da rodada agora. Tente !sonho novamente em instantes para ver a situação atualizada.'; }
    await sendReply(instance, message.key.remoteJid, text, message.key.id);
}
