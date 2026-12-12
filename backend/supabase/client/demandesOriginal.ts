/** Données déclaratives ; aucune preuve de présence physique de l'original. */
export type DemandeOriginal = {request_id:string;company_id:string;original_name:string;size_bytes:number;state:'pending'|'expired'|'cancelled'|'completed'|'incoherent';expires_at:string;document_id:string|null;created_at:string};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function validerDemandeOriginal(data:unknown):DemandeOriginal|null {
 if(!data||typeof data!=='object'||Array.isArray(data))return null;
 const r=data as Record<string,unknown>;
 if(typeof r.request_id!=='string'||!uuid.test(r.request_id)||typeof r.company_id!=='string'||!uuid.test(r.company_id)||typeof r.original_name!=='string'||!r.original_name.trim()||r.original_name.length>255||!Number.isSafeInteger(r.size_bytes)||(r.size_bytes as number)<1||(r.size_bytes as number)>52428800||typeof r.state!=='string'||!['pending','expired','cancelled','completed','incoherent'].includes(r.state)||typeof r.expires_at!=='string'||r.expires_at.length>40||!Number.isFinite(Date.parse(r.expires_at))||typeof r.created_at!=='string'||r.created_at.length>40||!Number.isFinite(Date.parse(r.created_at))||(r.state==='completed'?typeof r.document_id!=='string'||!uuid.test(r.document_id):r.document_id!==null))return null;
 return {request_id:r.request_id,company_id:r.company_id,original_name:r.original_name,size_bytes:r.size_bytes as number,state:r.state as DemandeOriginal['state'],expires_at:r.expires_at,document_id:r.document_id as string|null,created_at:r.created_at};
}
