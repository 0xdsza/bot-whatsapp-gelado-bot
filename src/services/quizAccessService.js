import {QUIZ_ADMIN_NUMBERS,SUPERADMIN_NUMBERS} from '../config.js';
import {isOwner} from './permissions.js';
import {messageIdentity} from './messageIdentityService.js';

export function isQuizAdmin(message) {
    const phone=messageIdentity(message).phone;
    return !!phone&&QUIZ_ADMIN_NUMBERS.includes(phone);
}
export const canGrantQuiz=message=>isOwner(message)||isQuizAdmin(message);
export function quizActorPolicy(actors) {
    const owners=(process.env.BOT_OWNER_IDS||'').split(',').map(s=>s.trim()).filter(Boolean);
    const phones=actors.filter(a=>/^\d+@s\.whatsapp\.net$/.test(a)).map(a=>a.split('@')[0]);
    const unlimited=actors.includes('owner')||phones.some(p=>SUPERADMIN_NUMBERS.includes(p)||owners.includes(p))||actors.some(a=>owners.includes(a));
    return {unlimited,bonus:!unlimited&&phones.some(p=>QUIZ_ADMIN_NUMBERS.includes(p))?10:0};
}
