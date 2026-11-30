const normalize=value=>String(value||'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
export function quizDifficulty(value='Difícil'){
    const key=normalize(value);
    if(['facil'].includes(key))return 'Fácil';
    if(['medio','media','intermediario','intermediaria'].includes(key))return 'Médio';
    if(['dificil'].includes(key))return 'Difícil';
    throw new Error('Nível de quiz inválido.');
}
export const quizPoints=value=>({'Fácil':4,'Médio':7,'Difícil':10})[quizDifficulty(value)];

export const quizPenalty=value=>({'Fácil':3,'Médio':2,'Difícil':1})[quizDifficulty(value)];
