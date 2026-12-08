### Promoção de admins de quiz pelo WhatsApp (06/12/2026)

`!promove @pessoa` e `!rebaixa @pessoa` são exclusivos do superadmin e valem para
todos os grupos do bot. A lista de admins promovidos fica em
`src/data/quiz-admins.json` (persistida entre deploys e reinícios) e é somada aos
admins fixos de `src/config.js` — hoje só o número do próprio dono, `5522991013760`;
o cargo antigo fixo de terceiro foi removido da configuração. O cargo promovido
concede exatamente os mesmos
poderes (ban, `!pausar`/`!continuar`, até 50 usos extras por dia e cota de elo
+20 quizzes). Números fixos da configuração não podem ser rebaixados pelo
comando. `!admin` lista os dois tipos juntos.

### Dificuldade equilibrada no sorteio (06/12/2026)

Quando não há filtro de dificuldade, o nível agora é sorteado espelhando a
composição do acervo (62% médio, 20% difícil, 17% fácil) dentro da categoria
escolhida. Antes o sorteio era ao acaso sobre as inéditas da categoria — e, com
as fáceis e médias já perguntadas pelo grupo, o que sobrava era majoritariamente
difícil. A prioridade de perguntas inéditas e o filtro explícito
(`!quiz dificuldade facil|medio|dificil`) continuam valendo como antes.

### Novas faixas da penalidade por precisão (06/12/2026)

O acréscimo no erro usa o histórico **anterior** à resposta: 80% ou mais = 0;
mais de 60% e menos de 80% = 1; de mais de 40% até 60% = 2; de mais de 20% até
40% = 3; de mais de 0% até 20% = 4; e 0% = 5. A primeira resposta, sem
histórico, não recebe acréscimo. O desconto base por dificuldade continua 5/4/3.
A regra é aplicada aos novos resultados de quiz, Estrela e desafios, sem refazer
pontuações antigas. Perfil e relatório de precisão mostram as novas faixas.

### Elos com intervalos dobrados (06/12/2026)

As larguras das divisões passaram de 50/70/100 para **100/140/200 pontos**.
Ferro 3: 0–100; Ferro 2: 101–200; Ferro 1: 201–300; Bronze 3 começa em 301.
Desafiante 1 começa em 3941 e continua sem teto. `!quiz elos`, `!perfil` e o
ranking usam a nova classificação automaticamente. Não há migração ou reset de
pontos: pontuação acumulada, vitórias e temporadas permanecem armazenadas como
antes. Ganhos e descontos por resposta também permanecem iguais. As regras de
cota por elo continuam consultando o elo calculado pela tabela atual.

### Próxima rodada por enquete (05/12/2026)

Depois do resultado, o menu é uma enquete com duas opções: **▶️ Nova pergunta**
e **i miss u**. A primeira abre uma nova pergunta; a segunda é ignorada antes
de executar comandos, sem responder, consumir usos ou alterar estado.
A enquete e a pergunta seguinte são enviadas sem menções e sem citar o dono.
Notificações próprias do WhatsApp continuam dependendo das configurações do cliente.
`!quiz resultado` pode reenviar a enquete. Botões antigos ainda são reconhecidos
no grupo e na rodada correspondentes, mas novos menus usam somente enquete.

### Correção dos saldos antigos de doações (05/12/2026)

Uma migração única coloca os extras antigos sem marcação de doação no prazo de
10 minutos **somente em grupos sem histórico de jogos**. O prazo começa na
migração, sem reduzir quantidades de imediato, e é renovado pelo uso normal de
um quiz doado. A migração não reinicia prazos já vencidos, não altera a cota
normal e não se repete após reiniciar o bot. Saldos de outro dia não são migrados.
Grupos com histórico de jogos conservam os extras sem origem identificada para
não expirar prêmios por suposição. Novas doações já têm controle próprio.

### Rotação persistente das perguntas (05/12/2026)

A seleção do quiz, da Estrela e das perguntas planejadas para desafios passa a
consultar um histórico permanente por pergunta **dentro de cada grupo**:

1. Primeiro, perguntas nunca abertas no grupo, dentro do tema/dificuldade escolhidos.
2. Quando todas as elegíveis já foram usadas, as de abertura mais antiga.
3. Empates mantêm sorteio e variedade de temas quando há alternativas equivalentes.

Sem filtro de tema, primeiro é escolhido o tema há mais tempo sem aparecer,
inclusive temas que já esgotaram suas inéditas. Dentro dele, priorizam-se
inéditas e depois as mais antigas. Filtros explícitos continuam sendo respeitados.
Trocar filtro, esgotar um tema ou reiniciar o serviço não apaga esse histórico.
Revisões pessoais continuam repetindo intencionalmente questões erradas.

`quizQuestionHistory` no estado do grupo guarda, por ID, `lastAskedAt` (milissegundos
UTC da última abertura), `timesAsked` (aberturas contabilizadas nesta versão),
`lastMode` e `legacySeen`. A gravação é atômica junto da abertura e do consumo de
uso. Consultar uma rodada já aberta não aumenta a contagem. Em desafios, somente
cada pergunta efetivamente aberta é registrada, não as cinco de uma vez.

A migração aproveita os IDs da lista `recent` e o horário salvo da rodada atual,
quando disponível. Não inventa datas nem contagens antigas: uma ocorrência
legada sem data fica marcada como já vista e com data nula. Esses registros só
voltam após as inéditas e antes dos que já têm data desta versão. Registros
antigos que já foram removidos pelo algoritmo anterior não são recuperáveis
pelo estado atual. Pontos, usos, carteiras e histórico pessoal são preservados.

### Prazo visível e botão de próxima pergunta (05/12/2026)

`!update` e `!novidades` explicam as doações de dez minutos, o exemplo de uso e
as 200 perguntas novas de Penal. `!perfil` e `!usos` mostram **quanto falta** e
o horário de vencimento, por exemplo `expiram em 8min 24s (às 12:08:24)`.
O valor é recalculado em cada consulta. Extras antigos e prêmios com validade
diária também exibem o tempo até meia-noite, inclusive no relatório do superadmin.

Após o resultado, o bot envia **um único botão de resposta “▶️ Nova pergunta”**
pela rota `sendButtons` do WhatsMiau. Esse formato substitui a enquete de uma
opção, cujo envio era aceito pela API sem aparecer no cliente relatado pelo usuário.
O clique é conferido pelo grupo e pela rodada e segue os limites normais dos
comandos. `!quiz resultado` recupera o resultado e envia o botão novamente.
Se a API rejeitar o botão, uma mensagem oferece a alternativa `!quiz`.
A renderização final no celular requer conferência no cliente do usuário.

### Doações de quiz: prazo de inatividade (05/12/2026)

Novas doações por `!quiz dar @pessoa N` precisam de uso em até **10 minutos**.
Os usos doados são consumidos antes da cota normal. Cada abertura de uma nova
pergunta com um uso doado renova o prazo do saldo doado restante por mais dez
minutos. Ao completar dez minutos sem esse uso, todo o saldo doado restante
expira. A validade continua limitada à meia-noite de Brasília.

