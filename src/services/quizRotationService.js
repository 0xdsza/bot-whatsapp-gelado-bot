import {quizQuestions} from '../content/quizQuestions.js';
// Histórico por grupo. Datas antigas desconhecidas permanecem nulas, sem inventar horários.
export function ensureQuizQuestionHistory(g){
    g.quizQuestionHistory ||= {};
    if(g.quizQuestionHistoryVersion===1)return g.quizQuestionHistory;
    for(const id of new Set(g.recent||[]))g.quizQuestionHistory[id] ||= {lastAskedAt:null,timesAsked:0,legacySeen:true};
    const old=g.round;
    if(old?.questionId){
        const entry=g.quizQuestionHistory[old.questionId] ||= {lastAskedAt:null,timesAsked:0,legacySeen:true};
        if(Number.isFinite(old.openedAt)&&!Number.isFinite(entry.lastAskedAt))entry.lastAskedAt=old.openedAt;
    }
    g.quizQuestionHistoryVersion=1;
    return g.quizQuestionHistory;
}
export function recordQuizQuestionAsked(g,questionId,now,mode='quiz'){
    const history=ensureQuizQuestionHistory(g),prior=history[questionId];
    history[questionId]={lastAskedAt:now,timesAsked:(prior?.timesAsked||0)+1,legacySeen:!!prior?.legacySeen,lastMode:mode};
    g.recent=[...(g.recent||[]).filter(id=>id!==questionId),questionId].slice(-quizQuestions.length);
}
export function rotationPriorityPool(questions,history){
    const seen=q=>history[q.id]?.legacySeen||Number.isFinite(history[q.id]?.lastAskedAt);
    const unseen=questions.filter(q=>!seen(q));
    if(unseen.length)return unseen;
    // Um registro legado sem data é mais antigo que os registros datados desta versão.
    const last=q=>Number.isFinite(history[q.id]?.lastAskedAt)?history[q.id].lastAskedAt:0;
    const oldest=Math.min(...questions.map(last));
    return questions.filter(q=>last(q)===oldest);
}
