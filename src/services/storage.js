import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
export const dataDir = path.resolve(process.env.BOT_DATA_DIR || new URL('../data/', import.meta.url).pathname);
export async function atomicJson(file, value) {
    await fs.mkdir(path.dirname(file), { recursive: true });
    const temporary = `${file}.${randomUUID()}.tmp`;
    try {
        await fs.writeFile(temporary, JSON.stringify(value, null, 2), { mode: 0o600 });
        await fs.rename(temporary, file);
    } finally { await fs.rm(temporary, { force: true }); }
}
export function jsonStore(name, initial) {
    const file = path.join(dataDir, name);
    let chain = Promise.resolve();
    const read = async () => {
        try { return JSON.parse(await fs.readFile(file, 'utf8')); }
        catch (error) { if (error.code !== 'ENOENT') throw error; return structuredClone(initial); }
    };
    return {
        read: () => chain.then(read),
        update(fn) {
            const result = chain.then(async () => {
                const state = await read();
                const value = await fn(state);
                await atomicJson(file, state);
                return value;
            });
            chain = result.catch(() => {});
            return result;
        }
    };
}
// O banco legado dos jogos usa cache global: executar uma operação por vez.
let work = Promise.resolve();
let pending = 0;
export function serialWork(fn) {
    if (pending >= 100) return Promise.reject(new Error('Fila de processamento cheia'));
    pending++;
    const result = work.then(fn);
    work = result.catch(() => {}).finally(() => { pending--; });
    return result;
}
