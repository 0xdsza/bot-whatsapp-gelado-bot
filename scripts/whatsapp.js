import 'dotenv/config';
import axios from 'axios';
import { writeFile } from 'node:fs/promises';
import { checkQueues, closeQueue } from '../src/services/notificationQueue.js';
const action = process.argv[2] || 'status';
const instance = process.env.EVOLUTION_INSTANCE || 'general';
const api = axios.create({ baseURL: process.env.EVOLUTION_API_URL, timeout: 15000, headers: { apikey: process.env.EVOLUTION_API_KEY } });
try {
    if (action === 'queues') await checkQueues();
    else if (action === 'status') {
        const { data } = await api.get(`/v1/instance/connectionState/${encodeURIComponent(instance)}`);
        const state = data.instance?.state ?? data.state ?? data.data?.instance?.state ?? data.data?.state;
        console.log(JSON.stringify({ instance, state, connected: state === 'open' }));
    } else if (action === 'create') {
        const { data } = await api.post('/v1/instance/create', { instanceName: instance, qrcode: true });
        console.log(JSON.stringify(data));
    } else if (action === 'connect') {
        const { data } = await api.get(`/v1/instance/connect/${encodeURIComponent(instance)}`);
        const base64 = data.base64 || data.data?.base64;
        if (!base64) throw new Error('API não retornou QR code; confira o status da instância.');
        await writeFile('whatsapp-qrcode.png', Buffer.from(base64.replace(/^data:image\/png;base64,/, ''), 'base64'), { mode: 0o600 });
        console.log('QR code salvo em whatsapp-qrcode.png. Escaneie no WhatsApp.');
    } else throw new Error('Use status, queues, create ou connect.');
} catch (error) {
    console.error('Falha:', error.response?.status || '', error.message);
    process.exitCode = 1;
} finally { await closeQueue(); }