Exemplo: recebeu 10 usos às 14h; abriu uma pergunta às 14h08; os 9 restantes
passam a vencer às 14h18. Sem nova abertura antes desse horário, os 9 expiram.
Uma nova doação soma ao saldo doado ainda válido e reinicia seu prazo.
`!perfil` e `!usos` mostram quantidade doada e horário de vencimento. Consultas,
respostas, tentativas de abrir uma rodada já existente e apostas não renovam o
prazo. Débitos em jogos consomem o saldo como antes, sem renovar a validade.
Prêmios de jogos continuam com validade diária e não recebem o prazo de inatividade.

O controle é persistente e compartilhado por telefone/LID verificado no mesmo
grupo. Limites dos admins e orçamentos de distribuição são preservados.
`!zerar` renova a cota sem revalidar doações. Extras existentes antes da mudança,
sem informação de origem, conservam a validade anterior; não se tenta adivinhar
quais foram doados ou ganhos. Nenhum ponto, histórico ou saldo é resetado.

### Direito Penal: 200 perguntas novas (05/12/2026)

O acervo tem **2.060 perguntas em 25 temas**, incluindo **220 de Direito Penal
brasileiro**, com quatro alternativas, explicação e referência ao artigo do
Código Penal. Use `!quiz tema penal` ou `!quiz tema direitopenal`; `!quiz acervo`
mostra as quantidades. Há 24 fáceis, 176 médias e 20 difíceis. O tema cobre teoria
do crime, aplicação da lei, penas, prescrição e crimes em espécie.
Referências de revisão em `docs/quiz-direito-penal-references.md`.
A inclusão preserva pontos, usos, histórico e a rodada atual. O menu após o
resultado continua com um único botão: **▶️ Nova pergunta**.

# 🤖 Bot de WhatsApp - Evolution API

`!usos` mostra os usos disponíveis, aberturas do dia, cota do elo, extras e
consumos em jogos dos participantes atuais do grupo. `!precisao` mostra o ranking
de acertos/respostas, com porcentagem, total de tentativas e penalidade adicional
atual. Empates na porcentagem usam o maior total de respostas. Participa quem
tem ao menos uma resposta registrada; os totais aparecem para contextualizar a amostra.
Ambos aceitam página (`!usos 2`, `!precisao 2`), não gastam usos nem notificam os
participantes com menções. Telefones/LIDs verificados são agrupados; antigos
membros não aparecem. Falha ao consultar membros gera aviso, sem inventar saldos.

O anti-spam é individual por pessoa e comando: repetir um comando pode bloquear
somente aquela pessoa naquele comando. Não há bloqueio por volume total do grupo.
Votos de resposta em enquetes de quiz reconhecidas não entram no anti-spam;
continuam sujeitos a prazo, ban, permissões e uma tentativa por rodada. Botões de
menu que abrem comandos continuam protegidos contra repetição. O limite por minuto
do painel/`!config limite` aplica-se agora a repetições da mesma pessoa/comando.

`!zerar` é exclusivo do superadmin: renova a cota diária de quiz de todas as
pessoas apenas no grupo atual, incluindo consumos da cota em jogos. Preserva
extras ainda disponíveis, vínculos de identidade, pontos, elo, ranking, missões,
rodada em andamento e o orçamento global de 50 usos distribuíveis do admin.
Não devolve extras já gastos nem recupera dias anteriores. Funciona mesmo com
o grupo pausado. Repetir a mesma mensagem não renova novamente os usos feitos
depois do primeiro reset; uma nova mensagem `!zerar` executa uma nova renovação.

### Quiz de 6 segundos após o primeiro voto e acervo de 1.260 perguntas (04/12/2026)

O `!quiz` normal prepara a pergunta e envia a enquete. A rodada aguarda sem
prazo até chegar a primeira resposta válida (voto ou `!quiz A`). A partir dela,
abre uma janela de seis segundos; outros votos não reiniciam o prazo. Se a
enquete falhar, a mesma regra vale para a pergunta enviada em texto. Nenhuma resposta
ou pontuação é revelada antes de fechar. O primeiro voto válido fica definitivo,
mesmo que seja alterado ou removido; telefone e LID verificado compartilham essa
tentativa. Depois do prazo, novos votos não contam, mesmo que o cliente ainda
permita tocar na enquete. Os horários de recepção no servidor definem a ordem.

Acertos recebem o valor do nível dividido por 2 a cada colocação, arredondado
para baixo com mínimo de 1: difícil 8/4/2/1/1…, médio 6/3/1/1…, fácil 4/2/1/1….
Os erros mantêm a penalidade do nível e recebem um acréscimo pela precisão
anterior à tentativa: abaixo de 80%, +1; em 60%, +2; em 40%, +3; em 20%, +4,
seguindo a cada vinte pontos percentuais. Primeira resposta sem histórico não recebe acréscimo.
O acréscimo também se aplica aos desafios e à Estrela; revisão continua sem pontos.
O elo conserva o piso zero e a temporada recebe a variação completa.

Resultados e pontuação são gravados na mesma atualização atômica. Após reinício,
uma rodada vencida é apurada uma vez; entrega interrompida fica incerta e não
repete pontuação. `!quiz resultado` recupera o último resultado. Grupos pausados
adiam a apuração/anúncio até a retomada. A Estrela da Sorte mantém sua duração e
premiação especiais; desafios continuam com cinco perguntas e prazo próprio.

Admins do quiz podem `!pausar`, `!continuar`, `!retomar` e `!bot status` no grupo
atual, inclusive retomando um grupo pausado. Não recebem os demais poderes do dono.

`src/content/quizQuestionsV9.js` acrescenta exatamente 240 perguntas autorais:
80 de Política e Ciências Sociais, 60 de História do Brasil, 60 de conhecimentos
gerais sobre o Brasil e 40 de Filosofia. Cada uma tem quatro alternativas e uma
explicação. Total: 1.260 perguntas em 23 temas, consultáveis em `!quiz acervo`.
Use `!quiz tema politica`, `!quiz tema historiabrasil` e `!quiz tema filosofia`.
Nenhum ranking ou consumo é resetado.

No modo aleatório, o histórico de temas impede uma terceira pergunta seguida
do mesmo assunto. Filtros explícitos por tema não aplicam esse bloqueio. Se o
ciclo só tiver perguntas inéditas de um tema bloqueado, uma pergunta de outro
tema já visto quebra a sequência, preservando o restante do histórico.

A enquete do quiz envia `hideParticipantName: true` e `messageVersion: 6`
para a API WhatsMiau, que repassa o campo ao protobuf do WhatsApp. Isso solicita
ocultação dos nomes; a exibição no celular ainda precisa de validação e não
há promessa de esconder contagens de alternativas. O bot continua identificando
os votos para pontuar e mostra os participantes no resultado final.
O menu após o resultado contém somente o botão `▶️ Nova pergunta`; o comando
`!quiz ranking` continua disponível. A API aceita a enquete de uma opção.

