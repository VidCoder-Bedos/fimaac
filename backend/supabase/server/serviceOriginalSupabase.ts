import { creerVerificateurJetonSupabase } from './verifierJetonSupabase';
import { creerRepositoryOriginauxSupabase } from './repositoryOriginauxSupabase';
import { creerRouteFinalisationOriginal } from './routeFinalisationOriginal';
import type { DependancesFinalisation } from './finaliserOriginal';

/** Assemblage serveur non déployé. Le lecteur DOIT garantir la version exacte. */
export function creerServiceOriginalSupabase(config:{url:string;clePublique:string;cleSecrete:string;origine:string;lireVersionExacte:DependancesFinalisation['lireVersionExacte'];transport?:typeof fetch;maintenant?:()=>number;delaiMs?:number;maxConcurrent?:number}) {
 if(typeof config.lireVersionExacte!=='function')throw new Error('Lecteur de version fiable requis.');
 const verifierJeton=creerVerificateurJetonSupabase({url:config.url,clePublique:config.clePublique,transport:config.transport,maintenant:config.maintenant});
 const repository=creerRepositoryOriginauxSupabase({url:config.url,cleSecrete:config.cleSecrete,transport:config.transport});
 return creerRouteFinalisationOriginal({verifierJeton,lireReservation:repository.lireReservation,finaliser:repository.finaliser,lireVersionExacte:config.lireVersionExacte,maintenant:config.maintenant},config.origine,config.delaiMs,config.maxConcurrent);
}
