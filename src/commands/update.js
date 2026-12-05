import { sendReply } from '../services/evolutionApi.js';

// Notas da atualização mais recente, exibidas por !update / !novidades.
export const updateNotes = `📢 *Notas da atualização • 05/12/2026*

🎁 *Doações de quiz: use a cada 10 minutos*
• Os doados são usados primeiro. Cada nova pergunta aberta renova o prazo dos doados restantes.
• Dez minutos sem esse uso expiram todo o saldo doado restante; também vale o limite da meia-noite.
• !perfil e !usos mostram o vencimento. Extras ganhos em jogos mantêm a validade diária.

⏱️ *Quiz: 6 segundos após o primeiro voto*
• Prazo começa no primeiro voto válido. Só o primeiro voto conta.
• Resultado só no fim: primeiro acerto ganha o valor cheio, depois metade sucessiva, com mínimo de 1 ponto.
• Erros têm desconto extra pela precisão anterior: abaixo de 55% +1; em 45% +2; em 35% +3, e assim por diante.
• !quiz resultado recupera o resultado; !perfil mostra o desconto extra atual.

📚 *200 perguntas de Direito Penal: 1.460 no acervo*
• Aplicação da lei penal, teoria do crime, penas e crimes em espécie, com explicação e artigo do CP.
• !quiz tema penal; !quiz acervo lista os 24 temas e quantidades.
• Após o resultado, marque somente ▶️ Nova pergunta para continuar.
• Aleatório: no máximo duas perguntas seguidas do mesmo tema.

🛡️ Admin do quiz também pode usar !pausar e !continuar no próprio grupo.

📌 *Regras de elo e outras funções*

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
• Abrir uma pergunta pelo !quiz ou por "▶️ Nova pergunta" consome um uso; apostas no modo quiz também podem gastar usos.
• Quem passa do limite recebe um aviso com o elo e o limite. Responder não gasta nada.

👤 *Perfil e ranking*
• !perfil mostra elo, pontos, posição, quanto falta para a próxima divisão, quizzes restantes no dia, precisão por tema, desafios e medalhas.
• Ao acertar, a mensagem mostra o elo e avisa quando a pessoa sobe ("⬆️ Subiu para Bronze 3!").
• !quiz ranking mostra o elo de cada um.
• !quiz elos mostra a tabela completa.

📚 *Atualização anterior: mais 400 perguntas*
• 20 perguntas novas em cada um dos 20 temas existentes, com explicação, alternativas e níveis fácil, médio e difícil.
• Os filtros de !quiz tema e !quiz dificuldade continuam funcionando; histórico e rankings preservados.

🎲 *Jogos valendo usos de quiz*
• Contra o bot: !dado 4 quiz 1, !ppt pedra quiz 1, !caraoucoroa cara quiz 1, !slot quiz 1 e outros.
• Entre pessoas: !jokenpo @pessoa pedra quiz 2 e !jokenpo aceitar quiz. A mão de quem aceita é sorteada, para a escolha pública não dar vantagem.
• Também em !duel, !dueldado e !parimpar. O perdedor transfere usos ao vencedor; empate não transfere.
• !jogosquiz mostra todas as regras e prêmios. Apostas de 1 a 20 usos; é preciso ter saldo disponível.
• Usa a cota diária e os extras, sem mexer nos pontos do ranking. Ganhos valem até meia-noite neste grupo.
• !perfil mostra o saldo. !quiz dar @pessoa 5 permite ao superadmin conceder extras.

🌠 *Estrela da Sorte*
• Cai 2 vezes por dia aqui no grupo, em horário sorteado: uma entre 10h e 16h e outra entre 16h e 22h.
• Primeiro aparece o aviso "🌌 Algo está brilhando no céu..." e a pergunta cai de 1 a 5 minutos depois.
• Ela traz uma pergunta *difícil* que vale *pontos em dobro* para o primeiro acerto.
• São 90 segundos para responder, e a estrela não gasta o limite diário.
• O dono também pode lançar uma estrela com !star.
• O !perfil mostra quantas estrelas cada um capturou.

🗳️ *Quiz por enquete*
• A pergunta chega em mensagem própria; 3 segundos depois vem a enquete com as alternativas.
• Vote na enquete ou use !quiz A. Vale o primeiro voto.
• Resultado e pontuação são anunciados após o prazo.
• Depois do resultado, a enquete "Próxima rodada?" abre outra pergunta.`;

const updateCommand = async (message, instance) => {
    await sendReply(instance, message.key.remoteJid, updateNotes, message.key.id);
};

export default updateCommand;
