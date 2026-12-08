// Preferência de apresentação por grupo. O registro destacado não ocupa uma
// posição da classificação normal e continua usando pontos/estatísticas reais.
export function pinnedQuizRank(g={}){
    const pin=g.quizPinnedRank;
    if(!pin?.actor||!pin.phone)return null;
    return {...pin,aliases:[...new Set([pin.actor,`${pin.phone}@s.whatsapp.net`,...(pin.aliases||[])])]};
}
export function isPinnedQuizActor(g,actors=[]){
    const pin=pinnedQuizRank(g);return !!pin&&actors.some(actor=>pin.aliases.includes(actor));
}
export function presentedQuizRanking(g,ranking){
    const pin=pinnedQuizRank(g);
    if(!pin)return ranking.map((row,i)=>({...row,position:i+1}));
    const selected=ranking.find(row=>row.actor===pin.actor)||ranking.find(row=>pin.aliases.includes(row.actor));
    const highlighted=selected||{actor:pin.actor,name:pin.name||'Participante',points:0,wins:0};
    return [{...highlighted,position:0},...ranking.filter(row=>!pin.aliases.includes(row.actor)).map((row,i)=>({...row,position:i+1}))];
}

export const quizScoreActor=(g,actor)=>isPinnedQuizActor(g,[actor])?pinnedQuizRank(g).actor:actor;
