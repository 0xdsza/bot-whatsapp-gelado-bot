import {sendReply} from '../services/evolutionApi.js';
import {isGroupAdmin,ownerCommands,moderatorCommands} from '../services/permissions.js';
import {readOperations,configureGroup,effectiveGroupLimits,rememberGroup,recordEvent} from '../services/operationsService.js';
import {commands} from './index.js';
import {listCustomCommands} from '../services/customCommandService.js';
const protectedCommands=new Set([...ownerCommands,...moderatorCommands,'config','ajuda','help','cancelar']);
export default async function configCommand(message,instance,args=[]) {
    const reply=text=>sendReply(instance,message.key.remoteJid,text,message.key.id);
    // Revalida também quando chamado fora do dispatcher.
    try { if(!(await isGroupAdmin(message,instance)))return reply('🔒 Apenas administradores reais deste grupo ou o dono do bot podem usar !config.'); }
    catch { return reply('🔒 Não consegui conferir os administradores do grupo agora. Tente novamente.'); }
    const group=message.key.remoteJid;
    await rememberGroup(group);
    const available=[...Object.keys(commands),...await listCustomCommands()];
    const action=args[0]?.toLowerCase();
    if(!action||action==='status') {
        const state=await readOperations(),g=state.groups[group],limits=effectiveGroupLimits(state,group);
        return reply(`⚙️ *CONFIGURAÇÕES DESTE GRUPO*\n━━━━━━━━━━━━━━━━━━\n\n${g.enabled?'🟢 Bot ativo':'⏸️ Bot pausado'}\n⏱️ Intervalo: ${limits.cooldownSeconds}s por pessoa/comando${g.limits?.cooldownSeconds?' (próprio do grupo)':' (padrão)'}\n🚦 Limite por pessoa/comando: ${limits.groupPerMinute} repetições/min${g.limits?.groupPerMinute?' (próprio do grupo)':' (padrão)'}\n🚫 Desativados: ${g.disabledCommands.length?g.disabledCommands.map(c=>'!'+c).join(', '):'nenhum'}\n\n🛠️ *Como ajustar*\n!config comandos\n!config desativar gato\n!config ativar gato\n!config intervalo 10\n!config limite 30\n!config intervalo padrao\n!config limite padrao\n\n📌 Afeta somente este grupo e fica salvo após reiniciar.\n🔒 Admins do quiz podem pausar/retomar; demais controles globais continuam exclusivos do dono.`);
    }
    if(action==='comandos') {
        const disabled=(await readOperations()).groups[group].disabledCommands;
        const editable=available.filter(c=>!protectedCommands.has(c)).sort();
        return reply(`⚙️ *COMANDOS CONFIGURÁVEIS*\n\n${editable.map(c=>`${disabled.includes(c)?'🔴':'🟢'} !${c}`).join('\n')}\n\n!config ativar NOME\n!config desativar NOME\n🔒 Comandos de recuperação e do dono não são alterados aqui.`);
    }
    try {
        let change;
        if(['ativar','desativar'].includes(action)) {
            const command=args[1]?.toLowerCase().replace(/^!/, '');
            if(args.length!==2||!available.includes(command))return reply('❓ Comando desconhecido. Veja !config comandos.');
            if(protectedCommands.has(command))return reply('🔒 Esse comando é protegido e não pode ser alterado por !config.');
            change={type:'command',command,enabled:action==='ativar'};
        } else if(['intervalo','limite'].includes(action)) {
            if(args.length!==2||!(/^[0-9]+$/.test(args[1])||args[1].toLowerCase()==='padrao'))return reply(`Use !config ${action} N ou !config ${action} padrao.`);
            change={type:action==='intervalo'?'cooldownSeconds':'groupPerMinute',value:args[1].toLowerCase()==='padrao'?null:Number(args[1])};
        } else return reply('❓ Use !config para ver as opções.');
        await configureGroup(group,change);
        await recordEvent('info',`Configuração por WhatsApp no grupo ${group}: ${action} ${args[1]}.`);
        return reply(`✅ Configuração salva *somente neste grupo*: ${action} ${args[1]}.\n⚙️ !config status para conferir.`);
    } catch(error) { return reply(`⚠️ ${error.message}`); }
}
