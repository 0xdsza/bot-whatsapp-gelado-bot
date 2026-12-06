import {SUPERADMIN_NUMBERS} from '../config.js';
import {isQuizAdminNumber} from './quizAdminStore.js';
import {isOwner,isQuizAdmin} from './permissions.js';
export {isQuizAdmin} from './permissions.js';

export const canGrantQuiz=message=>isOwner(message)||isQuizAdmin(message);
export function quizActorPolicy(actors) {
    const owners=(process.env.BOT_OWNER_IDS||'').split(',').map(s=>s.trim()).filter(Boolean);
    const phones=actors.filter(a=>/^\d+@s\.whatsapp\.net$/.test(a)).map(a=>a.split('@')[0]);
    const unlimited=actors.includes('owner')||phones.some(p=>SUPERADMIN_NUMBERS.includes(p)||owners.includes(p))||actors.some(a=>owners.includes(a));
    return {unlimited,bonus:!unlimited&&phones.some(p=>isQuizAdminNumber(p))?20:0};
}
