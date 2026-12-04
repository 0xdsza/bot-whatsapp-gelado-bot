import {sendReply} from '../services/evolutionApi.js';
import {InputError} from '../services/communityStore.js';
import {groupQuizReport,formatUsageReport,formatAccuracyReport} from '../services/quizReportService.js';

export default async function quizReportCommand(message,instance,args=[],command='usos') {
    let text;
    try {
        if(args.length>1)throw new InputError(`Use !${command} ou !${command} 2 para mudar de página.`);
        const report=await groupQuizReport(message.key.remoteJid,instance);
        text=command==='precisao'?formatAccuracyReport(report,args[0]):formatUsageReport(report,args[0]);
    }catch(error){text=error instanceof InputError?error.message:'Não consegui consultar os dados e participantes do grupo agora. Tente novamente em instantes.';}
    await sendReply(instance,message.key.remoteJid,text,message.key.id);
}
