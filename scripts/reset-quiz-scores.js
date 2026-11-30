import {resetQuizScores} from '../src/services/learningService.js';
const args=process.argv.slice(2),index=args.indexOf('--id');
if(!args.includes('--confirmar')||index<0||!args[index+1]){
    console.error('Uso: node scripts/reset-quiz-scores.js --confirmar --id IDENTIFICADOR_UNICO');process.exitCode=1;
}else{
    const result=await resetQuizScores({id:args[index+1]});console.log(JSON.stringify(result));
}
