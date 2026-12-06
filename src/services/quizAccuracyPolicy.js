import {normalizedJid} from './messageIdentityService.js';
import {accuracyPenalty} from './quizScoring.js';

const configuredExemptJids=()=>new Set((process.env.QUIZ_ACCURACY_SURCHARGE_EXEMPT_JIDS||'').split(',').map(v=>normalizedJid(v.trim())).filter(Boolean));
export function appliedAccuracyPenalty(g,actor,correct,attempts,verifiedActor){
    const surchargeExemptJids=configuredExemptJids();
    const verified=normalizedJid(verifiedActor);
    const identity=verified?.endsWith('@s.whatsapp.net')?verified:normalizedJid(actor);
    if(surchargeExemptJids.has(identity))return 0;
    if(!verified?.endsWith('@s.whatsapp.net')&&surchargeExemptJids.has(normalizedJid(g.quizDaily?.extraAliases?.[actor])))return 0;
    return accuracyPenalty(correct,attempts);
}
