import {sendReply} from '../services/evolutionApi.js';
import {InputError} from '../services/communityStore.js';
import {resetDailyQuizUses} from '../services/quizResetService.js';
import {recordEvent} from '../services/operationsService.js';

export default async function zerarCommand(message,instance,args=[]) {
    let text;
    try {
        if(args.length)throw new InputError('Use apenas !zerar para renovar a cota diária de quiz de todos deste grupo.');
        const changed=await resetDailyQuizUses(message,instance);
        if(changed)await recordEvent('info',`Superadmin renovou a cota diária de quiz no grupo ${message.key.remoteJid}.`);
        text=changed?'🔄 *USOS DO QUIZ RENOVADOS!*\n━━━━━━━━━━━━━━━━━━\n\n✅ Todo mundo deste grupo voltou a ter a cota diária completa do próprio elo.\n🎮 Consumos da cota em jogos também foram zerados.\n🎁 Extras ainda disponíveis foram preservados.\n🏆 Pontos, elo, ranking e missões continuam iguais.\n\n📌 Vale somente para este grupo. O orçamento de 50 usos do admin não é renovado.':'✅ Esta solicitação já foi aplicada. Os usos feitos depois dela foram preservados.';
    }catch(error){if(!(error instanceof InputError))throw error;text=error.message;}
    await sendReply(instance,message.key.remoteJid,text,message.key.id);
}
