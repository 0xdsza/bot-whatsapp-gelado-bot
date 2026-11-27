import fs from 'node:fs/promises';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { dataDir, atomicJson } from '../src/services/storage.js';
import { createBackup } from '../src/services/backupService.js';
if(process.env.BOT_MAINTENANCE_MODE!=='true')throw new Error('Use o script deploy/restore-backup.sh com o bot parado.');
const name=process.argv[2];
if(!/^backup-[\w.-]+\.json\.gz$/.test(name||''))throw new Error('Nome de backup inválido');
const backup=JSON.parse(gunzipSync(await fs.readFile(path.join(dataDir,'backups',name)),{maxOutputLength:256*1024*1024}).toString());
if(backup.version!==1||!backup.files||typeof backup.files!=='object')throw new Error('Backup inválido');
for(const [file,value]of Object.entries(backup.files))if(!/^[\w-]+\.json$/.test(file)||!value||typeof value!=='object')throw new Error('Arquivo inválido no backup');
const before=await createBackup();
for(const [file,value]of Object.entries(backup.files)){
    if(file==='schedules.json')for(const job of value.jobs||[])if(['pending','sending'].includes(job.status)){job.status='uncertain';job.error='Restaurado de backup: confirme a entrega antes de recriar.';}
    await atomicJson(path.join(dataDir,file),value);
}
console.log(`Dados restaurados. Backup anterior: ${before}. Agendamentos recuperados exigem revisão.`);
