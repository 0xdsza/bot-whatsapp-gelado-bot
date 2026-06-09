export const extractUserNumber = (key) =>
    (key?.participant || key?.remoteJid || '')
        .replace('@lid', '')
        .replace('@s.whatsapp.net', '');
