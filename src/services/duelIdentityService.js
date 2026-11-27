import { getGroupMetadata } from './evolutionApi.js';

// Strip a device suffix only inside the same verified WhatsApp address.
// A LID must never be guessed from a phone number, display name or mention text.
export function whatsappNumber(value) {
    return String(value || '').split('@')[0].split(':')[0];
}
export async function resolveDuelNumbers(group, ...numbers) {
    const metadata = await getGroupMetadata(process.env.EVOLUTION_INSTANCE || 'general', group);
    const data = Array.isArray(metadata) ? metadata[0] : metadata;
    const participants = data?.participants || data?.data?.participants;
    if (!Array.isArray(participants)) throw new Error('Participantes indisponíveis.');
    return numbers.map(number => {
        const id = whatsappNumber(number);
        const matches = participants.filter(p =>
            [p.jid,p.id,p.phoneNumber,p.lid].filter(Boolean).some(value => whatsappNumber(value) === id)
        );
        if (matches.length > 1) throw new Error('Identidade ambígua.');
        const member = matches[0];
        const phone = member && [member.phoneNumber,member.jid,member.id].find(value =>
            typeof value === 'string' && /^\d+(?::\d+)?@s\.whatsapp\.net$/.test(value)
        );
        return phone ? whatsappNumber(phone) : id;
    });
}
