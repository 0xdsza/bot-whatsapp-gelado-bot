import amqp from 'amqplib';
import 'dotenv/config';

let connection;
let channel;
let opening;
async function getChannel() {
    if (channel) return channel;
    if (!opening) opening = (async () => {
        const conn = await amqp.connect({
            protocol: 'amqp', hostname: process.env.RABBITMQ_HOST,
            port: Number(process.env.RABBITMQ_PORT || 5672),
            username: process.env.RABBITMQ_USER, password: process.env.RABBITMQ_PASSWORD,
            vhost: process.env.RABBITMQ_VHOST || '/', heartbeat: 30
        }, { timeout: 10000 });
        conn.on('error', () => console.error('Falha na conexão RabbitMQ.'));
        conn.on('close', () => { connection = null; channel = null; });
        connection = conn;
        const ch = await conn.createConfirmChannel();
        ch.on('error', () => console.error('Falha no canal RabbitMQ.'));
        ch.on('close', () => { if (channel === ch) channel = null; });
        channel = ch;
        return ch;
    })().finally(() => { opening = null; });
    return opening;
}

export async function publishNotification(payload, attachment = false) {
    const queue = attachment ? process.env.RABBITMQ_MEDIA_QUEUE : process.env.RABBITMQ_QUEUE;
    if (!queue || !payload.telefone) throw new Error('Fila ou destino não configurado');
    const body = { ...payload, evolution: {
        url: process.env.EVOLUTION_API_URL,
        instance: process.env.EVOLUTION_INSTANCE || 'general',
        apiKey: process.env.EVOLUTION_API_KEY
    }, prioridade: payload.prioridade ?? 5 };
    const ch = await getChannel();
    // As filas pertencem ao consumidor; verificar sem alterar seus argumentos.
    await ch.checkQueue(queue);
    await new Promise((resolve, reject) => ch.sendToQueue(queue, Buffer.from(JSON.stringify(body)), {
        persistent: true, contentType: 'application/json', priority: body.prioridade
    }, error => error ? reject(error) : resolve()));
    return { queued: true, queue };
}

export async function getQueueHealth() {
    const ch = await getChannel();
    const results = [];
    for (const queue of [process.env.RABBITMQ_QUEUE, process.env.RABBITMQ_MEDIA_QUEUE]) {
        const result = await ch.checkQueue(queue);
        results.push({queue:result.queue,messageCount:result.messageCount,consumerCount:result.consumerCount});
    }
    return results;
}
export async function checkQueues() {
    for (const result of await getQueueHealth()) console.log(JSON.stringify(result));
}
export async function closeQueue() {
    if (connection) await connection.close();
}
