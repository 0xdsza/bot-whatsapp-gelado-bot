import {sendReply} from '../services/evolutionApi.js';
import {InputError} from '../services/communityStore.js';
import {resetGroupQuizScores} from '../services/quizScoreResetService.js';
import {recordEvent} from '../services/operationsService.js';

export default async function resetarCommand(message,instance,args=[]){
    let text;
    try{
        if(args.length)throw new InputError('Use apenas !resetar para reiniciar o ranking deste grupo e salvar o rank anterior.');
        const result=await resetGroupQuizScores(message,instance);
        if(result.alreadyDone)text='✅ Este reset já foi aplicado. Os pontos ganhos depois dele foram preservados.';
        else{
            await recordEvent('info',`Superadmin reiniciou ranking do quiz no grupo ${message.key.remoteJid}: ${result.players} registros arquivados.`);
            text=`🔄 *RANKING DO QUIZ REINICIADO!*\n\n${result.empty?'Não havia pontuação nova para arquivar. O rank anterior já salvo foi mantido.':`📜 ${result.players} registro(s) com posição, elo e pontos anteriores foram salvos.`}\n🏆 Pontos e acertos premiados do ranking deste grupo recomeçam do zero. A temporada atual também recomeça.\n👤 Use !perfil para ver seu *Rank anterior*.\n📊 A precisão de todo mundo (acertos, erros e temas) também foi zerada e arquivada.\n📚 Revisões, conquistas, usos e temporadas encerradas foram preservados.\n${result.cancelled?'⏹️ Rodadas de quiz/desafios em andamento foram canceladas.\n':''}📌 Vale somente para este grupo.`;
        }
    }catch(error){if(!(error instanceof InputError))throw error;text=error.message;}
    await sendReply(instance,message.key.remoteJid,text,message.key.id);
}
