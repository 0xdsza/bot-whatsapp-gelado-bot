import {sendQuizNextMenu} from '../services/quizNextMenuService.js';
import {prepareMessageIdentity,resolveGroupIdentity} from '../services/messageIdentityService.js';
import {setTimeout as delay} from 'node:timers/promises';
import {quizThemes,quizCatalog} from '../services/learningService.js';
import {ELO_TIERS,BASE_DAILY_QUIZZES,eloDivisions,quizPoints,quizPenalty} from '../services/quizScoring.js';
import { sendReply,sendMessage,sendPoll } from '../services/evolutionApi.js';
import { recordEvent } from '../services/operationsService.js';
import { isOwner,isGroupAdmin,isQuizAdmin } from '../services/permissions.js';
import {communityStore} from '../services/communityStore.js';
import {activateTimedQuiz,resultParts} from '../services/timedQuizService.js';
import {canGrantQuiz} from '../services/quizAccessService.js';
import { createSchedule,listReminders,cancelReminder } from '../services/cronService.js';
import { InputError,parsePoll,parseDuration,messageActor,messageMentions,drawWinner,setBirthday,removeBirthday,listBirthdays,startQuiz,grantQuizUses,answerQuiz,quizRanking,stopQuiz,formatQuestion,formatPollIntro,quizPollName,quizPollOptions,attachQuizPoll } from '../services/communityService.js';
const reply=(message,instance,text)=>sendReply(instance,message.key.remoteJid,text,message.key.id);
const safe=handler=>async(message,instance,args)=>{try{await handler(message,instance,args);}catch(error){if(error instanceof InputError)await reply(message,instance,error.message);else throw error;}};
const fullText=message=>message.message?.conversation||message.message?.extendedTextMessage?.text||message.message?.imageMessage?.caption||message.message?.videoMessage?.caption||'';
const body=message=>fullText(message).trim().replace(/^!\S+\s*/, '');
export const enqueteCommand=safe(async(message,instance)=>{
    const {name,values}=parsePoll(body(message));await sendPoll(instance,message.key.remoteJid,name,values);
});
export const lembreteCommand=safe(async(message,instance,args)=>{
    const action=args[0]?.toLowerCase();const group=message.key.remoteJid;const actor=messageActor(message);
    if(action==='listar'){
        const jobs=await listReminders(group,actor);
        await reply(message,instance,jobs.length?'⏰ *Seus lembretes neste grupo*\n\n'+jobs.map(j=>`${j.id.slice(0,8)} • ${new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'}).format(new Date(j.dueAt))}\n${j.preview}`).join('\n\n')+'\n\nHorário de Brasília. Cancelar: !lembrete cancelar ID':'Você não tem lembretes pendentes neste grupo.');return;
    }
    if(action==='cancelar'){
        try{await cancelReminder(group,actor,args[1],isOwner(message));}catch(error){throw new InputError(error.message);}
        await reply(message,instance,'✅ Lembrete cancelado.');return;
    }
    const duration=parseDuration(args[0]);const text=body(message).replace(/^\S+\s*/, '').trim();
    if(!text||text.length>3800)throw new InputError('Escreva a mensagem após o prazo, com até 3800 caracteres.\nExemplo: !lembrete 30m beber água');
    let id;
    try{id=await createSchedule({instance,group,owner:actor,type:'text',content:`⏰ *Lembrete*\n${text}`,dueAt:Date.now()+duration,command:'lembrete'});}catch(error){throw new InputError(error.message);}
    await reply(message,instance,`✅ Lembrete agendado para daqui a ${args[0]}.\nID: ${id.slice(0,8)}\n!lembrete listar • !lembrete cancelar ${id.slice(0,8)}`);
});
export const aniversarioCommand=safe(async(message,instance,args)=>{
    const action=args[0]?.toLowerCase();
    if(action==='cadastrar'){
        await setBirthday(message,args[1]);await reply(message,instance,`🎂 Aniversário cadastrado em ${args[1]} neste grupo. Os parabéns são enviados às 9h de Brasília.\nSe nasceu em 29/02, o aviso ocorre em 28/02 nos anos sem essa data.`);return;
    }
    if(action==='remover'){
        await removeBirthday(message);await reply(message,instance,'✅ Seu aniversário foi removido deste grupo.');return;
    }
    if(['lista','listar'].includes(action)){
        const list=await listBirthdays(message.key.remoteJid);
        await reply(message,instance,list.length?'🎂 *Aniversários do grupo*\n\n'+list.slice(0,80).map(b=>`${String(b.day).padStart(2,'0')}/${String(b.month).padStart(2,'0')} • ${b.name}`).join('\n')+(list.length>80?'\nMostrando os próximos 80.':''):'Nenhum aniversário cadastrado neste grupo.');return;
    }
    throw new InputError('🎂 *Aniversários*\n!aniversario cadastrar 15/08\n!aniversario lista\n!aniversario remover\nCada pessoa cadastra a própria data, por grupo.');
});
export const sorteioCommand=safe(async(message,instance)=>{
    const mentions=messageMentions(message);const winner=drawWinner(mentions);const label=winner.split('@')[0].split(':')[0];
    await sendMessage(instance,message.key.remoteJid,`🎲 *Resultado do sorteio*\n\n🏆 Sorteado(a): @${label}\nParticipantes: ${mentions.length}`,[winner]);
});
export const quizCommand=safe(async(message,instance,args)=>{
    const action=args[0]?.toLowerCase();
    if(action==='dar'){
        if(!isOwner(message))try{await prepareMessageIdentity(message,instance);}catch{}
        if(!canGrantQuiz(message))throw new InputError('🔒 Apenas o superadmin ou um admin de quiz cadastrado pode dar usos extras.');
        if(!isOwner(message)&&!message.key.id)throw new InputError('Mensagem sem identificador. Tente novamente.');
        const mentions=messageMentions(message);
        const maximum=isOwner(message)?Number.MAX_SAFE_INTEGER:50;
        if(mentions.length!==1||args.length!==3||!/^\d+$/.test(args[2]||'')||!Number.isSafeInteger(Number(args[2]))||Number(args[2])<1||Number(args[2])>maximum)throw new InputError(isOwner(message)?'Use !quiz dar @pessoa QUANTIDADE. Mencione uma pessoa e informe um inteiro positivo.':'Use !quiz dar @pessoa QUANTIDADE. Você pode distribuir até 50 usos extras por dia, como quiser.');
        let target;
        try{target=await resolveGroupIdentity(message.key.remoteJid,mentions[0],instance,{refresh:true});}
        catch{throw new InputError('Não consegui conferir o contato. Tente novamente.');}
        if(!target.matched)throw new InputError('A pessoa mencionada precisa estar neste grupo.');
        const actors=[`${target.phone}@s.whatsapp.net`,...target.aliases.filter(id=>id!==target.phone).map(id=>`${id}@lid`)];
        const remaining=await grantQuizUses(message.key.remoteJid,actors,Number(args[2]),Date.now(),{grantor:message,requestId:`${instance}:${message.key.remoteJid}:${message.key.id}`});
        await sendMessage(instance,message.key.remoteJid,`✅ @${target.phone} recebeu ${Number(args[2])} usos extras de !quiz.\nSaldo extra: ${remaining}.\n⏳ Use um quiz doado em até 10 minutos e continue usando ao menos um a cada 10 minutos. Sem uso nesse prazo, todos os doados restantes expiram.\nOs doados são usados primeiro; também expiram à meia-noite neste grupo.`,[`${target.phone}@s.whatsapp.net`]);return;
    }
    if(action==='ranking'){
        const list=await quizRanking(message.key.remoteJid);await reply(message,instance,list.length?'🏆 *Ranking do quiz deste grupo*\n\n'+list.map((s,i)=>`${s.position===0?'👑 0':s.position??i+1}. ${s.name} — ${s.elo} • ${s.points} pts (${s.wins} acertos)`).join('\n'):'O ranking deste grupo ainda está vazio. Comece com !quiz.');return;
    }
    if(action==='resultado'){
        const result=(await communityStore.read()).groups[message.key.remoteJid]?.lastQuizResult;
        if(!result){await reply(message,instance,'Ainda não há resultado de uma rodada de 6 segundos neste grupo.');return;}
        for(const part of resultParts(result.text))await reply(message,instance,part);
        const round=(await communityStore.read()).groups[message.key.remoteJid]?.round;
        await sendQuizNextMenu(instance,message.key.remoteJid,round?.id);return;
    }
    if(action==='parar'){
        if(!isQuizAdmin(message)&&!(await isGroupAdmin(message,instance)))throw new InputError('Apenas administradores do grupo, admins de quiz ou o dono podem parar o quiz.');
        await stopQuiz(message.key.remoteJid);await reply(message,instance,'Quiz encerrado pelo administrador.');return;
    }
    if(/^[abcd]$/.test(action||'')){
        let result;
        try{result=await answerQuiz(message,action,Date.now(),{pollId:message.quizPollId});}
        catch(error){if(message.quizPollId&&error instanceof InputError)return;throw error;}
        if(result.pending)return;
        // Erro não gera mensagem (os pontos são descontados mesmo assim); só o acerto é anunciado.
        if(!result.correct)return;
        if(result.star){await announceWinner(message,instance,`🌠⭐ *${result.name} capturou a Estrela da Sorte!*\nResposta: ${result.answer}\n💡 ${result.explanation}\n🏆 +${result.awarded} pontos (dobro!) • ${result.points} pts • ${result.elo}\n⭐ Estrelas capturadas: ${result.stars}${result.promoted?`\n⬆️ Subiu para *${result.promoted}*!`:''}`);return;}
        await announceWinner(message,instance,`✅ ${result.name} acertou!\nResposta: ${result.answer}\n💡 ${result.explanation}\n🏆 +${result.awarded} pontos • ${result.points} pts • ${result.elo}${result.promoted?`\n⬆️ Subiu para *${result.promoted}*!`:''}`);return;
    }
    if(action==='elos'||action==='elo'){
        const divisions=eloDivisions();
        const lines=ELO_TIERS.map(([tier],i)=>{const d=divisions.filter(x=>x.tier===tier);return `• ${tier} 3→1: ${d[0].min}–${d.at(-1).max??'∞'} pts • ${BASE_DAILY_QUIZZES+i} quizzes/dia`;});
        await reply(message,instance,`🎖️ *Elos do quiz*\n\n${lines.join('\n')}\n\nCada elo tem as divisões 3, 2 e 1. Divisões de 100 pts até Prata, 140 em Ouro e Platina e 200 do Diamante para cima.\nAcerto: fácil +${quizPoints('Fácil')}, médio +${quizPoints('Médio')}, difícil +${quizPoints('Difícil')}. Erro: fácil −${quizPenalty('Fácil')}, médio −${quizPenalty('Médio')}, difícil −${quizPenalty('Difícil')}.\nO limite de quizzes é por pessoa e renova à meia-noite. Veja o seu no !perfil.`);return;
    }
    if(action==='temas'){
        await reply(message,instance,'📚 *Temas do quiz*\n\n'+quizThemes().map(([key,label])=>`• ${key}: ${label}`).join('\n')+'\n\n!quiz tema calculo\n!quiz tema programacao dificil\n!quiz dificuldade medio\n!quiz aleatorio\nOs filtros valem para as próximas rodadas deste grupo. Nem todo tema tem questões nos três níveis.');return;
    }
    if(action==='acervo'){
        const catalog=quizCatalog();await reply(message,instance,`📚 *ACERVO DO QUIZ*\n━━━━━━━━━━━━━━━━━━\n\n${catalog.map(([theme,count])=>`• ${theme}: *${count}*`).join('\n')}\n\n🏆 *${catalog.reduce((n,[,count])=>n+count,0)} perguntas em ${catalog.length} temas*\n🧠 !quiz temas — como escolher\n🆕 !quiz tema biblia • !quiz tema politica • !quiz tema historiabrasil • !quiz tema filosofia`);return;
    }
    let options;
    if(action==='tema'){
        const values=args.slice(1);let difficulty;
        if(['facil','medio','media','dificil','intermediario','todos'].includes(values.at(-1)?.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase())&&values.length>1)difficulty=values.pop();
        const theme=values.join(' ');if(!theme)throw new InputError('Exemplo: !quiz tema calculo. Veja !quiz temas.');
        options={theme:theme==='todos'?null:theme,difficulty};
    }else if(action==='dificuldade'){
        if(!args[1])throw new InputError('Use !quiz dificuldade facil, medio, dificil ou todos.');
        options={difficulty:args[1]==='todos'?null:args[1]};
    }else if(action==='aleatorio')options={theme:null,difficulty:null};
    else if(action)throw new InputError('Use !quiz, !quiz A, !quiz temas, !quiz elos, !quiz ranking, !quiz dar @pessoa 5 ou !quiz parar.');
    const result=await startQuiz(message,Date.now(),options,{unlimited:isOwner(message),timed:true});
    if(!result.existing){
        if(await sendQuizPoll(message,instance,result.round))return;
        await reply(message,instance,formatQuestion(result.round));
        await activateTimedQuiz(message.key.remoteJid,result.round.id);return;
    }
    await reply(message,instance,(result.existing?'Já existe uma pergunta aberta. Conclua esta rodada antes de mudar o filtro.\n\n':'')+formatQuestion(result.round));
});
// O texto vai direto pela API e é aguardado antes da enquete, para chegar primeiro.
// Sem texto, cai na pergunta em texto; sem enquete, a pergunta completa vai em seguida.
async function sendQuizPoll(message,instance,round){
    const group=message.key.remoteJid;const options=quizPollOptions(round);
    try{await sendMessage(instance,group,formatPollIntro(round),[],{direct:true});}
    catch(error){console.error('Falha ao enviar introdução do quiz:',error.response?.data||error.message);return false;}
    try{
        await delay(3000);
        const sent=await sendPoll(instance,group,quizPollName(round),options,{hideParticipantName:true,messageVersion:6});const id=sent?.key?.id;
        if(id&&await attachQuizPoll(group,round.id,id,options))return true;
    }catch(error){
        console.error('Falha ao enviar enquete do quiz:',error.response?.data||error.message);
        await recordEvent('error','Falha ao enviar enquete do quiz; pergunta enviada em texto.');
    }
    await reply(message,instance,'⚠️ Não consegui abrir a enquete. Responda por texto:\n\n'+formatQuestion(round));
    if(round.timed)await activateTimedQuiz(group,round.id);
    return true;
}

// Acerto: anúncio seguido da enquete para a próxima pergunta.
async function announceWinner(message,instance,text){
    const group=message.key.remoteJid;
    try{
        await sendMessage(instance,group,text,[],{direct:true});
        const round=(await communityStore.read()).groups[group]?.round;
        await sendQuizNextMenu(instance,group,round?.id);return;
    }catch(error){console.error('Falha ao enviar menu do quiz:',error.response?.data||error.message);}
    await reply(message,instance,text+'\nEnvie !quiz para outra rodada.');
}
