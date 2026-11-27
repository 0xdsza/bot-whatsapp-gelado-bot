import { randomUUID } from 'node:crypto';
import { sendReply, sendMessage, sendSticker, downloadMedia } from './evolutionApi.js';
import { jsonStore, serialWork } from './storage.js';
import { groupAllows, actorId, recordEvent } from './operationsService.js';
import { startFlow, getFlow, cancelFlow } from './flowService.js';
import { authorizeCommand } from './permissions.js';
const jobs = jsonStore('schedules.json', { jobs: [] });
export function startCronSetup(message, minutes) { startFlow('cron', message, { minutes }); }
export const listSchedules = async () => (await jobs.read()).jobs.map(({ content, ...job }) => ({ ...job, preview: job.type === 'text' ? content.slice(0,100) : 'Figurinha' }));
export async function cancelSchedule(id) {
    return jobs.update(s => { const job = s.jobs.find(j => j.id === id); if (!job || !['pending','failed'].includes(job.status)) throw new Error('Agendamento não pode ser cancelado'); job.status = 'cancelled'; });
}
export async function createSchedule({ instance, group, owner, type, content, dueAt, command = 'cron' }) {
    if (!['cron','lembrete'].includes(command)) throw new Error('Tipo de agendamento inválido');
    if (!Number.isFinite(dueAt) || dueAt <= Date.now() || dueAt > Date.now()+366*86400000 || !['text','sticker'].includes(type) || !content || !group?.endsWith('@g.us')) throw new Error('Agendamento inválido');
    const job = { id: randomUUID(), instance, group, owner, type, content, dueAt, command, status: 'pending', attempts: 0, createdAt: Date.now() };
    await jobs.update(s => {
        if(command==='lembrete' && s.jobs.filter(j=>j.status==='pending'&&j.group===group&&j.owner===owner&&j.command==='lembrete').length>=10) throw new Error('Você já tem dez lembretes pendentes neste grupo.');
        if (s.jobs.filter(j => j.status === 'pending').length >= 100) throw new Error('Limite de 100 agendamentos atingido');
        s.jobs.push(job); s.jobs = s.jobs.filter(j => j.status === 'pending' || (j.finishedAt || j.createdAt) > Date.now()-30*86400000);
    });
    return job.id;
}
export async function handleCronStep(instance, remoteJid, message, messageId) {
    const setup = getFlow('cron', message);
    if (!setup) return false;
    if (!(await authorizeCommand('cron', message, instance)) || !(await groupAllows(remoteJid,'cron'))) { cancelFlow(message); return true; }
    const sticker = message.message?.stickerMessage;
    const media = sticker ? await downloadMedia(instance, message) : null;
    const content = sticker ? media.base64 : message.message?.conversation || message.message?.extendedTextMessage?.text;
    if (!content) { await sendReply(instance, remoteJid,'Envie texto ou figurinha, ou !cancelar.',messageId); return true; }
    const id = await createSchedule({ instance, group: remoteJid, owner: actorId(message), type: sticker ? 'sticker':'text', content, dueAt: Date.now()+setup.minutes*60000 });
    cancelFlow(message);
    await sendReply(instance,remoteJid,`⏰ Agendado para daqui a ${setup.minutes} minuto(s). ID: ${id.slice(0,8)}. Você pode cancelar no painel.`,messageId);
    return true;
}
let running = false;
export async function runDueJobs({ sendText = sendMessage, sendStickerFn = sendSticker, now = Date.now() } = {}) {
    if (running) return;
    running = true;
    try {
        const due = (await jobs.read()).jobs.filter(j => j.status === 'pending' && j.dueAt <= now && (!j.retryAt || j.retryAt <= now));
        for (const job of due) {
            if (!(await groupAllows(job.group,job.command||'cron'))) continue;
            await jobs.update(s => { s.jobs.find(j=>j.id===job.id).status='sending'; });
            try {
                if (job.type === 'sticker') await sendStickerFn(job.instance,job.group,job.content);
                else await sendText(job.instance,job.group,job.content);
                await jobs.update(s => { Object.assign(s.jobs.find(j=>j.id===job.id), {status:'sent',finishedAt:Date.now()}); });
            } catch (error) {
                await jobs.update(s => { const item = s.jobs.find(j=>j.id===job.id); item.attempts++; item.status=item.attempts>=3?'failed':'pending'; item.retryAt=Date.now()+60000*item.attempts; item.error='Falha ao enviar; consulte o monitoramento'; });
                await recordEvent('error', `Falha no agendamento ${job.id.slice(0,8)}.`);
            }
        }
    } finally { running=false; }
}
export async function recoverSchedules() {
    // Após queda no envio, confirmação é incerta: não repetir automaticamente.
    await jobs.update(s => { for (const job of s.jobs) if(job.status==='sending') { job.status='uncertain'; job.error='Servidor reiniciou durante o envio. Confira no WhatsApp antes de recriar.'; } });
}
export async function startScheduler() {
    await recoverSchedules();
    const tick = () => serialWork(()=>runDueJobs()).catch(()=>recordEvent('error','Falha no agendador.'));
    const timer = setInterval(tick,5000); timer.unref(); await tick(); return timer;
}

export async function listReminders(group,owner) {
    return (await jobs.read()).jobs.filter(j=>j.group===group&&j.owner===owner&&j.command==='lembrete'&&j.status==='pending').map(({content,...job})=>({...job,preview:content.slice(0,160)})).sort((a,b)=>a.dueAt-b.dueAt);
}
export async function cancelReminder(group,owner,id,isOwner=false) {
    if(!/^[a-f0-9-]{8,36}$/i.test(id||''))throw new Error('Use o ID exibido por !lembrete listar.');
    id=id.toLowerCase();
    return jobs.update(s=>{
        const matches=s.jobs.filter(j=>j.group===group&&j.command==='lembrete'&&j.status==='pending'&&j.id.startsWith(id)&&(isOwner||j.owner===owner));
        if(matches.length!==1)throw new Error('Lembrete não encontrado ou não pertence a você.');
        matches[0].status='cancelled';
    });
}
