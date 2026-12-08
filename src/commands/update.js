import {sendReply} from '../services/evolutionApi.js';
export const updateNotes=`📢 *Notas da atualização • 08/12/2026*

🎓 *NOVO: !promove @pessoa / !rebaixa @pessoa*
• Só o superadmin promove ou rebaixa admins de quiz, direto no grupo.
• O cargo vale para todos os grupos: ban, !pausar/!continuar, 50 usos extras por dia e elo +20.
• !admin mostra os admins promovidos junto com os fixos.
• O cargo fixo antigo saiu da configuração: agora só o dono é admin fixo.

🎲 *ROTAÇÃO DOS TEMAS CORRIGIDA*
• O próximo tema é o que está há mais tempo sem aparecer, inclusive os que já esgotaram suas inéditas.
• Dentro de cada tema: primeiro as inéditas, depois as usadas há mais tempo. O título mostra tema e dificuldade.
• A dificuldade passou a equilibrar pelo acervo: mais médio e fácil, em vez de vir só as difíceis que sobraram.

📖 *NOVO TEMA: BÍBLIA — 200 PERGUNTAS*
• 100 do Antigo Testamento e 100 do Novo, com explicações e referências de livro, capítulo e versículo.
• 60 fáceis, 120 médias e 20 difíceis.
• !quiz tema biblia — jogar; !quiz tema biblia dificil — filtrar o nível.
• Acervo: 2.060 perguntas em 25 temas. Pontos e histórico preservados.

📜 *RANK ANTERIOR E !resetar*
• Só o superadmin pode usar !resetar para reiniciar o ranking do grupo e a temporada atual.
• Antes de zerar, ficam salvos posição, elo e pontos de cada pessoa. Veja em !perfil → Rank anterior.
• A precisão de todo mundo também é zerada e arquivada junto nesse registro.
• Revisões, conquistas, usos e temporadas encerradas são preservados.

🗳️ *NOVO: !voteban @pessoa*
• Enquete de 2 minutos; 4 pessoas votando SIM banem o alvo do bot por 30 minutos.
• Sem 4 votos SIM, quem iniciou recebe ban de 10 minutos, exceto administradores do grupo e o superadmin.
• Um voto por pessoa; só o primeiro conta. O autor precisa votar para somar seu SIM.
• Os bloqueios valem em todos os grupos do bot e expiram automaticamente.

🛑 *PROTEÇÃO CONTRA SPAM*
• 4 tentativas de comando em 10 segundos também geram bloqueio de 5 minutos. A regra inclui admins de quiz, exceto o superadmin.
• Ao trocar de opção 4 vezes na mesma enquete aberta do quiz, a pessoa fica 5 minutos sem usar o bot em todos os grupos.
• Só o primeiro voto conta como resposta. Repetir a mesma opção não conta como troca.

🔥 *NOVO DIFÍCIL: 400 PERGUNTAS*
• Todas as 346 perguntas que estavam no Difícil passaram para Médio.
• O bloco avançado inclui 400 perguntas, com casos e explicações nos 24 temas anteriores.
• Seus pontos e o histórico das perguntas antigas foram preservados.
• !quiz dificil — testar o novo nível; !quiz acervo — ver os temas.

🎯 *PENALIDADE POR PRECISÃO*
• Com histórico de respostas, errar com precisão abaixo de 80% acrescenta pontos ao desconto base.
• Acima de 60% e abaixo de 80%: +1; em 60%: +2; em 40%: +3; em 20%: +4; em 0%: +5, a cada 20 pontos percentuais.
• Em 80% ou mais não há acréscimo. Sem respostas anteriores, fica apenas o desconto base.
• O cálculo usa a precisão anterior à resposta e vale para quiz, desafios e Estrela da Sorte.

🎖️ *ELOS COM INTERVALOS DOBRADOS*
• Cada divisão agora exige 100 pontos até Prata, 140 em Ouro/Platina e 200 do Diamante para cima.
• Seus pontos foram preservados. Apenas a classificação do elo muda com a nova tabela.
• Exemplo: Ferro 3 vai de 0 a 100; Ferro 2 de 101 a 200; Ferro 1 de 201 a 300.
• !quiz elos mostra as faixas; !perfil mostra seu elo recalculado.

🔄 *ROTAÇÃO DAS PERGUNTAS*
• Perguntas inéditas neste grupo vêm primeiro, respeitando tema e dificuldade.
• Depois que todas as disponíveis já passaram, vêm as que estão há mais tempo sem aparecer.
• O histórico guarda a última abertura e a quantidade de usos por pergunta, mesmo após reiniciar o bot ou trocar o filtro.

🎁 *QUIZZES DOADOS: USE A CADA 10 MINUTOS*
• Recebeu uma doação? Abra uma pergunta em até 10 minutos.
• Os doados são usados primeiro. Cada nova pergunta aberta com um deles renova os 10 minutos dos doados restantes.
• Passou 10 minutos sem esse uso? Todo o saldo doado restante expira. A validade também termina à meia-noite de Brasília.
• Admins de quiz também podem usar os usos recebidos depois de atingir a cota diária.
• Responder uma pergunta, consultar saldo ou tentar abrir uma rodada que já existe não renova o prazo.
• Exemplo: recebeu 10 às 14h; usou 1 às 14h08; os 9 restantes vencem às 14h18, se não usar de novo.
• !perfil e !usos mostram quanto falta, em minutos e segundos. Doações antigas em grupos sem histórico de jogos também entram nos 10 minutos. Prêmios de jogos mantêm a validade diária.

⚖️ *200 PERGUNTAS NOVAS DE DIREITO PENAL*
• Teoria do crime, aplicação da lei penal, penas e crimes em espécie, com alternativas, explicação e artigo do Código Penal.
• !quiz tema penal — jogar esse tema.
• !quiz tema penal dificil — filtrar a dificuldade.
• !quiz acervo — 2.060 perguntas em 25 temas.

▶️ *PRÓXIMA PERGUNTA*
• Depois do resultado, uma enquete: ▶️ Nova pergunta / i miss u.
• Nova pergunta abre outra rodada, sem menções; i miss u não faz nada.
• !quiz resultado recupera o último resultado e mostra essa enquete novamente.
• O quiz continua com 6 segundos contados a partir do primeiro voto válido.`;
export default async function updateCommand(message,instance){await sendReply(instance,message.key.remoteJid,updateNotes,message.key.id);}
