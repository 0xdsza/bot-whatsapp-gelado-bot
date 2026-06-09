import axios from 'axios';
import { sendReply } from '../services/evolutionApi.js';

const rankValorantCommand = async (message, instance) => {
    try {
        const messageContent =
            message.message?.conversation ||
            message.message?.extendedTextMessage?.text ||
            '';

        const args = messageContent.trim().split(/\s+/);
        const player = args.slice(1).join(' ');

        if (!player || !player.includes('#')) {
            await sendReply(instance, message.key.remoteJid, 'Uso correto: !rank Nome#Tag', message.key.id);
            return;
        }

        const [name, tag] = player.split('#');
        const response = await axios.get(
            `https://vaccie.pythonanywhere.com/mmr/${encodeURIComponent(name)}/${encodeURIComponent(tag)}/br`,
            { timeout: 15_000 }
        );

        const data = response.data;
        const rank = data?.currenttierpatched || data?.rank || JSON.stringify(data);
        const elo = data?.elo ?? '';
        const rankMsg = `🎮 *Valorant Rank: ${rank}*${elo ? `\n📊 ELO: ${elo}` : ''}`;

        await sendReply(instance, message.key.remoteJid, rankMsg, message.key.id);
    } catch (error) {
        console.error('Erro Valorant:', error);
        await sendReply(
            instance,
            message.key.remoteJid,
            'Jogador não encontrado ou API offline.',
            message.key.id
        );
    }
};

export default rankValorantCommand;
