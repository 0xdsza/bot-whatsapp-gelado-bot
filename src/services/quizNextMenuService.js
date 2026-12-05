import {communityStore,groupState} from './communityStore.js';
import * as messaging from './evolutionApi.js';
export const QUIZ_NEXT_LABEL='▶️ Nova pergunta';
export const QUIZ_IDLE_LABEL='i miss u';
export async function sendQuizNextMenu(instance,group,roundId){
    const current=(await communityStore.read()).groups[group]?.round;
    if(!current||current.id!==roundId||current.status==='open')return false;
    try{
        const sent=await messaging.sendPoll(instance,group,'Próxima rodada?',[QUIZ_NEXT_LABEL,QUIZ_IDLE_LABEL]);
        if(!sent?.key?.id)throw Error('API não retornou identificador do menu');
        return communityStore.update(s=>{
            const g=groupState(s,group);if(g.round?.id!==roundId||g.round.status==='open')return false;
            g.quizMenu={id:sent.key.id,roundId,kind:'poll',options:[QUIZ_NEXT_LABEL,QUIZ_IDLE_LABEL]};return true;
        });
    }catch(error){
        console.error('Falha ao enviar enquete de próxima pergunta:',error.response?.status||error.message);
        await messaging.sendMessage(instance,group,'▶️ Nova pergunta: envie *!quiz*.',[],{direct:true});
        return false;
    }
}
export async function quizNextButton(group,response,contextInfo){
    const g=(await communityStore.read()).groups[group],menu=g?.quizMenu;
    if(!menu?.buttonId||response?.selectedButtonId!==menu.buttonId||g.round?.id!==menu.roundId||g.round.status==='open')return null;
    if(contextInfo?.stanzaId&&contextInfo.stanzaId!==menu.id)return null;
    return {command:'quiz',pollId:menu.id};
}
