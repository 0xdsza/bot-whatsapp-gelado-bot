import axios from 'axios';
import { sendReply } from '../services/evolutionApi.js';

const brasileiraoCommand = async (message, instance) => {
    try {
        const response = await axios.get('https://api.api-futebol.com.br/v1/campeonatos/10/rodada-atual', {
            headers: { 'Authorization': `Bearer ${process.env.API_FUTEBOL_KEY}` },
            timeout: 15_000
        });

        const rodada = response.data;

        if (!rodada?.partidas?.length) {
            await sendReply(instance, message.key.remoteJid, 'Nenhuma partida encontrada para esta rodada.', message.key.id);
            return;
        }

        let texto = `⚽ *Brasileirão - Rodada ${rodada.rodada}*\n\n`;

        rodada.partidas.forEach((jogo) => {
            const mandante = jogo.time_mandante?.sigla || '?';
            const visitante = jogo.time_visitante?.sigla || '?';
            const placarM = jogo.placar_mandante ?? '-';
            const placarV = jogo.placar_visitante ?? '-';
            texto += `${placarM} ${mandante} x ${visitante} ${placarV}\n`;
            texto += `Status: ${jogo.status}\n\n`;
        });

        await sendReply(instance, message.key.remoteJid, texto, message.key.id);
    } catch (error) {
        console.error('Erro Brasileirão:', error);
        await sendReply(instance, message.key.remoteJid, 'Não consegui buscar os jogos do Brasileirão agora.', message.key.id);
    }
};

export default brasileiraoCommand;
