import fs from 'node:fs/promises';
import path from 'node:path';
import { gzip } from 'node:zlib';
import { promisify } from 'node:util';
import { dataDir, serialWork } from './storage.js';
const compress = promisify(gzip);
export const backupDir = path.join(dataDir, 'backups');
export async function createBackup() {
    await fs.mkdir(backupDir,{recursive:true,mode:0o700});
    const files = {};
    for (const name of await fs.readdir(dataDir)) if (/^[\w-]+\.json$/.test(name)) {
        const text = await fs.readFile(path.join(dataDir,name),'utf8');
        files[name] = JSON.parse(text);
    }
    const name=`backup-${new Date().toISOString().replaceAll(':','-')}.json.gz`;
    await fs.writeFile(path.join(backupDir,name),await compress(Buffer.from(JSON.stringify({version:1,createdAt:Date.now(),files}))),{mode:0o600});
    const all=(await fs.readdir(backupDir)).filter(n=>/^backup-.*\.json\.gz$/.test(n)).sort().reverse();
    for(const old of all.slice(30)) await fs.unlink(path.join(backupDir,old));
    return name;
}
export async function listBackups() {
    await fs.mkdir(backupDir,{recursive:true});
    const files=(await fs.readdir(backupDir)).filter(n=>/^backup-.*\.json\.gz$/.test(n)).sort().reverse();
    return Promise.all(files.map(async name=>({name,size:(await fs.stat(path.join(backupDir,name))).size})));
}
export async function startBackups() {
    const ensure = async () => {
        const list=await listBackups();
        if(!list.length || Date.now()-(await fs.stat(path.join(backupDir,list[0].name))).mtimeMs > 20*3600000) await createBackup();
    };
    await serialWork(ensure);
    const timer=setInterval(()=>serialWork(ensure).catch(e=>console.error('Falha no backup:',e.message)),3600000);timer.unref();return timer;
}
