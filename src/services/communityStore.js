import {jsonStore} from './storage.js';
import {actorId} from './operationsService.js';
export const communityStore=jsonStore('community.json',{groups:{}});
export class InputError extends Error {}
export function groupState(state,group){
    const g=state.groups[group] ||= {};
    for(const key of ['birthdays','birthdayDelivery','scores','stats','reviews','seasons'])g[key] ||= {};
    g.recent ||= [];
    return g;
}
export function displayName(message){return String(message.pushName||message.key?.participant?.split('@')[0]||'Participante').replace(/[\r\n*_~`]/g,'').slice(0,60);}
export function messageActor(message){const actor=actorId(message);if(!actor)throw new InputError('Não consegui identificar seu usuário. Tente novamente.');return actor;}

export const quizExtraKey=(daily,actor)=>daily?.extraAliases?.[actor]||actor;
export const quizExtras=(daily,actor)=>daily?.extras?.[quizExtraKey(daily,actor)]||0;
