import {readOperations} from '../services/operationsService.js';
import {sendReply} from '../services/evolutionApi.js';
import {listCustomCommands} from '../services/customCommandService.js';
import {isOwner,isGroupAdmin,ownerCommands,groupAdminCommands,moderatorCommands,botControlCommands} from '../services/permissions.js';
import {commands} from './index.js';
import {isQuizAdmin} from '../services/quizAccessService.js';

export const helpCategories = [
    {id:'quiz',label:'🧠 Quiz e estudo',entries:[
        ['quiz','!quiz — 6 segundos após o primeiro voto; só o primeiro voto conta'],['quiz','!quiz A — responde ou vote na enquete'],
        ['quiz','!quiz resultado — último resultado, com os acertos e descontos'],['quiz','!quiz acervo — quantidade de perguntas por tema'],
        ['usos','!usos / !usos 2 — saldo diário de quiz dos participantes do grupo'],
        ['precisao','!precisao / !precisao 2 — ranking de precisão, com acertos e respostas'],
        ['quiz','!quiz tema biblia — 200 perguntas de Antigo e Novo Testamento'],
        ['quiz','!quiz tema politica / historiabrasil / filosofia — temas novos'],
        ['quiz','!quiz temas — assuntos disponíveis'],['quiz','!quiz tema calculo — escolhe um tema'],
        ['quiz','!quiz dificuldade medio — fácil/médio/difícil'],['quiz','!quiz aleatorio — mistura temas e níveis'],
        ['quiz','!quiz ranking / !quiz elos — ranking e limites'],['quiz','!quiz dar @pessoa 10 — distribui até 50 usos extras por dia','quizAdmin'],['revisao','!revisao / !revisao A — treino sem pontos'],
        ['desafio','!desafio @pessoa — disputa de cinco perguntas'],['desafio','!desafio aceitar / A / status / cancelar'],
        ['temporada','!temporada / !temporada historico — ranking mensal']]},
    {id:'jogos',label:'🎮 Jogos e duelos',entries:[
        ['jogosquiz','!jogosquiz — regras de apostas de usos de quiz'],['dado','!dado — rola um dado'],
        ['dado','!dado 4 quiz 1 — aposta 1 uso de quiz'],['caraoucoroa','!caraoucoroa — cara ou coroa'],
        ['ppt','!ppt pedra — joga contra o bot'],['duel','!duel @pessoa cara — duelo de moeda'],
        ['dueldado','!dueldado @pessoa 4 — duelo de dado'],['parimpar','!parimpar @pessoa par — par ou ímpar'],
        ['jokenpo','!jokenpo @pessoa pedra quiz 1 — duelo valendo quiz'],['dice','!dice 4 — dado com prêmios'],
        ...['roleta','caixa','raspadinha','tesouro','slot','meteoro'].map(c=>[c,`!${c} — sorteio com prêmios`]),
        ['adm','!adm 42 — desafio numérico (não concede permissão)'],['gift','!gift — presentes entre participantes']]},
    {id:'perfil',label:'🏆 Perfil, missões e conquistas',entries:[
        ['perfil','!perfil — elo e estatísticas do quiz'],['me','!me — perfil completo'],
        ['missoes','!missoes — objetivos da semana'],['conquistas','!conquistas — títulos e progresso'],
        ['titulo','!titulo sabido — seleciona um título desbloqueado'],['titulo','!titulo remover — remove o título']]},
    {id:'cartas',label:'🃏 Cartas e coleção',entries:[
        ['register','!register — registra uma imagem (envie a foto depois)'],['random','!random — sorteia uma carta para votar'],
        ['carta','!carta 1 — consulta uma carta'],['imgrank','!imgrank — ranking das cartas'],
        ['album','!album / !album 2 / !album ver ID — sua coleção'],['trocar','!trocar @pessoa SEU_ID ID_DELA — propõe troca'],
        ['trocar','!trocar aceitar ID / !trocar cancelar ID']]},
    {id:'grupo',label:'👥 Grupo e lembretes',entries:[
        ['admin','!admin — superadmins e admins do quiz presentes no grupo'],
        ['voteban','!voteban @pessoa — 4 votos SIM em 2 min; ban de 30 min'],
        ['enquete','!enquete Pergunta | Opção 1 | Opção 2'],['sorteio','!sorteio @pessoa1 @pessoa2 — sorteia um participante'],
        ['aniversario','!aniversario cadastrar 15/08 / lista / remover'],['lembrete','!lembrete 30m beber água — lembrete pessoal'],
        ['lembrete','!lembrete listar / !lembrete cancelar ID']]},
    {id:'figurinhas',label:'🎨 Figurinhas e diversão',entries:[
        ['sticker','!sticker — foto/vídeo em figurinha; use na legenda ou responda à mídia'],
        ['stickersom','!stickersom — vídeo em figurinha com som (até 6 segundos)'],
        ['gato','!gato — foto de gato'],['chat','!chat sua mensagem — conversa com IA'],['smurfdomuca','!smurfdomuca — arte']]},
    {id:'esportes',label:'⚽ Futebol e e-sports',entries:[
        ['gols','!gols — todos os placares de hoje do Brasileirão'],['brasileirao','!brasileirao — jogos ao vivo/hoje'],
        ['tabelabrasileirao','!tabelabrasileirao — classificação'],['sonho','!sonho — disputa contra o Z4 na rodada final de 2026'],
        ['libertadores','!libertadores — jogos'],['sulamericana','!sulamericana — jogos'],
        ['tabelalibertadores','!tabelalibertadores — fase de grupos'],['vctamericas','!vctamericas — eventos de Valorant'],
        ['rank','!rank nome#tag — rank individual'],['vlr','!vlr — resultados mundiais']]},
    {id:'admin',label:'⚙️ Administração',entries:[
        ['config','!config — configurações do grupo pelo WhatsApp'],['config','!config desativar gato / !config ativar gato'],
        ['config','!config intervalo 10 / !config limite 30 — limites deste grupo'],
        ['everyone','!everyone — menciona todos'],['cron','!cron 30 — agenda texto ou figurinha'],
        ['pausar','!pausar — pausa este grupo (admin do bot)'],['continuar','!continuar — retoma este grupo (admin do bot)'],
        ['bot','!bot status — estado do grupo (admin do bot)'],['make','!make nome — cria comando (dono)'],
        ['star','!star — Estrela da Sorte (dono)'],['ban','!ban @pessoa 24 motivo / !ban @pessoa perm motivo (admin do bot)'],
        ['unban','!unban @pessoa — remove ban (admin do bot)'],['clear','!clear confirmar — reset geral (dono)'],
        ['resetar','!resetar — reinicia pontos e precisão deste grupo e salva o rank anterior (superadmin)'],
        ['promove','!promove @pessoa / !rebaixa @pessoa — promove ou rebaixa admin de quiz (superadmin)','owner'],
        ['zerar','!zerar — renova os usos diários de quiz de todos neste grupo (superadmin)'],
        ['quiz','!quiz dar @pessoa 5 — concede usos extras (dono)','owner']]},
    {id:'outros',label:'📌 Outros e personalizados',entries:[['ping','!ping — verifica o bot'],['update','!update — novidades'],['cancelar','!cancelar — abandona configuração em andamento']]}
];
const normalize=s=>s.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
export function visibleHelpCategories({disabled=[],owner=false,admin=false,quizAdmin=false,custom=[]}={}) {
    const allowed=(c,role)=>!disabled.includes(c)&&(!ownerCommands.has(c)||owner||quizAdmin&&botControlCommands.has(c))&&(!moderatorCommands.has(c)||owner||quizAdmin)&&(!groupAdminCommands.has(c)||admin||owner)&&(role!=='owner'||owner)&&(role!=='quizAdmin'||quizAdmin&&!owner);
    return helpCategories.map(category=>({...category,entries:[...category.entries,...(category.id==='outros'?custom.map(c=>[c,`!${c} — personalizado`]):[])].filter(([c,,role])=>allowed(c,role))})).filter(c=>c.entries.length);
}
export default async function helpCommand(message,instance,args=[]) {
    let owner=isOwner(message),admin=false;
    try { admin=await isGroupAdmin(message,instance); owner=isOwner(message); } catch {}
    const state=await readOperations(),group=state.groups[message.key.remoteJid];
    const custom=(await listCustomCommands()).filter(c=>!Object.hasOwn(commands,c));
    const categories=visibleHelpCategories({disabled:group?.disabledCommands||[],owner,admin,quizAdmin:isQuizAdmin(message),custom});
    const alias={futebol:'esportes',valorant:'esportes',estudo:'quiz',missoes:'perfil',conquistas:'perfil',colecao:'cartas',sticker:'figurinhas',diversao:'figurinhas',administracao:'admin',personalizados:'outros'};
    const requested=normalize(args[0]||'');const key=alias[requested]||requested;
    let text;
    if(!key) text=`🤖 *Comandos Disponíveis*\n━━━━━━━━━━━━━━━━━━\n\nEscolha uma categoria:\n\n${categories.map(c=>`${c.label}\n👉 !ajuda ${c.id}`).join('\n\n')}\n\n📖 !ajuda tudo — lista completa disponível para você.\n📌 As opções respeitam os comandos liberados neste grupo e suas permissões.`;
    else {
        const selected=key==='tudo'?categories:categories.filter(c=>c.id===key);
        text=selected.length?selected.map(c=>`${c.label}\n━━━━━━━━━━━━━━━━━━\n\n${c.entries.map(([,line])=>'• '+line).join('\n')}`).join('\n\n')+'\n\n↩️ !ajuda — outras categorias': '❓ Categoria indisponível. Use !ajuda para ver as opções deste grupo.';
    }
    let part='';
    for(const line of text.split('\n')) {
        if(part.length+line.length+1>3500){await sendReply(instance,message.key.remoteJid,part.trim(),message.key.id);part='';}
        part+=line+'\n';
    }
    if(part.trim())await sendReply(instance,message.key.remoteJid,part.trim(),message.key.id);
}
