import {activitySummary} from './activityService.js';
import express from 'express';
import { PANEL_PASSWORD } from '../config.js';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readOperations, updateSettings, updateGroup, rememberGroup, recordEvent } from './operationsService.js';
import { getMonitor, checkMonitor } from './monitorService.js';
import { listSchedules, cancelSchedule, createSchedule } from './cronService.js';
import { createBackup, listBackups, backupDir } from './backupService.js';
import { serialWork } from './storage.js';
import { fetchGroups } from './evolutionApi.js';
import { commands } from '../commands/index.js';
import { listCustomCommands } from './customCommandService.js';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../admin');
const attempts=new Map();
function sameSecret(a,b) { const hash=s=>crypto.createHash('sha256').update(String(s)).digest(); return crypto.timingSafeEqual(hash(a),hash(b)); }
const cookieName='bot_admin';
const sign=value=>crypto.createHmac('sha256',process.env.ADMIN_SESSION_SECRET || process.env.WEBHOOK_SECRET || 'unconfigured').update(value).digest('hex');
function sessionValid(req) {
    if(!PANEL_PASSWORD) return false;
    const cookie=req.headers.cookie?.split(';').map(v=>v.trim()).find(v=>v.startsWith(cookieName+'='))?.slice(cookieName.length+1);
    if(!cookie) return false;
    const [until,nonce,signature]=cookie.split('.');
    const base=`${until}.${nonce}`;
    return Number(until)>Date.now() && Number(until)<Date.now()+9*3600000 && !!signature && sameSecret(signature,sign(base));
}
const asyncRoute=fn=>(req,res,next)=>Promise.resolve(fn(req,res)).catch(next);
export function mountAdmin(app) {
    const router=express.Router();
    router.use((req,res,next)=>{res.set('Cache-Control','no-store');res.set('X-Content-Type-Options','nosniff');res.set('Content-Security-Policy',"default-src 'self'; style-src 'self'; script-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'");next();});
    router.use((req,res,next)=>{
        if(!['GET','HEAD'].includes(req.method)) {
            const expected=process.env.PUBLIC_URL || `${req.protocol}://${req.get('host')}`;
            if(req.get('origin') !== expected || req.get('x-admin-request') !== '1') return res.status(403).json({error:'Origem inválida. Atualize a página.'});
        }
        next();
    });
    router.post('/api/login', (req,res)=>{
        const id=req.ip;const now=Date.now();const recent=(attempts.get(id)||[]).filter(t=>t>now-15*60000);
        if(recent.length>=10)return res.status(429).json({error:'Muitas tentativas. Aguarde 15 minutos.'});
        if(!sameSecret(req.body.password,PANEL_PASSWORD)) { attempts.set(id,[...recent,now]);return res.status(401).json({error:'Senha incorreta.'}); }
        attempts.delete(id);
        const base=`${now+8*3600000}.${crypto.randomBytes(16).toString('hex')}`;
        res.cookie(cookieName,`${base}.${sign(base)}`,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'strict',maxAge:8*3600000,path:'/admin'});
        res.json({ok:true});
    });
    router.get('/',(req,res)=>res.sendFile(path.join(root,sessionValid(req)?'index.html':'login.html')));
    router.get('/login.js',(req,res)=>res.sendFile(path.join(root,'login.js')));
    router.get('/style.css',(req,res)=>res.sendFile(path.join(root,'style.css')));
    router.use((req,res,next)=>sessionValid(req)?next():res.status(401).json({error:'Entre no painel novamente.'}));
    router.get('/app.js',(req,res)=>res.sendFile(path.join(root,'app.js')));
    router.post('/api/logout',(req,res)=>{res.clearCookie(cookieName,{path:'/admin'});res.json({ok:true});});
    router.get('/api/state',asyncRoute(async(req,res)=>{
        const state=await readOperations();
        res.json({ ...state, seen:undefined, monitor:getMonitor(), commands:[...new Set([...Object.keys(commands),...await listCustomCommands()])].sort(), schedules:await listSchedules(),backups:await listBackups(),instance:process.env.EVOLUTION_INSTANCE||'general',aiConfigured:!!process.env.GOOGLE_API_KEY,uptime:Math.floor(process.uptime()) });
    }));
    router.get('/api/activity',asyncRoute(async(req,res)=>res.json(await activitySummary(typeof req.query.group==='string'?req.query.group:undefined))));
    router.put('/api/settings',asyncRoute(async(req,res)=>{await updateSettings(req.body);await recordEvent('info','Preferências atualizadas pelo painel.');res.json({ok:true});}));
    router.put('/api/groups/:id',asyncRoute(async(req,res)=>{await updateGroup(req.params.id,req.body);await recordEvent('info','Permissões de um grupo atualizadas pelo painel.');res.json({ok:true});}));
    router.post('/api/groups/sync',asyncRoute(async(req,res)=>{const groups=await fetchGroups();for(const group of groups) await rememberGroup(group.id||group.jid,group.subject||group.name);res.json({count:groups.length});}));
    router.post('/api/monitor',asyncRoute(async(req,res)=>res.json(await checkMonitor())));
    router.post('/api/schedules',asyncRoute(async(req,res)=>{
        const {group,text,dueAt}=req.body;
        const state=await readOperations();
        if(!state.groups[group] || !state.groups[group].enabled || state.groups[group].disabledCommands.includes('cron'))throw new Error('Escolha um grupo ativo com agendamentos habilitados');
        if(typeof text!=='string' || !text.trim() || text.length>4000)throw new Error('Escreva uma mensagem de até 4000 caracteres');
        const id=await createSchedule({instance:process.env.EVOLUTION_INSTANCE||'general',group,owner:'panel',type:'text',content:text.trim(),dueAt:Number(dueAt)});
        await recordEvent('info','Agendamento criado pelo painel.');res.json({id});
    }));
    router.delete('/api/schedules/:id',asyncRoute(async(req,res)=>{await serialWork(()=>cancelSchedule(req.params.id));res.json({ok:true});}));
    router.post('/api/backups',asyncRoute(async(req,res)=>res.json({name:await serialWork(createBackup)})));
    router.get('/api/backups/:name',asyncRoute(async(req,res)=>{
        if(!/^backup-[\w.-]+\.json\.gz$/.test(req.params.name))return res.sendStatus(400);
        const files=await listBackups();if(!files.some(f=>f.name===req.params.name))return res.sendStatus(404);
        res.download(path.join(backupDir,req.params.name));
    }));
    router.use((error,req,res,next)=>{console.error('Painel:',error.message);res.status(400).json({error:error.message});});
    app.use('/admin',router);
}
