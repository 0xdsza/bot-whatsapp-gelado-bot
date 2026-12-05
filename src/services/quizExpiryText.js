export function formatQuizExpiry(expiresAt,now=Date.now()){
    const seconds=Math.max(0,Math.ceil((expiresAt-now)/1000));
    const hours=Math.floor(seconds/3600),minutes=Math.floor(seconds%3600/60),rest=seconds%60;
    const remaining=hours?`${hours}h ${String(minutes).padStart(2,'0')}min ${String(rest).padStart(2,'0')}s`:`${minutes}min ${String(rest).padStart(2,'0')}s`;
    const clock=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit',second:'2-digit'}).format(expiresAt);
    return `expiram em *${remaining}* (às ${clock})`;
}
