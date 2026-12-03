import { readOperations } from '../services/operationsService.js';
import { sendReply } from '../services/evolutionApi.js';
import { listCustomCommands } from '../services/customCommandService.js';

const helpCommand = async (message, instance) => {
    const customCommands = await listCustomCommands();
    const customCommandsList = customCommands.length > 0 
        ? customCommands.map(cmd => `• !${cmd}`).join('\n')
        : '• Nenhum comando personalizado criado';

    const helpMessage = `
🤖 *Bot de WhatsApp - Comandos Disponíveis*
📢 !update - Novidades da última atualização

⚽ *Futebol*
• !libertadores - Jogos de hoje/ao vivo da Libertadores
• !sulamericana - Jogos de hoje/ao vivo da Sul-Americana
• !brasileirao - Jogos de hoje/ao vivo do Brasileirão
• !gols - Todos os placares de hoje do Brasileirão
• !sonho - Quem está caindo e os cenários da última rodada
• !tabelabrasileirao - Tabela do Brasileirão
• !tabelalibertadores - Grupos da Libertadores

🎲 *Apostas de usos de quiz*
• !jogosquiz - Regras, prêmios e exemplos de todos os jogos
• !dado 4 quiz 1 - Aposta contra o bot
• !jokenpo @pessoa pedra quiz 2 - Desafia valendo usos
• !jokenpo aceitar quiz - Aceita; sua mão será sorteada

📚 *Estudo e competição*
• !quiz temas - Temas e instruções
• !quiz tema calculo / lol / valorant / geral / direito / farmacia / pop / futebol - Escolhe o assunto
• !quiz dificuldade facil / medio / dificil - +4 / +6 / +8 (erro −5 / −4 / −3)
• !quiz aleatorio - Volta a misturar temas e níveis
• !revisao / !revisao A - Treina suas questões erradas
• !desafio @pessoa - Disputa de cinco perguntas
• !desafio aceitar / A / status / cancelar
• !temporada - Ranking mensal do grupo
• !temporada historico - Medalhistas dos meses anteriores

🎮 *Valorant*
• !vctamericas - Eventos e datas do VCT Americas (VLR)
• !rank [nome#tag] - Rank de um jogador
• !vlr - Últimos resultados mundiais

👤 *Meu perfil*
• !perfil - Seu elo, ranking e estatísticas do quiz
• !me - Perfil completo: saldos, cartas, duelos e quiz
• !album - Coleção e raridades das cartas deste grupo
• !trocar @pessoa SEU_ID ID_DELA - Propõe uma troca
• !trocar aceitar ID / cancelar ID - Responde à proposta

📷 *Ranking de Imagens*
• !register - Registra uma foto no ranking (use legenda para dar nome)
• !random - Carta do grupo para votar (5 usos/dia; 3 reações/dia)
• !carta [posição] - Mostra a carta da imagem (visualização sem votos)
• !imgrank - Top 10 das cartas deste grupo

🎁 *Giveaways*
• !dice - Jogo do dado com reset de limites
• !roleta - Roleta da sorte por período
• !caixa - Caixa misteriosa diária
• !raspadinha - Raspadinha diária
• !tesouro - Baú do tesouro diário
• !slot - Slot da sorte diário
• !meteoro - Chuva de meteoros diária

🗳️ *Grupo*
• !enquete Pergunta | Opção 1 | Opção 2 - Votação
• !sorteio @pessoa1 @pessoa2 - Sorteia um mencionado
• !aniversario cadastrar DD/MM - Cadastra sua data
• !aniversario lista - Lista os aniversários do grupo

🧠 *Quiz*
• !quiz - Abre uma pergunta por 60 segundos
• !quiz A - Responde (A, B, C ou D) ou vote na enquete
• !quiz ranking - Ranking deste grupo com elo
• !quiz elos - Tabela de elos e limite diário

🎲 *Jogos*
• !dado - Rola um dado (1-6)
• !caraoucoroa - Cara ou coroa
• !duel - Duelo cara ou coroa com aposta
• !parimpar - Duelo par ou ímpar com aposta
• !dueldado - Duelo do dado com aposta
• !jokenpo - Duelo jokenpô com aposta
• !ppt [pedra/papel/tesoura] - Pedra, papel ou tesoura

😄 *Diversão*
• !gato - Foto aleatória de gato
• !chat [mensagem] - Conversa com IA
• !smurfdomuca - Arte smurfdomuca

⏰ *Agendamento*
• !lembrete 30m mensagem - Agenda diretamente
• !lembrete listar - Seus lembretes pendentes
• !lembrete cancelar ID - Cancela um lembrete
• !cron [minutos] - Agenda texto ou figurinha (administradores)
• !cancelar - Cancela a configuração em andamento

📱 *Outros*
• !sticker - Converte imagem/vídeo em figurinha
• !stickersom - Converte vídeo com áudio em figurinha com som (até 6 s)
• !make [nome] - Cria comando personalizado
• !adm [1-100] - Desafio para ganhar título por 24h (1 tentativa por período)
• !everyone - Marca todos do grupo (administradores)
• !ping - Verifica se o bot está online
• !ajuda - Mostra esta mensagem

🔒 *Superadmin do bot*
• !quiz dar @pessoa 5 - Dá usos extras até meia-noite neste grupo
• !pausar - Pausa somente este grupo
• !continuar / !retomar - Retoma mesmo se o grupo estiver pausado
• !bot status - Consulta o estado do grupo
• !star - Lança uma Estrela da Sorte no É o kikas
• !ban @pessoa perm motivo - Bloqueia o contato em todos os grupos
• !ban @pessoa 24 motivo - Bloqueia por horas
• !unban @pessoa (ou !desbanir) - Libera o contato

🛠️ *Personalizados*
${customCommandsList}

_Bot funciona apenas em grupos!_
    `.trim();

    const group=(await readOperations()).groups[message.key.remoteJid];
    const disabled=group?.disabledCommands || [];
    const visibleHelp=helpMessage.split('\n').filter(line=>{const command=line.match(/^• !(\w+)/)?.[1];return !command || !disabled.includes(command);}).join('\n');
    await sendReply(
        instance,
        message.key.remoteJid,
        visibleHelp,
        message.key.id
    );
};

export default helpCommand;
