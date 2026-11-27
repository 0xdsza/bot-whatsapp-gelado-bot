import axios from 'axios';
import { getQueueHealth } from './notificationQueue.js';
import { recordEvent } from './operationsService.js';
let snapshot={checkedAt:null, whatsapp:{state:'unknown',connected:false},rabbit:{ok:false}, lastError:null};
export const getMonitor = () => structuredClone(snapshot);
let checking = null;
export async function checkMonitor() {
    if(checking) return checking;
    checking=(async()=>{
        const previous=snapshot;
        const result={checkedAt:Date.now(),whatsapp:{state:'unknown',connected:false},rabbit:{ok:false},lastError:null};
        try {
            const {data}=await axios.get(`${process.env.EVOLUTION_API_URL}/v1/instance/connectionState/${encodeURIComponent(process.env.EVOLUTION_INSTANCE||'general')}`,{headers:{apikey:process.env.EVOLUTION_API_KEY},timeout:10000});
            const state=data.instance?.state??data.state??data.data?.instance?.state??data.data?.state??'unknown';
            result.whatsapp={state,connected:state==='open'};
        } catch { result.lastError='Não foi possível consultar o WhatsMiau.'; }
        try { const queues=await getQueueHealth();result.rabbit={ok:queues.every(q=>q.consumerCount>0),queues}; }
        catch { result.lastError=[result.lastError,'RabbitMQ indisponível.'].filter(Boolean).join(' '); }
        snapshot=result;
        const healthy=result.whatsapp.connected&&result.rabbit.ok;
        const wasHealthy=previous.whatsapp.connected&&previous.rabbit.ok;
        if(!previous.checkedAt || healthy!==wasHealthy || previous.whatsapp.state!==result.whatsapp.state || previous.rabbit.ok!==result.rabbit.ok) {
            await recordEvent(healthy?'info':'error', healthy?'WhatsApp e filas operacionais.':`Atenção: WhatsApp ${result.whatsapp.state}; filas ${result.rabbit.ok?'operacionais':'sem conexão ou sem consumidores'}.`);
        }
        return getMonitor();
    })().finally(()=>{checking=null;});
    return checking;
}
export function startMonitoring() {
    checkMonitor().catch(e=>console.error('Falha no monitoramento:',e.message));
    const timer=setInterval(()=>checkMonitor().catch(e=>console.error('Falha no monitoramento:',e.message)),60000);timer.unref();return timer;
}
