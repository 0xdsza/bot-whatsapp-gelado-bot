import {startVoteBan} from '../services/voteBanService.js';
import {InputError} from '../services/communityStore.js';
import {sendReply} from '../services/evolutionApi.js';
export default async function voteBanCommand(message,instance){
    try{await startVoteBan(message,instance);}
    catch(error){if(!(error instanceof InputError))throw error;await sendReply(instance,message.key.remoteJid,error.message,message.key.id);}
}
