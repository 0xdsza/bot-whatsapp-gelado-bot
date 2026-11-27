import { PANEL_PASSWORD } from '../config.js';
import { recordEvent } from './operationsService.js';
export function installErrorLog() {
    const original=console.error.bind(console);
    console.error=(...args)=>{
        const label=typeof args[0]==='string'?args[0].slice(0,160):'Falha no bot';
        const error=args.find(arg=>arg instanceof Error);
        const detail=args.slice(1).filter(arg=>typeof arg==='string').map(arg=>arg.slice(0,240)).join(' ');
        let message=(label+(error?` ${error.message}`:'')+(detail?` ${detail}`:'')).slice(0,700);
        for(const key of ['EVOLUTION_API_KEY','RABBITMQ_PASSWORD','WEBHOOK_SECRET','ADMIN_PASSWORD','ADMIN_SESSION_SECRET','GOOGLE_API_KEY','OPENAI_API_KEY'])if(process.env[key])message=message.replaceAll(process.env[key],'[oculto]');
        message=message.replaceAll(PANEL_PASSWORD,'[oculto]');
        original(message);
        if(!label.startsWith('Falha ao registrar evento'))recordEvent('error',message).catch(()=>original('Falha ao registrar evento.'));
    };
}
