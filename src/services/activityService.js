import {jsonStore} from './storage.js';
import {learningOverview} from './learningService.js';
const store=jsonStore('activity.json',{days:{},samples:[],since:null});
export async function recordCommandActivity(group,command,{startedAt,finishedAt=Date.now(),receivedAt,sourceAt}={}){
    if(!group||!/^[a-z0-9_-]{1,30}$/.test(command||'')||!Number.isFinite(startedAt))return;
    const processingMs=Math.max(0,finishedAt-startedAt);
    const arrivalMs=Number.isFinite(sourceAt)&&sourceAt>0&&sourceAt<=receivedAt?receivedAt-sourceAt:null;
    const queueMs=Number.isFinite(receivedAt)?Math.max(0,startedAt-receivedAt):null;
    return store.update(s=>{
        s.since ||= finishedAt;const day=new Date(finishedAt-3*3600000).toISOString().slice(0,10);
        const groups=s.days[day] ||= {},commands=groups[group] ||= {};
        const row=commands[command] ||= {count:0,processingMs:0,arrivalMs:0,arrivalCount:0,queueMs:0};
        row.count++;row.processingMs+=processingMs;row.queueMs+=queueMs||0;if(arrivalMs!==null){row.arrivalMs+=arrivalMs;row.arrivalCount++;}
        s.samples.push({group,command,at:finishedAt,processingMs,arrivalMs,queueMs});s.samples=s.samples.filter(sample=>sample.at>=finishedAt-31*86400000).slice(-300);
        const cutoff=new Date(finishedAt-30*86400000).toISOString().slice(0,10);for(const key of Object.keys(s.days))if(key<cutoff)delete s.days[key];
    });
}
export async function activitySummary(group){
    const [s,quiz]=await Promise.all([store.read(),learningOverview(group)]);const commands={},daily=[];
    for(const [day,groups]of Object.entries(s.days)){let count=0;for(const [id,rows]of Object.entries(groups)){if(group&&id!==group)continue;
        for(const [name,v]of Object.entries(rows)){const c=commands[name] ||= {name,count:0,processingMs:0,arrivalMs:0,arrivalCount:0,queueMs:0};for(const key of ['count','processingMs','arrivalMs','arrivalCount','queueMs'])c[key]+=v[key]||0;count+=v.count;}}
        daily.push({day,count});}
    const totals=Object.values(commands).reduce((t,c)=>{for(const key of Object.keys(t))t[key]+=c[key];return t;},{count:0,processingMs:0,arrivalMs:0,arrivalCount:0,queueMs:0});
    const samples=s.samples.filter(v=>!group||v.group===group).map(v=>v.processingMs).sort((a,b)=>a-b);
    return {since:s.since,windowDays:31,count:totals.count,averageProcessingMs:totals.count?totals.processingMs/totals.count:null,averageArrivalMs:totals.arrivalCount?totals.arrivalMs/totals.arrivalCount:null,averageQueueMs:totals.count?totals.queueMs/totals.count:null,p95ProcessingMs:samples.length?samples[Math.max(0,Math.ceil(samples.length*0.95)-1)]:null,sampleCount:samples.length,
        commands:Object.values(commands).sort((a,b)=>b.count-a.count).slice(0,15).map(c=>({name:c.name,count:c.count,averageProcessingMs:c.processingMs/c.count})),daily:daily.sort((a,b)=>a.day.localeCompare(b.day)),quiz};
}
