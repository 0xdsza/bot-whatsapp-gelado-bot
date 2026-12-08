import {presentedQuizRanking} from './quizPinnedRank.js';
import {eloFor} from './quizScoring.js';

// A mesma ordenação usada na posição do perfil e nos rankings de temporada.
export const rankedQuizScores=scores=>Object.entries(scores||{}).map(([actor,score])=>({actor,...score}))
    .sort((a,b)=>b.points-a.points||b.wins-a.wins||a.name.localeCompare(b.name)||a.actor.localeCompare(b.actor));

export function snapshotQuizRanking(scores,g){
    const rows=rankedQuizScores(scores);
    const ranking=g?presentedQuizRanking(g,rows).filter(row=>Object.hasOwn(scores||{},row.actor)):rows;
    return ranking.map((score,index)=>{
        const elo=eloFor(score.points);
        return {...score,position:score.position??index+1,elo:{tier:elo.tier,division:elo.division,label:elo.label}};
    });
}
// Nomes não identificam contatos. Só usamos aliases recebidos de identidade
// verificada ou vínculos anteriormente persistidos pelo bot.
export function previousQuizRank(g,actors=[]){
    for(const archive of [...(g.quizScoreResetHistory||[])].reverse()){
        const keys=new Set(actors.filter(Boolean));
        const maps=[g.quizDaily?.extraAliases,g.achievementAliases,...(archive.aliases||[])];
        let changed=true;
        while(changed){
            changed=false;
            for(const map of maps)for(const [alias,target] of Object.entries(map||{})){
                if(!keys.has(alias)&&!keys.has(target))continue;
                for(const key of [alias,target])if(!keys.has(key)){keys.add(key);changed=true;}
            }
        }
        const prior=archive.ranking.find(row=>keys.has(row.actor));
        if(prior)return {...prior,resetAt:archive.at,resetId:archive.id};
    }
    return null;
}
