import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';
process.env.BOT_DATA_DIR=await fs.mkdtemp(path.join(os.tmpdir(),'command-spam-'));
const {recordCommandAttempt,checkBan,unbanUser,banUser}=await import('../src/services/imageRankService.js');
test.after(async()=>fs.rm(process.env.BOT_DATA_DIR,{recursive:true,force:true}));
test('quatro tentativas distintas em dez segundos banem por cinco minutos sem renovar',async()=>{
 const now=Date.now(),args={group:'spam@g.us',phone:'5511111111111',aliases:['123@lid'],now};
 for(let i=0;i<3;i++)assert.equal(await recordCommandAttempt({...args,eventId:String(i)}),null);
 assert.equal(await recordCommandAttempt({...args,eventId:'2'}),null);
 const ban=await recordCommandAttempt({...args,eventId:'3'});
 assert.equal(ban.until,now+300000);assert.equal((await checkBan('123')).until,ban.until);
 assert.equal((await recordCommandAttempt({...args,eventId:'4',now:now+1000})).until,ban.until);
 await unbanUser(args.phone,args.aliases);
});
test('janela móvel expira e grupos não somam tentativas',async()=>{
 const now=Date.now(),phone='5511222222222';
 for(let i=0;i<3;i++)await recordCommandAttempt({group:'a@g.us',phone,eventId:String(i),now});
 assert.equal(await recordCommandAttempt({group:'b@g.us',phone,eventId:'b',now}),null);
 assert.equal(await recordCommandAttempt({group:'a@g.us',phone,eventId:'expired',now:now+10000}),null);
 assert.equal(await checkBan(phone),null);
 await banUser(phone,'manual','permanent');
 assert.equal((await recordCommandAttempt({group:'a@g.us',phone,eventId:'manual',now})).reason,'manual');
});
