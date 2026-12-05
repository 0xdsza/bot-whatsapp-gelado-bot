import {communityStore,groupState} from './communityStore.js';
import * as messaging from './evolutionApi.js';
export const QUIZ_NEXT_LABEL='▶️ Nova pergunta';
export async function sendQuizNextMenu(instance,group,roundId){
    const current=(await communityStore.read()).groups[group]?.round;
    if(!current||current.id!==roundId||current.status==='open')return false;
    const buttonId=`quiz-next:${roundId}`;
    try{
        const sent=await messaging.sendButtons(instance,group,'Próxima rodada?',[{type:'reply',displayText:QUIZ_NEXT_LABEL,id:buttonId}]);
        if(!sent?.key?.id)throw Error('API não retornou identificador do menu');
        return communityStore.update(s=>{
            const g=groupState(s,group);if(g.round?.id!==roundId||g.round.status==='open')return false;
            g.quizMenu={id:sent.key.id,roundId,buttonId,kind:'button',options:[QUIZ_NEXT_LABEL]};return true;
        });
    }catch(error){
        console.error('Falha ao enviar botão de próxima pergunta:',error.response?.status||error.message);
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
