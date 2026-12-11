import { createClient } from '@supabase/supabase-js';
import type { DependancesFinalisation } from './finaliserOriginal';
/** Côté serveur seulement : ne jamais livrer la clé privilégiée au navigateur. */
export function creerRepositoryOriginauxSupabase(config:{url:string;cleSecrete:string;transport?:typeof fetch}) {
 let url:URL;try{url=new URL(config.url);}catch{throw new Error('Configuration serveur invalide.');}
 if(url.protocol!=='https:'||!/^[a-z0-9]+\.supabase\.co$/.test(url.hostname)||url.port||url.username||url.password||url.search||url.hash||!['','/'].includes(url.pathname)||!/^sb_secret_[A-Za-z0-9_-]+$/.test(config.cleSecrete))throw new Error('Configuration serveur invalide.');
 const client=createClient(url.origin,config.cleSecrete,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},...(config.transport?{global:{fetch:config.transport}}:{})});
 return {
  async lireReservation(actorId:string,requestId:string,aal:'aal1'|'aal2',signal:AbortSignal) {
   if(signal.aborted)return null;
   try{const {data,error}=await client.rpc('fimaac_prepare_original_verification',{p_actor:actorId,p_request_id:requestId,p_aal:aal}).abortSignal(signal);
    if(error||signal.aborted||!Array.isArray(data)||data.length!==1)return null;const r=data[0];
    if(!r||typeof r.actor_id!=='string'||typeof r.request_id!=='string'||typeof r.object_key!=='string'||!Number.isSafeInteger(r.size_bytes)||typeof r.expires_at!=='string'||(r.state!=='pending'&&r.state!=='completed'))return null;
    return {actorId:r.actor_id,requestId:r.request_id,objectKey:r.object_key,size:r.size_bytes,expiresAt:r.expires_at,state:r.state as 'pending'|'completed'};
   }catch{return null;}
  },
  async finaliser(args:Parameters<DependancesFinalisation['finaliser']>[0],signal:AbortSignal):Promise<unknown>{
   if(signal.aborted||!(args.sha256 instanceof Uint8Array)||args.sha256.length!==32)return null;
   const empreinte='\\x'+Array.from(args.sha256,b=>b.toString(16).padStart(2,'0')).join('');
   try{const {data,error}=await client.rpc('fimaac_finish_verified_original',{p_actor:args.actorId,p_request_id:args.requestId,p_aal:args.aal,p_object_id:args.objectId,p_version:args.version,p_size:args.size,p_sha256:empreinte}).abortSignal(signal);
    return error||signal.aborted?null:data;
   }catch{return null;}
  },
 };
}
