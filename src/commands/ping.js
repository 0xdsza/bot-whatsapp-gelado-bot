import { sendReply } from '../services/evolutionApi.js';

export default async function pingCommand(message, instance) {
    await sendReply(instance, message.key.remoteJid, '🏓 Pong! Bot está online.', message.key.id);
}
