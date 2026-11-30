import { sendReply, sendPoll } from '../services/evolutionApi.js';
import { starTargets, queueStar, saveStarPicker, starPicker } from '../services/starService.js';

// !star          → lança a Estrela da Sorte; com um único grupo liberado (STAR_GROUPS) vai direto,
//                  com vários pergunta o destino por enquete
// !star N        → manda para o grupo N da última lista
// !star aqui     → manda para o grupo atual, se ele estiver liberado
// Exclusivo do dono (ownerCommands).
export default async function starCommand(message, instance, args = []) {
    const group = message.key.remoteJid;
    const reply = text => sendReply(instance, group, text, message.key.id);
    const arg = (args[0] || '').toLowerCase();

    let target;
    const allowed = await starTargets();
    if (!allowed.length) { await reply('A Estrela da Sorte não tem grupo liberado no momento (bot pausado ou quiz desativado lá).'); return; }
    const onlyIn = `A Estrela da Sorte só cai em: ${allowed.map(t => t.label).join(', ')}.`;
    if (arg === 'aqui') {
        target = allowed.find(t => t.jid === group);
        if (!target) { await reply(onlyIn); return; }
    } else if (!arg && allowed.length === 1) {
        target = allowed[0];
    } else if (/^\d+$/.test(arg)) {
        const list = (await starPicker())?.targets || await starTargets();
        target = list[Number(arg) - 1];
        if (!target) { await reply(`Número inválido. Use !star para ver a lista (1 a ${list.length}).`); return; }
    } else {
        const targets = allowed;
        const labels = targets.map((t, i) => `${i + 1}. ${t.label}`.slice(0, 100));
        const list = `🌠 *Estrela da Sorte*\nPara qual grupo ela vai cair?\n\n${labels.join('\n')}\n\nUse !star N (ex.: !star 1) ou !star aqui.`;
        let id = null;
        if (targets.length >= 2 && targets.length <= 10) {
            try { id = (await sendPoll(instance, group, '🌠 Para qual grupo vai a Estrela da Sorte?', labels))?.key?.id || null; }
            catch (error) { console.error('Falha ao enviar enquete do !star:', error.response?.data || error.message); }
        }
        await saveStarPicker({ id, group, targets, labels, createdAt: Date.now() });
        await reply(id ? '🗳️ Vote na enquete acima para escolher o grupo (só o dono conta) ou use !star N.' : list);
        return;
    }

    const result = await queueStar(target.jid, 'dono');
    if (result.already) { await reply(`⭐ Já tem uma Estrela da Sorte a caminho de *${target.label}*.`); return; }
    await reply(`🌠 Estrela da Sorte lançada para *${target.label}*!\nO aviso aparece lá em instantes e a pergunta cai entre 1 e 5 minutos depois. ✨${result.waiting ? '\nSe ainda houver uma pergunta aberta lá, a estrela espera ela terminar.' : ''}`);
}
