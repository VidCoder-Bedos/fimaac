import { dateValide } from './balanceConsultative';
export type Periode = {id:string;starts_on:string;ends_on:string;state:'open'|'closed'};
export type CurseurPeriode = {date:string;id:string};
const uuid = (v:unknown):v is string => typeof v==='string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export function validerPagePeriodes(data:unknown, curseur:CurseurPeriode|null): Periode[]|null {
  if(!Array.isArray(data)||data.length>26)return null;
  const ids=new Set<string>();const out:Periode[]=[];let datePrecedente=curseur?.date??'';let idPrecedent=curseur?.id.toLowerCase()??'';let finPrecedente='';
  for(const p of data) {
    if(!p||typeof p!=='object'||!uuid(p.id)||ids.has(p.id.toLowerCase())||typeof p.starts_on!=='string'||!dateValide(p.starts_on)||typeof p.ends_on!=='string'||!dateValide(p.ends_on)||p.starts_on>p.ends_on||(p.state!=='open'&&p.state!=='closed'))return null;
    const id=p.id.toLowerCase();
    if(p.starts_on<datePrecedente||(p.starts_on===datePrecedente&&id<=idPrecedent)||(finPrecedente&&p.starts_on<=finPrecedente))return null;
    ids.add(id);datePrecedente=p.starts_on;idPrecedent=id;finPrecedente=p.ends_on;
    out.push({id:p.id,starts_on:p.starts_on,ends_on:p.ends_on,state:p.state});
  }
  return out;
}
