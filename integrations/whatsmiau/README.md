# Figurinhas com som no WhatsMiau

Patch sobre a instalação `ef65fd8` em `84.247.142.27:/root/whatsmiau`.
Preserva o fork Whatsmeow v1.3.7 já instalado, que expõe `StickerMessage.Audio`.
A rota `/v1/message/sendSticker/:instance` aceita `audio` opcional como data URI
Ogg/Opus. Com áudio, exige WebP animado 512x512 até 500 KiB, Ogg/Opus até 512 KiB,
duração até dez segundos e diferença de duração até 150 ms. Sem áudio, mantém o
fluxo original. O áudio é carregado como MediaAudio e incluído no campo protobuf
26 da figurinha, com chaves/hashes próprios, sem mandar um áudio separado.

O bot expõe `!stickersom` e `!sticker som`: vídeo até 12 MB, no máximo seis segundos.
Imagens e vídeos sem áudio devem usar o comando normal `!sticker`.
A reprodução de som depende de um cliente WhatsApp que suporte o recurso.

O patch inclui DTO, controlador, envio, validação, Swagger e testes de serialização.
O backup de banco usa a API SQLite de backup, sem apagar ou recriar sessões.

Publicado na API via systemd, preservando as três sessões conectadas e os 14
cadastros existentes. Backup em `/root/backup-whatsmiau/sound-stickers-20261126/`.
Rollback apenas do binário, preservando os dados atuais:
`/root/backup-whatsmiau/sound-stickers-20261126/rollback-binary.sh`.
Os testes Go dos três pacotes envolvidos passaram, inclusive com mídia gerada pelo
FFmpeg; os 26 testes do bot passaram. A reprodução em celular ainda precisa ser
validada pelo usuário em um WhatsApp com o recurso disponível.


Recepção de figurinhas com som: `audioStickerMessage` é desembrulhado antes da
classificação e do download. O webhook de figurinha passa `hasAudio` e `audio`
(data URI Opus), permitindo ao `!make` preservar o áudio. O backup anterior a essa
etapa está em `/root/backup-whatsmiau/make-sound-20261126/`.

### Socket IPv4 por instância (27/11/2026)

`ipv4-socket.patch` adiciona a opção `WHATSAPP_IPV4_INSTANCES=general`.
Somente o transporte de socket das instâncias listadas é trocado para TCP/IPv4;
instâncias com proxy explícito e downloads de mídia mantêm a configuração anterior.
O padrão, sem a variável, continua usando o transporte original. A opção é aplicada
na carga da sessão salva, conexão inicial e reinício da instância.

Na ocorrência investigada, o `!duel aceitar` tinha timestamp de 10:29:50 de Brasília
e só entrou na API às 10:30:57. O bot concluiu o processamento às 10:30:58. Nos
mesmos registros havia timeouts de keepalive e reset de conexão IPv6. IPv4 foi
aplicado como mitigação dessa rota, sem apagar nem solicitar novo pareamento.

Configuração de produção: `/etc/systemd/system/whatsmiau.service.d/ipv4-socket.conf`.
Backup do binário, fonte e snapshot SQLite íntegro:
`/root/backup-whatsmiau/ipv4-socket-20261127/`.
Para voltar ao transporte padrão, retirar a variável do serviço e reiniciar a API.
Não restaurar o banco para reverter somente a configuração de transporte.

Passaram os testes Go de `lib/whatsmiau`, `server/controllers` e `server/dto`,
incluindo seleção apenas das instâncias indicadas, preservação de proxy e conexão
HTTP IPv4 local (com rejeição de destino IPv6). A verificação inicial manteve os
14 cadastros e as mesmas três instâncias abertas. A latência percebida deve ser
acompanhada com tráfego real; não há garantia de eliminar atrasos do WhatsApp.

### Cache de enquetes enviadas pela API (30/11/2026)

`poll-cache.patch` grava no Redis (`poll:cache:<chat>:<id>`, 7 dias) os hashes das
opções de enquetes enviadas por `/v1/message/sendPoll`. O whatsmeow não gera
evento para mensagens enviadas pelo próprio aparelho, então antes o cache só existia
para enquetes de outras pessoas e os votos nas enquetes do bot chegavam no webhook
sem `selectedOptions`. Com o patch, o voto chega em `messages.upsert` com
`message.pollUpdateMessage.vote.selectedOptions` contendo o nome da opção, que o
bot usa para responder o `!quiz` por enquete. Enquetes enviadas antes do patch
continuam sem votos legíveis.

### Quiz: nomes ocultos e menu de uma opção (05/12/2026)

O envio do quiz usa os campos já instalados `hideParticipantName: true` e
`messageVersion: 6`. O teste `tests/poll_features_test.go` confirma que o campo
chega ao protobuf V6 serializado. Isso não comprova a exibição em cada versão do
WhatsApp, nem oculta necessariamente a contagem das alternativas. O bot mantém
identificação para pontuar e publica os nomes no resultado.

`single-option-poll.patch` reduz para uma opção o mínimo aceito pelo DTO e pelo
serviço de envio, permitindo o menu com apenas “Nova pergunta”. O limite de dez
opções permanece. `tests/poll_single_option_test.go` cobre a validação do DTO.
Copiar cada teste ao pacote correspondente do WhatsMiau antes de executar
`go test ./lib/whatsmiau ./server/dto ./server/controllers`.
Backup de fonte e binário anterior: `/root/backup-whatsmiau/quiz-first-vote-20261205/`.
A reversão deve trocar apenas o binário e reiniciar o serviço, preservando o banco.

### Menu de próxima pergunta com botão único (05/12/2026)

O cliente do usuário não exibiu a enquete com uma opção, apesar da aceitação
pela API. O bot passou a usar a rota existente `/v1/message/sendButtons/:instance`
com um botão `reply`. A implementação instalada usa `ButtonsMessage` dentro de
`DocumentWithCaptionMessage` e nós adicionais de `native_flow` para renderização.
O webhook já fornece `buttonsResponseMessage.selectedButtonId`; o bot valida
esse ID contra a rodada e o grupo antes de abrir uma nova pergunta. Nenhuma
alteração adicional no serviço WhatsMiau foi necessária para usar essa rota.