Referências de conferência do conteúdo: [Constituição Federal](https://planalto.gov.br/ccivil_03/constituicao/constituicaocompilado.htm),
[IBGE Educa](https://educa.ibge.gov.br/jovens/conheca-o-brasil/territorio/18307-biomas-brasileiros.html),
[Arquivo Nacional](https://www.gov.br/arquivonacional/pt-br/sites_eventos/sites-tematicos-1/brasil-oitocentista/temas-oitocentistas/cabanagem-a-revolucao-das-201cclasses-infimas201d),
[Iphan Pernambuco](https://www.gov.br/iphan/pt-br/superintendencias/pernambuco/patrimonio-imaterial),
[Iphan Pará](https://www.gov.br/iphan/pt-br/superintendencias/para/patrimonio-imaterial)
e [Stanford Encyclopedia of Philosophy](https://plato.stanford.edu/).

### Admin limitado do quiz (04/12/2026)

`!admin` lista com emojis e menções somente superadmins do bot e admins do quiz
presentes no grupo consultado. Não inclui cargos de administrador do WhatsApp
nem lista os responsáveis que não estão no grupo. Qualquer
membro autorizado a usar o bot pode consultar; `!adm` continua sendo o jogo numérico.

Os admins do quiz são o superadmin `5522991013760` (fixo em `src/config.js`) e
os promovidos pelo WhatsApp com `!promove @pessoa` (lista em
`src/data/quiz-admins.json`); o cargo antigo fixo de terceiro foi removido.
Nenhum deles tem poderes de superadmin ou de administrador do
WhatsApp. Podem banir/desbanir usuários comuns do bot, mas não moderar superadmins
ou outros admins do bot. Podem usar `!quiz dar @pessoa QUANTIDADE`, distribuindo
até 50 usos extras por dia, em quantas concessões quiser e somando todos os grupos. O contador é
persistente em `community.json`, renova à meia-noite de Brasília e deduplica a
mensagem; envios concorrentes não ultrapassam 50 usos. O destinatário deve pertencer
ao grupo. Bans, pausas e comandos desativados continuam sendo respeitados.

A cota diária de cada um é a do elo +20, por grupo (Ferro: 25). Presentes ou
ganhos de jogos não permitem abrir mais perguntas que esse teto. O `!perfil`
mostra a cota e quantos usos ainda pode distribuir. Telefone e LID confirmado
compartilham o cargo e os contadores. Nenhum consumo ou ponto anterior é zerado.

Superadmins mantêm aberturas e saldo de quiz ilimitados; `!perfil` informa
"quiz ilimitado". Concessões feitas pelo superadmin não têm o orçamento de 50, nem
os limites antigos de 100 por comando e 1000 de saldo; as quantidades devem
ser inteiros positivos representáveis com precisão pelo JavaScript.
Isso não altera as regras de pontuação, sorteio ou validação dos jogos.

### Missões, conquistas e configuração pelo WhatsApp (03/12/2026)

- `!missoes`: semana de segunda a domingo em Brasília. Objetivos: 12 respostas
  válidas de quiz/desafio, 5 acertos e 5 jogos concluídos. Contam os jogos normais
  `!dado`, `!caraoucoroa`, `!ppt` e todos os jogos no modo `quiz`. Convites,
  cancelamentos, consultas e revisões não contam. Cada resultado é contado uma
  vez. A semana renova segunda às 00h; títulos e total de semanas completas ficam.
- `!conquistas`: sete títulos permanentes por grupo, por acertos, jogos e semanas
  concluídas. `!titulo ID` seleciona um título desbloqueado para `!perfil`, `!me`
  e `!profile`; `!titulo remover` retira. Prêmios são cosméticos, sem alterar
  pontuação, saldos ou limites. Contagem nova, sem migração de histórico.
- `!ajuda`: menu de categorias. Exemplos: `!ajuda quiz`, `!ajuda jogos`,
  `!ajuda perfil`, `!ajuda cartas`, `!ajuda grupo`, `!ajuda figurinhas`,
  `!ajuda esportes`, `!ajuda admin`, `!ajuda outros`. `!ajuda tudo` divide a lista
  em mensagens menores. Opções desativadas e comandos sem permissão são ocultados.
- `!config`: administrador real do grupo ou dono pode consultar as opções,
  usar `!config comandos`, `!config ativar NOME`, `!config desativar NOME`,
  `!config intervalo 10` (1–120 segundos por pessoa/comando) e `!config limite 30`
  (1–100 repetições/min por pessoa e comando). `!config intervalo padrao` e `!config limite padrao`
  voltam aos limites globais do painel. Alterações são atômicas e afetam só o
  grupo atual. Comandos do dono, ajuda, config e cancelamento são protegidos.
  Pausar/retomar e banir continuam exclusivos do dono; um grupo pausado precisa
  ser retomado por ele antes de usar config. O título de `!adm` não dá permissão.

Missões, títulos e vínculos verificados de identidade ficam em `community.json`;
ajustes do grupo em `operations.json`. Ambos entram nos backups existentes.
Testes isolados: `node --experimental-test-module-mocks --test test/engagement.test.js`.

### Avisos de gols do Brasileirão

`!sonho` acompanha exclusivamente a rodada final de 02/12/2026: placares,
projeção do Z4 e cenários para Grêmio, Inter, Mirassol e Botafogo. Calcula os
20 clubes usando a base congelada após 37 jogos em `src/content/relegation2026.json`,
sem somar a rodada novamente numa tabela já atualizada. Inclui Corinthians na
comparação e marca empates na linha de corte como pendentes de confronto direto/cartões.
Não promete resolver esses critérios sem dados. Placares usam o cache de 30 segundos.
Após essa data, orienta usar os comandos atuais.

Referências dos cenários: [Itatiaia](https://www.itatiaia.com.br/esportes/futebol/futebol-nacional/brasileirao-serie-a/os-cenarios-na-luta-contra-o-rebaixamento-na-ultima-rodada-da-serie-a-do-brasileiro/),
[ge](https://ge.globo.com/rs/futebol/brasileirao-serie-a/noticia/2026/12/01/gre-nal-indireto-gremio-e-inter-podem-influenciar-rebaixamento-do-rival-veja-cenario.ghtml)
e [regulamento CBF](https://stcbfsiteprdimgbrs.blob.core.windows.net/img-site/cdn/REC_Brasileiro_Serie_A_2026_c984f8cf05.pdf).

Use `!gols` para todos os placares de hoje (ao vivo, encerrados e agendados),
`!brasileirao` para priorizar jogos ao vivo e `!tabelabrasileirao` para a classificação.
As consultas usam `site.web.api.espn.com`, acessível pela VPS.

O bot consulta a ESPN a cada 30 segundos e envia mudanças de placar exclusivamente
ao grupo É o kikas (`557399910230-1628371824@g.us`). O atraso também depende da
atualização da fonte. A primeira consulta só registra o placar, sem anunciar gols
antigos. Correções de placar são identificadas como revisão/VAR. Grupos pausados
ou com `brasileirao` desativado não recebem avisos nem acumulam alertas.
O estado fica em `src/data/footballGoals.json`, preservado entre reinícios e incluído
no backup de dados. Uma entrega incerta é registrada no painel e não é reenviada
automaticamente para evitar duplicação. Vários gols entre consultas aparecem em
um único aviso com o placar atualizado.

Bot de WhatsApp refatorado para usar Evolution API com suporte apenas para grupos.

## 🚀 Funcionalidades

### ⚽ Futebol
- `!libertadores` - Jogos ao vivo da Libertadores
- `!sulamericana` - Jogos ao vivo da Sul-Americana
- `!brasileirao` - Jogos ao vivo do Brasileirão
- `!tabelabrasileirao` - Tabela do Brasileirão
- `!tabelalibertadores` - Tabela da Libertadores

### 🎮 Valorant
- `!rank [nome#tag]` - Rank de um jogador
- `!vctamericas` - Informações do VCT Americas

### 🎲 Jogos
- `!dado` - Rola um dado (1-6)
- `!caraoucoroa` - Cara ou coroa
- `!ppt [pedra/papel/tesoura]` - Pedra, papel ou tesoura

### 😄 Diversão
- `!gato` - Foto aleatória de gato
- `!chat [mensagem]` - Conversa com IA

### 📱 Outros
- `!sticker` - Converte imagem em sticker
- `!everyone` - Marca todos do grupo
- `!ping` - Verifica se o bot está online
- `!ajuda` - Mostra a mensagem de ajuda

## ⚙️ Instalação

1. Clone o repositório
2. Instale as dependências:
```bash
npm install
```

3. Configure o arquivo `.env` com suas credenciais
4. Configure o webhook na Evolution API para: `http://seu-ip:9105/webhook`
5. Inicie o bot:
```bash
npm run dev
```

## 🔧 Configuração

Renomeie `.env.example` para `.env` e preencha com suas credenciais.

## 📝 Observações

- O bot funciona **apenas em grupos**
- Mensagens privadas são ignoradas
- Certifique-se de que a instância da Evolution API está ativa

## 🛠️ Tecnologias

- Node.js
- Express
- Evolution API
- Google Gemini AI
- Axios

## Integração CriarDash

A instância é fixa: `general`. Configure as credenciais no `.env` local.
Textos são publicados em `whatsapp_notifications`; documentos em `whatsapp_pdf`,
com o objeto `evolution` e `prioridade`. Imagens usam diretamente
`/v1/message/sendMedia/general` com `mediatype: image`, para aparecerem como foto no WhatsApp.
A confirmação RabbitMQ significa entrada na fila; a entrega depende do consumidor.
As filas precisam existir. Respostas pela fila são textos simples, sem citação.

```bash
node scripts/whatsapp.js status
node scripts/whatsapp.js queues
# Somente se a instância ainda não existir:
node scripts/whatsapp.js create
# Para parear, se não estiver conectada:
node scripts/whatsapp.js connect
npm start
```

O comando connect salva `whatsapp-qrcode.png`. Apenas o estado `open` significa conectado.
Configure o recebimento de mensagens da instância para a URL pública deste bot,
`https://SEU-ENDERECO/webhook` (servidor local na porta 9105).
Webhooks identificados com outra instância são ignorados.

Figurinhas, menções e consultas de grupo/mídia continuam usando os endpoints
Evolution originais (`/message`, `/group`, `/chat`); esses recursos dependem de
compatibilidade do gateway e não fazem parte do contrato das filas fornecido.
APIs de IA e futebol exigem suas próprias chaves no `.env`.

## VPS

Instalação em `/opt/bot-whatsapp-gelado` na VPS `5.252.54.231`.
Container: `bot-whatsapp-gelado`, porta `9105`, reinício automático.
Dados persistentes: `/opt/bot-whatsapp-gelado/src/data`.
O webhook exige o header `x-webhook-secret` igual ao `WEBHOOK_SECRET` do `.env`.
Logs: `docker logs --tail 100 bot-whatsapp-gelado`.

Webhook publicado sem domínio: `https://5.252.54.231:9445/webhook`.
Certificado Let's Encrypt para IP, com renovação verificada a cada seis horas
por `/etc/cron.d/whatsapp-bot-ip-cert`. Configuração Nginx e script de renovação
estão em `deploy/`. ACME usa a porta 80; HTTPS do bot usa 9445.

## Esportes sem chave paga

`!brasileirao`, `!libertadores` e `!sulamericana` consultam os placares públicos
ESPN: priorizam jogos ao vivo, depois os de hoje, e buscam os próximos sete dias
quando não há partida hoje. Horários em Brasília. Jogos agendados não exibem
placar fictício. `!tabelabrasileirao` mostra pontos, jogos, vitórias e saldo;
`!tabelalibertadores` mostra a fase de grupos, identificada por temporada.
`!vctamericas` consulta eventos atuais/próximos e classificatórias no VLR.gg.
`!vlr` foi preservado. `!rank` continua na integração individual preexistente.
Não é necessário `API_FUTEBOL_KEY` para esses comandos.
Cache: placares por 30 segundos, tabelas e eventos por cinco minutos.
Fontes públicas sem garantia de disponibilidade: em falhas o bot avisa para
consultar novamente, sem inventar resultados. Testes: `node --test test/sports.test.js`.

## Administração e proteção

Painel: `https://5.252.54.231:43867/admin/`. Senha fixa definida em `src/config.js`,
conforme configuração do dono; sessão de oito horas em cookie HttpOnly, Secure em produção e SameSite.
O painel permite sincronizar os grupos, pausar cada grupo, escolher seus comandos,
configurar intervalo por pessoa e comando (padrão 5 s) e limite por pessoa/comando (20/min),
criar/cancelar agendamentos e consultar erros e cópias de segurança.
Desative “Ativar automaticamente grupos novos” para aprovar novos grupos manualmente.
Grupos já existentes mantêm suas opções.

O dono é a própria conta conectada (`fromMe`) e os IDs de `BOT_OWNER_IDS`.
`!make`, `!ban` e `!clear` são exclusivos do dono; o reset exige `!clear confirmar`.
`!everyone` e `!cron` exigem dono ou administrador real do grupo.
`!adm` concede apenas título de jogo: nunca concede esses poderes.
Os bans, comandos personalizados e limites dos jogos continuam globais, como no projeto original.

Mensagens repetidas são ignoradas pelo ID, guardado por 24 horas (até 10 mil IDs).
Configurações em etapas duram dez minutos, ficam vinculadas à pessoa/grupo e podem
ser abandonadas com `!cancelar`. Agendamentos concluídos são persistentes em
`schedules.json`, retomam após reiniciar e tentam novamente até três vezes em falhas.
Um envio interrompido por reinício fica como “Confirmar entrega”, para evitar
repetição automática. A confirmação de texto é publicação na fila, não recibo do WhatsApp.
Grupos pausados ou com `cron` desativado suspendem os agendamentos até reativação.

Figurinhas usam mídia recebida pelo webhook (base64 habilitado): fotos são convertidas
para WebP; vídeos usam FFmpeg, até seis segundos, entrada máxima de 12 MB.
Mídia recente pode ser citada por até 24h, com cache limitado a 30 mídias / 60 MB;
para mídia antiga, reenvie com `!sticker` na legenda.

Monitoramento a cada minuto: conexão da instância e consumidores de ambas as filas.
Ative os avisos do navegador na aba Monitoramento; eles funcionam com o painel aberto.
Não há envio de alertas externos sem configurar um canal independente do WhatsApp.
Erros aparecem no painel, sem credenciais. O comando de IA avisa quando não há chave configurada.

Backup automático na inicialização e a cada dia (verificação a cada hora), com até
30 arquivos em `src/data/backups/`. O painel permite criar e baixar cópias.
Os backups incluem dados, configurações e mídias do bot; o `.env` fica fora e precisa
ser guardado separadamente. Baixe cópias para outro computador para proteção contra
perda da VPS. Restauração administrativa:

```bash
/opt/bot-whatsapp-gelado/restore-backup.sh backup-AAAA-MM-DD....json.gz
```

O script para o bot, valida o arquivo, cria um backup prévio, restaura os JSONs
e reinicia. Agendamentos pendentes restaurados exigem revisão para evitar reenvio.
Testes isolados: `npm test` (transportes simulados nos testes de comandos, sem mensagens reais).

O painel usa exclusivamente a porta HTTPS 43867, com senha fixa no backend.
`/admin` não é servido na porta 9445 do webhook, e a porta interna 9105 é
publicada apenas em loopback na VPS.

### Figurinhas com som

O WhatsMiau em `84.247.142.27` foi ampliado com o campo opcional `audio` no
`/v1/message/sendSticker/:instance`, usando o suporte nativo do fork Whatsmeow
v1.3.7 já instalado. O patch e os detalhes estão em `integrations/whatsmiau/`.
Envie um vídeo com áudio (até 12 MB) com `!stickersom` na legenda, ou responda
um vídeo recente com `!stickersom`. `!sticker som` é um atalho equivalente.
O bot usa até seis segundos, gera WebP 512x512 até 500 KiB e áudio Ogg/Opus
sincronizado. A API envia uma única figurinha, com áudio embutido no campo 26.
O celular que recebe precisa ter uma versão do WhatsApp com suporte ao recurso.
Para figurinhas sem áudio, use `!sticker` normalmente.

## Novos comandos de grupo

- `!enquete Pergunta | Opção 1 | Opção 2`: votação nativa de escolha única; de 2 a 10 opções diferentes.
- `!lembrete 30m mensagem`: lembrete direto; aceita m, h ou d (1 minuto a 365 dias), até dez pendentes por pessoa/grupo. `!lembrete listar` e `!lembrete cancelar ID` gerenciam os próprios lembretes. O dono pode cancelar qualquer lembrete do grupo pelo ID ou pelo painel.
- `!aniversario cadastrar DD/MM`: registra a própria data naquele grupo; `!aniversario lista` e `!aniversario remover`. Parabéns às 9h de Brasília, uma vez por pessoa/ano; se o bot voltar após as 9h, ainda verifica os aniversários do dia. Em anos sem 29/02, comemora em 28/02. Avisos respeitam os grupos e comandos habilitados.
- `!sorteio @pessoa1 @pessoa2`: sorteio com aleatoriedade criptográfica entre os mencionados, sem duplicatas.
- `!quiz`: pergunta por 60 segundos, enviada como enquete nativa; votar na enquete ou usar `!quiz A` (A/B/C/D) responde. Vale o primeiro voto: trocar o voto depois não muda a resposta. Se a enquete falhar, a pergunta sai em texto como antes. Votos só são lidos com o patch `poll-cache` do WhatsMiau (ver `integrations/whatsmiau/`). Uma tentativa por pessoa; o primeiro acerto encerra a rodada e ganha 4, 7 ou 10 pontos conforme o nível. `!quiz ranking` mostra o top 10 exclusivo daquele grupo; `!quiz parar` exige administrador real ou dono. Banco local de 228 perguntas, sem API paga.

Lembretes usam a fila persistente de agendamentos e obedecem à permissão de
`lembrete`, independentemente de `cron`. Aniversários e pontuação ficam em
`community.json`, incluído nos backups. A confirmação de envio via fila continua
sendo publicação, não recibo do telefone. Em entregas de aniversário interrompidas
ou incertas, o monitoramento registra o problema, sem repetição automática.
As operações de consulta/resposta dos novos comandos usam intervalos próprios:
abrir o quiz não bloqueia a primeira resposta nem a consulta ao ranking.

## !make com figurinha e áudio

Use `!make morf`, depois envie a figurinha. Texto e figurinhas estáticas, animadas
e com som são aceitos. Para reutilizar uma figurinha recente do bot, também é
possível responder a ela com `!make morf`. O som é salvo junto à imagem, não como
mensagem separada. Refazer um comando atualiza seu conteúdo; nomes de comandos
nativos ficam reservados. Comandos existentes em texto continuam compatíveis.

### Meu perfil

Use `!me` (ou `!profile`) para consultar seu saldo diário de `!random`, reações, disponibilidade de jogos e presentes e tempo até a renovação às 00h de Brasília. Cada grupo tem suas próprias cartas, votos, ranking e saldos: 5 `!random` e 3 reações por usuário/dia. Jogos, presentes e apostas afetam apenas o grupo atual. Os prêmios continuam podendo recuperar usos consumidos até esses limites. Na migração, cartas e pontuação histórica permanecem apenas no grupo de cadastro; o estado global antigo fica preservado em `imageRank.json` no campo `legacy`, e os consumos e mensagens de votação antigos não são reutilizados. Use um novo `!random` para receber uma carta votável.

### Identificação nos duelos e quiz variado

Os quatro duelos (`!duel`, `!parimpar`, `!dueldado` e `!jokenpo`) conferem a correspondência entre telefone e LID nos participantes fornecidos pelo WhatsMiau. O aceite usa o mesmo saldo do telefone e também reconhece desafios antigos salvos com LID. Um terceiro continua sem poder aceitar. Se a consulta de participantes falhar, o desafio é preservado para tentar novamente.

O `!quiz` usa 228 perguntas em 16 temas, com dificuldade maior, alternativas embaralhadas, 60 segundos e pontuação por dificuldade (fácil: 4, médio: 7, difícil: 10). Alterna temas sempre que possível e só reinicia a lista de perguntas depois de esgotar o banco, mantendo o histórico por grupo entre reinícios. Os rankings existentes são preservados.

Referências consultadas para parte das perguntas factuais: [unidades SI do BIPM](https://www.bipm.org/en/measurement-units/si-base-units), [Vênus na NASA](https://science.nasa.gov/venus/venus-facts/), [Netuno na NASA](https://science.nasa.gov/neptune/neptune-facts/), [Revolta dos Malês na Câmara dos Deputados](https://www2.camara.leg.br/a-camara/programas-institucionais/experiencias-presenciais/parlamentojovem/noticias_para_voce/pjb-na-historia-a-revolta-dos-males) e [Guernica no Museo Reina Sofía](https://www.museoreinasofia.es/colecciones/obra/guernica/?id=322).

O quiz inclui Introdução ao cálculo (limites, limites laterais, continuidade, derivadas e integrais básicas) e Introdução à programação (exemplos em JavaScript, condicionais, laços, funções, recursão e arrays). As novas perguntas indicam dificuldade intermediária ou difícil.

Arquitetura e Organização de Computadores também participa da rotação: CPU, registradores, ULA, memória, cache, localidade, pipeline, dependências, DMA, MMU, endianness e cálculos de endereçamento, CPI e clock.

### Estudo, temporadas, desafios e álbum

- `!quiz temas` lista os temas. `!quiz tema calculo`, `!quiz tema programacao dificil`, `!quiz dificuldade medio` e `!quiz aleatorio` selecionam as próximas rodadas do grupo. O filtro fica salvo entre reinícios; uma rodada aberta precisa terminar antes da troca. Nem todo tema tem perguntas nos três níveis.
- Cada uma das 228 perguntas tem uma explicação, mostrada após o acerto ou ao expirar. Um erro ainda não revela a resposta durante a rodada.
- `!revisao` abre uma questão errada sua, naquele grupo, por até cinco minutos. Responda com `!revisao A` (B/C/D). O treino explica qualquer resposta, retira a questão da revisão quando você acerta e não dá pontos. Os erros antigos anteriores à atualização não são inferidos.
- `!desafio @pessoa` convida para cinco perguntas. O destinatário aceita com `!desafio aceitar` em até cinco minutos. Só os dois participantes podem usar `!desafio A` (B/C/D), uma vez por pergunta. A resposta e explicação só aparecem depois de ambos responderem ou após 60 segundos. Cada acerto dá 4, 7 ou 10 pontos conforme o nível, tanto para o quiz e temporada quanto para o placar do confronto. O vencedor é decidido pela soma dos pontos, e o total de acertos também é exibido. Há empate quando necessário. `!desafio status` recupera a pergunta/placar; `!desafio cancelar` está disponível aos participantes ou dono. O estado persiste e os temporizadores respeitam os grupos e comandos pausados.
- `!temporada` mostra o ranking do mês de Brasília. `!temporada AAAA-MM` consulta outro mês e `!temporada historico` mostra os medalhistas. Ao virar o mês, os três primeiros ganham medalhas históricas no perfil. Não há reset do ranking geral; a temporada começa a contabilizar novos acertos a partir desta atualização, sem redistribuir pontos antigos.
- `!me`, `!perfil` e `!profile` mostram saldo, coleção, vitórias dos duelos, pontuação do quiz, posição geral no grupo, precisão/temas, desafios, revisão pendente e medalhas. Estatísticas novas começam com a atualização; pontuações anteriores ficam preservadas.
- Cada `!random` entregue passa a adicionar um exemplar da carta ao seu `!album`. A raridade (Comum, Rara, Épica, Lendária) é fixa por ID da carta; o sorteio continua uniforme entre as imagens do grupo e não promete probabilidades de raridade. Cartas anteriores continuam no baralho, sem inventar posse retroativa. `!album 2` pagina, `!album ver ID` mostra um exemplar seu, `!trocar @pessoa SEU_ID ID_DELA` oferece uma carta de cada lado. IDs vêm do álbum de cada participante. `!trocar aceitar ID` valida e transfere os dois exemplares na mesma gravação, só para o destinatário; `!trocar cancelar ID` cancela. Propostas duram dez minutos e não reservam cartas; se faltar uma carta no aceite, nada é transferido. Não há trocas entre grupos nem gasto de saldo na troca.
- No painel, **Atividade e quiz** filtra por grupo, mostra os comandos mais usados e uso diário por 31 dias, precisão por tema e latências. “Processamento” mede até o encaminhamento da resposta, não a entrega no celular. “Chegada” usa o timestamp do WhatsApp até a recepção no bot, e “Espera” mede a fila local. P95 usa até 300 amostras recentes. Não se guardam textos dos comandos nem contatos na telemetria.

Os dados continuam em `community.json` e `imageRank.json`; a telemetria usa `activity.json`, incluído no backup normal. Faça backup desses arquivos juntos. As permissões dos comandos novos podem ser configuradas por grupo no painel.

### Ampliação e pontuação de 30/11/2026

Foram adicionadas 100 perguntas: 20 de Geografia, 15 de League of Legends, 15 de Valorant, 40 de Conhecimentos gerais e 10 de Matemática/Lógica. São 70 médias, 18 fáceis e 12 difíceis entre as novas questões. Todas possuem explicação e quatro alternativas.

Use `!quiz tema lol`, `!quiz tema valorant`, `!quiz tema geral` ou `!quiz tema geografia`. Os níveis são `!quiz dificuldade facil`, `medio`, `dificil` ou `todos`. O nome antigo `intermediario` continua funcionando como sinônimo de médio, inclusive nos filtros já salvos.

Fácil vale **4**, médio vale **7** e difícil vale **10 pontos**. Isso vale no ranking geral, na temporada e no placar dos desafios; uma revisão continua sem pontos.

O reset solicitado é executado uma única vez, com o bot parado, por `node scripts/reset-quiz-scores.js --confirmar --id quiz-pontos-20261130`. Ele limpa a pontuação geral de todos os grupos e as temporadas abertas, cancela rodadas/desafios em andamento e preserva cartas, saldos de random/reações, permissões, estudo e temporadas históricas já encerradas. O marcador em `community.json` impede que repetir o mesmo ID apague pontos conquistados depois. O reset não roda automaticamente ao iniciar o bot.

Perguntas dos jogos conferidas em páginas oficiais da Riot: [guia de LoL](https://www.leagueoflegends.com/pt-br/how-to-play/), [campeões de LoL](https://www.leagueoflegends.com/pt-br/champions/), [guia de VALORANT](https://playvalorant.com/pt-br/news/announcements/beginners-guide/) e [agentes de VALORANT](https://playvalorant.com/pt-br/agents/). Evitamos preços, números de balanceamento e contagens de personagens que mudam com atualizações.

### Penalidade por erro

### Estrela da Sorte (30/11/2026)

Uma pergunta difícil que vale pontos em dobro (+16) para o primeiro acerto, com erro normal (−3). Dura 90 segundos e não gasta o limite diário. Só cai nos grupos de `STAR_GROUPS` (padrão: É o kikas, `557399910230-1628371824@g.us`), com o bot ligado, o quiz liberado e quiz jogado nos últimos 3 dias. Cai 2 vezes por dia em horário sorteado, uma entre 10h e 16h e outra entre 16h e 22h de Brasília. Primeiro sai o aviso ("algo está brilhando no céu"), e a pergunta cai de 1 a 5 minutos depois, com anúncio e enquete. Se houver uma pergunta aberta na hora, a estrela espera ela terminar, e quando ninguém acerta sai uma mensagem própria de estrela apagada. O dono usa `!star` de qualquer grupo: com um só grupo liberado vai direto; com vários, escolhe por enquete (só o voto do dono conta), por `!star N` ou por `!star aqui`. `!perfil` mostra as estrelas capturadas. Código em `src/services/starService.js` e `src/commands/star.js`.

### Novas perguntas e notas da atualização (30/11/2026)

Depois, mais 200: 50 de Mundo Pop (divas e cultura pop, `!quiz tema pop` ou `divas`) e 150 de Futebol (`!quiz tema futebol`), em `src/content/quizQuestionsV7.js`, totalizando 620. As de futebol evitam fatos que podem ter mudado com a Copa de 2026, como recordes e "maior campeão". Antes, o banco tinha passado de 228 para 420 perguntas: +100 de conhecimentos gerais, +20 de Valorant, +12 de League of Legends, +30 de Direito e Constituição (CF/88) e +30 de Farmácia, todas com explicação (`src/content/quizQuestionsV6.js`). Os temas novos são `!quiz tema direito` (ou `constituicao`) e `!quiz tema farmacia`. `!update` (ou `!novidades`) mostra as notas da atualização, mantidas em `src/commands/update.js`. `!perfil` mostra só o perfil do quiz; `!me` e `!profile` continuam com o perfil completo.

### Elo do quiz (30/11/2026)

Os pontos do quiz viraram elo, no estilo Valorant: Ferro, Bronze, Prata, Ouro, Platina, Diamante, Ascendente, Imortal e Desafiante, cada um com as divisões 3, 2 e 1. Até Prata cada divisão tem 100 pontos (0–100 Ferro 3, 101–200 Ferro 2, 201–300 Ferro 1). Ouro e Platina têm 140 por divisão, e do Diamante para cima são 200. Desafiante 1 começa em 3941 e não tem teto. O elo nunca fica abaixo de 0.

Acerto vale +4 (fácil), +6 (médio) ou +8 (difícil). Erro tira 5, 4 ou 3. Os mesmos valores valem para o desafio e a temporada.

Cada pessoa pode abrir 5 quizzes por dia no Ferro, com +1 por elo acima (Desafiante: 13). O limite é por grupo, conta só quando uma pergunta nova é aberta (pelo `!quiz` ou pelo "Nova pergunta" da enquete) e renova à meia-noite de Brasília. O superadmin não tem limite. Responder não gasta o limite. `!perfil` mostra elo, posição, quanto falta para a próxima divisão e quizzes restantes; `!quiz elos` mostra a tabela.

Valores anteriores: uma resposta errada no quiz ou desafio descontava 3 pontos no nível fácil, 2 no médio e 1 no difícil, tanto do ranking geral quanto da temporada. O placar do desafio recebe o mesmo desconto, ao fechar a pergunta, sem revelar o resultado antes de ambos responderem. O saldo pode ficar negativo. Tentativas repetidas e respostas inválidas não descontam novamente; não responder não gera penalidade. A revisão continua sem ganhos nem perdas. Esta atualização não executa outro reset.

### Superadmin, pausa e banimento

O telefone `5522991013760` é superadmin em `src/config.js`, mesmo quando a mensagem não vem marcada como `fromMe`. Contas do próprio bot (`fromMe`) e os IDs adicionais de `BOT_OWNER_IDS` continuam autorizados. Um LID só recebe essa permissão depois de ser relacionado ao telefone pelos participantes retornados pela API; nome, menção e campos de identidade enviados no texto não concedem acesso.

- `!pausar`: desativa apenas o grupo atual; os demais continuam com suas próprias permissões.
- `!continuar` ou `!retomar`: reativa o grupo atual mesmo quando pausado ou com o comando desmarcado no painel. Esses controles de recuperação são exclusivos do superadmin e não ficam presos ao limite de comandos do grupo.
- `!bot pausar`, `!bot continuar` e `!bot status` são alternativas.
- `!ban @pessoa perm motivo` ou simplesmente `!ban @pessoa`: ban global permanente do bot.
- `!ban @pessoa 24 motivo`: ban global por horas inteiras (1 a 87600).
- `!unban @pessoa`, `!desbanir @pessoa` ou `!ban unban @pessoa`: remove o ban global.

O ban impede comandos, respostas de quiz/desafio, reações de votação e continuação de fluxos por mídia, inclusive em outros grupos. Telefone e LID são gravados juntos, permitindo verificar o bloqueio após reiniciar. Bans antigos são reconhecidos pelo vínculo confirmado pela API e enriquecidos sem alterar seu prazo. Bans temporários expiram automaticamente. O superadmin está protegido contra ban; administradores de grupo não ganham acesso aos controles globais. Banir não remove a pessoa do grupo do WhatsApp.

A pausa usa a mesma permissão persistente do painel; temporizadores e agendamentos continuam respeitando grupos pausados. As listas de comandos desabilitados de cada grupo não são substituídas ao pausar ou retomar. Não há reset de pontos ou saldos nesta atualização.

O superadmin pode usar `!quiz dar @pessoa 5` para conceder usos extras. Novas doações são consumidas antes da cota normal e expiram após dez minutos sem nova abertura com uso doado, com renovação a cada uso e limite à meia-noite de Brasília. O saldo é por grupo, persiste entre reinícios e aparece no `!perfil`. Prêmios de jogos conservam a validade diária. Consultar ou responder uma rodada não consome usos nem renova a doação.

### Jogos valendo usos de quiz e 400 perguntas (02/12/2026)

`!jogosquiz` mostra as regras e prêmios. Acrescente `quiz` e a quantidade (1–20, padrão 1) para apostar usos disponíveis no grupo. Sem `quiz`, os modos existentes continuam funcionando.

| Jogo | Exemplo | Ganho/perda líquidos por uso apostado |
| --- | --- | --- |
| Dado, incluindo `!dice` | `!dado 4 quiz 1` | +5 no acerto (1/6), −1 no erro |
| Cara ou coroa | `!caraoucoroa cara quiz 1` | +1 no acerto, −1 no erro |
| Pedra, papel e tesoura contra o bot | `!ppt pedra quiz 1` | +1 vitória, −1 derrota, 0 empate |
| Desafio numérico | `!adm 42 quiz 1` | Número de 1–100: +99 acerto, −1 erro; não concede cargo |
| Slot | `!slot quiz 1` | +5 trio, +1 par, −1 símbolos diferentes |
| Roleta/roulette, caixa, raspadinha | `!roleta quiz 1` | 45% −1, 25% 0, 25% +1, 5% +3 |
| Tesouro e meteoro | `!tesouro quiz 1` | 45% −1, 25% 0, 25% +1, 5% +5 |

Duelos transferem a quantidade apostada do perdedor ao vencedor, sem retirar nada enquanto o convite aguarda aceite:

- `!duel @pessoa cara quiz 2` → `!duel aceitar quiz`.
- `!dueldado @pessoa 4 quiz 2` → `!dueldado aceitar 2 quiz`; números diferentes; se não sair nenhum dos dois, não há transferência.
- `!jokenpo @pessoa pedra quiz 2` → `!jokenpo aceitar quiz`. A mão de quem aceita é sorteada uniformemente: ver a escolha pública do desafiante não permite escolher uma resposta vencedora.
- `!parimpar @pessoa par quiz 2` → `!parimpar aceitar impar quiz`.
- `!NOME_DO_JOGO cancelar quiz`: um dos participantes cancela o convite. Um duelo de quiz por grupo; expira em cinco minutos ou na virada do dia.

A cota normal do elo e os extras concedidos ou ganhos formam o saldo. Perdas gastam primeiro os extras e depois reduzem a cota normal disponível; ganhos viram extras. Apenas aberturas de perguntas aumentam “quizzes hoje”. Pontos, elo, temporadas, cartas, saldos de random/reações e duelos antigos são preservados. O `!perfil` mostra saldo e usos da cota gastos em jogos. Tanto ganhos quanto perdas ficam no grupo e reiniciam à meia-noite de Brasília.

Telefone e LID verificados compartilham a carteira. O serviço salva resultados e saldos em uma única atualização atômica de `community.json`, verifica saldo antes de sortear e revalida ambos os participantes ao aceitar duelos. Mensagens repetidas não repetem a liquidação; apostas simultâneas não podem gastar o mesmo saldo. Banimentos e permissões de grupo continuam sendo verificados.

`src/content/quizQuestionsV8.js` acrescenta exatamente 400 perguntas autorais com explicações: 20 em cada um dos 20 temas, totalizando 1.020. A atualização preserva o sorteio atual, os filtros e o histórico, sem resetar pontuação. Validação de conteúdo e cálculos em `test/quiz-v8.test.js`.

### Novo nível Difícil (06/12/2026)

As 346 perguntas anteriormente classificadas como Difícil passam a Médio no catálogo,
conservando IDs, gabaritos e histórico. O bloco V11 acrescentou 400 perguntas autorais
avançadas, com explicação, nos 24 temas existentes naquela inclusão. Pontos já registrados não são recalculados.
Consulte [critérios, distribuição e referências](docs/quiz-v11-references.md).

### Proteção contra trocas excessivas de voto

Na mesma enquete aberta do quiz, o primeiro voto estabelece a opção inicial.
A quarta mudança para outra alternativa gera ban global do bot por 5 minutos,
com liberação automática. Repetições da mesma opção, IDs duplicados, opções inválidas,
votos sem alternativa legível, enquetes encerradas ou desconhecidas e o menu
“Nova pergunta / i miss u” não entram na contagem. A regra inclui perguntas da
Estrela da Sorte. O primeiro voto segue sendo a única resposta válida.

Telefone e LID confirmados compartilham a contagem. Cada nova enquete começa
com contador próprio. Contagem e ban são gravados juntos em `imageRank.json`,
sem alterar pontos ou o histórico do quiz. Um ban existente não é encurtado nem
prolongado por novos votos. `!unban` e `!desbanir` continuam funcionando.
O bloqueio impede usar o bot; não remove a pessoa do grupo do WhatsApp.

### Voteban por enquete

Qualquer participante não bloqueado pode usar `!voteban @pessoa`. Só uma votação
pode ficar aberta por grupo; alvo e autor devem ser participantes confirmados.
O prazo é **2 minutos**, contado após a API confirmar o envio da enquete.

- **4 votos SIM de pessoas diferentes:** o alvo recebe ban global do bot por 30 minutos,
  imediatamente no quarto voto, sem esperar o restante do prazo.
- **Menos de 4 votos SIM ao encerrar:** o autor recebe ban global de 10 minutos.
  Administradores do WhatsApp, admins de quiz e superadmins são isentos dessa
  penalidade se tinham essa condição na abertura da votação.
- Só o primeiro voto válido de cada contato conta; telefone e LID não duplicam voto.
  Abrir a votação não registra automaticamente um voto positivo.
- Não é possível votar contra si mesmo, contra contato fora do grupo, contra quem
  já está bloqueado ou contra superadmin protegido. Administradores comuns podem
  ser alvos: a isenção acima é da penalidade por iniciar uma votação sem sucesso.

Os bloqueios expiram automaticamente, sem remover a pessoa do grupo do WhatsApp.
Bans permanentes ou mais longos existentes são preservados. Pontos não são alterados.
Votação, votos, decisão e aplicação do ban ficam persistidos em `imageRank.json`;
a decisão e o ban são gravados atomicamente. O temporizador retoma votações abertas
após reinício. Se o bot ficou desligado além do prazo, encerra ao retornar e o ban
começa no processamento do resultado. Falha ao abrir a enquete cancela sem penalidade;
um envio interrompido antes da confirmação também é cancelado no reinício.
Resultados com entrega incerta não são reenviados automaticamente, evitando duplicação;
o ban já registrado permanece válido. A proteção de 5 trocas do quiz não se aplica
a esta enquete: aqui cada contato tem um único voto definitivo.

### Reset do ranking com rank anterior

`!resetar` é exclusivo dos superadministradores e atua somente no grupo onde for
usado. Sem argumentos e sem executar automaticamente na publicação ou inicialização.
Antes de limpar o ranking, salva a classificação completa de todos os participantes:
posição, pontuação, acertos premiados e o nome do elo vigente naquele momento.
O elo anterior é armazenado, não recalculado se a tabela de elos mudar no futuro.

O ranking geral e a temporada do mês atual recomeçam; os pontos da temporada atual
também ficam arquivados no registro do reset. Os acertos premiados do ranking novo
recomeçam do zero, e a **precisão de todo mundo** (acertos, erros e por tema) é
zerada junto, arquivada no mesmo registro do reset. Revisões,
conquistas, missões e temporadas encerradas continuam preservadas. Rodadas de
quiz/Estrela e desafios que poderiam conceder pontos são cancelados para não
reintroduzir pontuação do ciclo anterior. A rotação das perguntas continua igual.
Cartas, bans, votebans, usos consumidos e extras não são zerados. A cota de quiz
acompanha o elo atual; `!zerar` continua sendo o comando separado para renovar usos.

`!perfil` mostra o elo/pontos atuais e o bloco **Rank anterior**, com posição,
pontos, elo e data do reset. `!me` e `!profile` também mostram esse histórico no
bloco do quiz. Participante sem registro anterior recebe uma indicação explícita.
Contatos são ligados só por telefone/LID verificados ou aliases já persistidos,
nunca pelo nome. Esses vínculos são arquivados junto do ranking, para o histórico
continuar acessível depois da virada da cota diária.

Cada reset mantém seu arquivo histórico em `community.json`; o perfil apresenta
o registro mais recente disponível para aquela pessoa. Reset sem novos registros
não substitui a classificação anterior salva. Arquivo histórico e limpeza são
persistidos na mesma gravação atômica. A mesma mensagem não pode resetar de novo
nem apagar pontos conquistados depois dela. O superadmin pode usar `!resetar`
mesmo com o grupo pausado; outros administradores não ganham essa permissão.

### Tema Bíblia: 200 perguntas

`!quiz tema biblia` (ou `!quiz tema bíblia`) seleciona o novo tema **Bíblia**.
Use `!quiz tema biblia facil`, `medio` ou `dificil` para escolher o nível.
São 100 perguntas do Antigo Testamento e 100 do Novo, distribuídas em 60 fáceis,
120 médias e 20 difíceis, com quatro alternativas e explicação contendo livro,
capítulo e versículo. O acervo completo passa a 2.060 perguntas em 25 temas.

Os enunciados são autorais e as referências foram conferidas no texto bíblico.
A seleção evita questões de interpretação doutrinária e contagens de livros que
dependem do cânon adotado. Usa livros compartilhados pelas principais tradições
cristãs; grafias alternativas de nomes são explicadas quando necessário.
[Referências e critérios](docs/quiz-biblia-references.md).

A inclusão preserva IDs, níveis e explicações das 1.860 perguntas anteriores,
pontos, rank anterior e histórico de rotação. As novas perguntas entram na mesma
prioridade de inéditas por grupo. O filtro salvo vale para as próximas rodadas;
uma rodada já aberta continua com a pergunta que recebeu ao ser criada.

### Proteção contra spam e identificação da pergunta (08/12/2026)

Quatro tentativas de comando em dez segundos no mesmo grupo geram bloqueio global
por cinco minutos. Tentativas negadas pelo intervalo também contam; IDs duplicados
não contam. Admins de quiz estão sujeitos à regra; o superadmin é isento.
O título das perguntas mostra tema e dificuldade, inclusive na Estrela.
