import fs from 'node:fs';
import path from 'node:path';
import {QUIZ_ADMIN_NUMBERS} from '../config.js';
import {dataDir} from './storage.js';

// Admins de quiz promovidos em tempo de execução pelo superadmin (!promove).
// A lista fica em src/data (bind na VPS) e sobrevive a deploys e reinícios.
const promoted=new Set();
const file=()=>path.join(dataDir,'quiz-admins.json');
const valid=phone=>/^\d{3,15}$/.test(phone);
try{
    for(const phone of JSON.parse(fs.readFileSync(file(),'utf8')).numbers||[])if(valid(phone))promoted.add(phone);
}catch{}
const persist=()=>{
    const target=file(),tmp=`${target}.${process.pid}.tmp`;
    fs.mkdirSync(path.dirname(target),{recursive:true});
    fs.writeFileSync(tmp,JSON.stringify({numbers:[...promoted]},null,2),{mode:0o600});
    fs.renameSync(tmp,target);
};
export const isQuizAdminNumber=phone=>!!phone&&(QUIZ_ADMIN_NUMBERS.includes(phone)||promoted.has(phone));
export const promotedQuizAdmins=()=>[...promoted];
export function promoteQuizAdmin(phone){
    if(!valid(phone))throw new Error('Telefone inválido para promoção.');
    if(QUIZ_ADMIN_NUMBERS.includes(phone))return 'base';
    if(promoted.has(phone))return false;
    promoted.add(phone);persist();return true;
}
export function demoteQuizAdmin(phone){
    if(QUIZ_ADMIN_NUMBERS.includes(phone))return 'base';
    if(!promoted.has(phone))return false;
    promoted.delete(phone);persist();return true;
}
