import { sendReply } from '../services/evolutionApi.js';

// Notas da atualização mais recente, exibidas por !update / !novidades.
export const updateNotes = `📢 *Notas da atualização • 30/11/2026*

🎖️ *Elo do quiz*
• Faixas: Ferro, Bronze, Prata, Ouro, Platina, Diamante, Ascendente, Imortal e Desafiante, cada uma com as divisões 3, 2 e 1.
• Até Prata, cada divisão tem 50 pontos (0–50 Ferro 3, 51–100 Ferro 2...). Ouro e Platina têm 70 por divisão, e do Diamante para cima são 100.
• Desafiante 1 começa em 1971 pontos e não tem teto.

🏆 *Pontos*
• Acerto: +4 (fácil), +6 (médio) ou +8 (difícil).
• Erro: −5 (fácil), −4 (médio) ou −3 (difícil).
• Os mesmos valores valem no !desafio.

🎯 *Limite diário*
• 5 quizzes por dia no Ferro, +1 por elo, até 13 no Desafiante.
• Renova à meia-noite de Brasília.
• Só conta quando uma pergunta nova é aberta, pelo !quiz ou pelo "▶️ Nova pergunta".
• Quem passa do limite recebe um aviso com o elo e o limite. Responder não gasta nada.

👤 *Perfil e ranking*
• !perfil mostra elo, pontos, posição, quanto falta para a próxima divisão, quizzes restantes no dia, precisão por tema, desafios e medalhas.
• Ao acertar, a mensagem mostra o elo e avisa quando a pessoa sobe ("⬆️ Subiu para Bronze 3!").
• !quiz ranking mostra o elo de cada um.
• !quiz elos mostra a tabela completa.

📚 *Novas perguntas (+392, agora são 620)*
• 100 de conhecimentos gerais, 20 de Valorant, 12 de LoL, 30 de Direito e Constituição e 30 de Farmácia.
• 50 de Mundo Pop (divas e cultura pop) e 150 de Futebol.
• Novos temas: !quiz tema direito, farmacia, pop e futebol.

🌠 *Estrela da Sorte*
• Cai 2 vezes por dia aqui no grupo, em horário sorteado: uma entre 10h e 16h e outra entre 16h e 22h.
• Primeiro aparece o aviso "🌌 Algo está brilhando no céu..." e a pergunta cai de 1 a 5 minutos depois.
• Ela traz uma pergunta *difícil* que vale *pontos em dobro* para o primeiro acerto.
• São 90 segundos para responder, e a estrela não gasta o limite diário.
• O dono também pode lançar uma estrela com !star.
• O !perfil mostra quantas estrelas cada um capturou.

🗳️ *Quiz por enquete*
• Vote na enquete ou use !quiz A. Vale o primeiro voto.
• Erros não geram mensagem; só o acerto é anunciado.
• Depois do acerto, a enquete "Próxima rodada?" abre outra pergunta ou mostra o ranking.`;

const updateCommand = async (message, instance) => {
    await sendReply(instance, message.key.remoteJid, updateNotes, message.key.id);
};

export default updateCommand;
