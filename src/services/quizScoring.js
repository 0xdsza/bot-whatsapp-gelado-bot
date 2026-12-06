const normalize=value=>String(value||'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
export function quizDifficulty(value='Difícil'){
    const key=normalize(value);
    if(['facil'].includes(key))return 'Fácil';
    if(['medio','media','intermediario','intermediaria'].includes(key))return 'Médio';
    if(['dificil'].includes(key))return 'Difícil';
    throw new Error('Nível de quiz inválido.');
}
export const quizPoints=value=>({'Fácil':4,'Médio':6,'Difícil':8})[quizDifficulty(value)];

export const quizPenalty=value=>({'Fácil':5,'Médio':4,'Difícil':3})[quizDifficulty(value)];
export function accuracyPenalty(correct=0,attempts=0){
    if(attempts<=0||correct*100>=80*attempts)return 0;
    return 1+Math.floor((80*attempts-100*correct)/(10*attempts));
}

// Elo no estilo Valorant: cada elo tem as divisões 3, 2 e 1 (3 é a mais baixa).
// Intervalos dobrados: 100 até Prata, 140 em Ouro/Platina, 200 do Diamante para cima.
// Limites inclusivos: 0–100 Ferro 3, 101–200 Ferro 2...; Desafiante 1 não tem teto.
// Somente classificação: pontos acumulados não são convertidos ou regravados.
export const ELO_TIERS=[['Ferro',100],['Bronze',100],['Prata',100],['Ouro',140],['Platina',140],['Diamante',200],['Ascendente',200],['Imortal',200],['Desafiante',200]];
export const BASE_DAILY_QUIZZES=5;
const ELO_DIVISIONS=(()=>{
    const list=[];let upper=-1;
    ELO_TIERS.forEach(([tier,width],tierIndex)=>{for(const division of [3,2,1]){const min=upper+1;upper+=width+(list.length===0?1:0);list.push({tier,division,tierIndex,label:`${tier} ${division}`,min,max:upper});}});
    list.at(-1).max=null;return list;
})();
export function eloFor(points=0){
    const value=Math.max(0,Math.floor(Number(points)||0));
    const index=ELO_DIVISIONS.findIndex(d=>d.max===null||value<=d.max);const current=ELO_DIVISIONS[index];const next=ELO_DIVISIONS[index+1]||null;
    return {...current,points:value,dailyLimit:BASE_DAILY_QUIZZES+current.tierIndex,next:next?.label||null,toNext:next?next.min-value:null};
}
export const eloDivisions=()=>ELO_DIVISIONS.map(d=>({...d}));
