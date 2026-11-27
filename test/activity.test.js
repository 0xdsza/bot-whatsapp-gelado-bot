import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
process.env.BOT_DATA_DIR=await fs.mkdtemp(path.join(os.tmpdir(),'bot-activity-'));
const {recordCommandActivity,activitySummary}=await import('../src/services/activityService.js');
test.after(async()=>{await fs.rm(process.env.BOT_DATA_DIR,{recursive:true,force:true});});
test('métricas separam chegada, espera e processamento, com filtro por grupo',async()=>{
    const now=Date.now();
    await recordCommandActivity('a@g.us','quiz',{sourceAt:now-1500,receivedAt:now-1000,startedAt:now,finishedAt:now+200});
    await recordCommandActivity('a@g.us','ping',{sourceAt:now,receivedAt:now+100,startedAt:now+200,finishedAt:now+600});
    await recordCommandActivity('b@g.us','ping',{receivedAt:now,startedAt:now,finishedAt:now+10000});
    const a=await activitySummary('a@g.us');assert.equal(a.count,2);assert.equal(a.averageProcessingMs,300);assert.equal(a.averageArrivalMs,300);assert.equal(a.averageQueueMs,550);assert.equal(a.p95ProcessingMs,400);assert.equal(a.commands.length,2);
    assert.equal((await activitySummary()).count,3);assert.equal((await activitySummary('missing@g.us')).count,0);
    await recordCommandActivity('a@g.us','quiz',{startedAt:now+40*86400000,finishedAt:now+40*86400000+50});
    assert.equal((await activitySummary('a@g.us')).count,1);
});
