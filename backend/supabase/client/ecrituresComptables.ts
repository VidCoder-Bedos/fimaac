import { dateValide } from './balanceConsultative';
const uuid=(x:unknown):x is string=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const nombre=(x:unknown):x is string=>typeof x==='string'&&/^[1-9][0-9]{0,18}$/.test(x)&&BigInt(x)<=9223372036854775807n;
const texte=(x:unknown,n:number):x is string=>typeof x==='string'&&!!x.trim()&&x.length<=n;
export type CurseurEcriture={date:string;id:string};
export type Ecriture={id:string;journal_id:string;period_id:string;entry_date:string;entry_number:string;label:string;reversal_of:string|null};
export type LigneEcriture={id:string;number:number;account_code:string;account_label:string;direction:'debit'|'credit';amount_minor:string};
export type DetailEcriture=Ecriture&{company_id:string;reversal_reason:string|null;reversed_by:string|null;debit_minor:string;credit_minor:string;lines:LigneEcriture[]};
function entete(x:any):x is Ecriture {
  return !!x&&typeof x==='object'&&uuid(x.id)&&uuid(x.journal_id)&&uuid(x.period_id)&&typeof x.entry_date==='string'&&dateValide(x.entry_date)&&nombre(x.entry_number)&&texte(x.label,520)&&(x.reversal_of===null||uuid(x.reversal_of))&&(x.reversal_of===null||x.reversal_of.toLowerCase()!==x.id.toLowerCase());
}
export function validerEcritures(data:unknown,curseur:CurseurEcriture|null):Ecriture[]|null {
  if(!Array.isArray(data)||data.length>26)return null;
  const ids=new Set<string>(),out:Ecriture[]=[];let date=curseur?.date??null,id=curseur?.id.toLowerCase()??null;
  for(const e of data){if(!entete(e)||ids.has(e.id.toLowerCase())||(date!==null&&id!==null&&(e.entry_date>date||(e.entry_date===date&&e.id.toLowerCase()>=id))))return null;
    date=e.entry_date;id=e.id.toLowerCase();ids.add(id);out.push({id:e.id,journal_id:e.journal_id,period_id:e.period_id,entry_date:e.entry_date,entry_number:e.entry_number,label:e.label,reversal_of:e.reversal_of});}
  return out;
}
export function validerDetailEcriture(x:unknown,company:string,entry:string):DetailEcriture|null {
  if(!entete(x))return null; const r=x as Ecriture&Record<string,unknown>;
  if(!uuid(r.company_id)||r.company_id.toLowerCase()!==company.toLowerCase()||r.id.toLowerCase()!==entry.toLowerCase()||!(r.reversed_by===null||uuid(r.reversed_by))||(typeof r.reversed_by==='string'&&r.reversed_by.toLowerCase()===r.id.toLowerCase())||!(r.reversal_reason===null||texte(r.reversal_reason,500))||((r.reversal_of===null)!==(r.reversal_reason===null))||!Array.isArray(r.lines)||r.lines.length<2||r.lines.length>100||r.line_count!==r.lines.length||typeof r.debit_minor!=='string'||typeof r.credit_minor!=='string')return null;
  const lines:LigneEcriture[]=[];const ids=new Set<string>();let precedent=0,debit=0n,credit=0n;
  for(const l of r.lines){if(!l||typeof l!=='object'||!uuid(l.id)||ids.has(l.id.toLowerCase())||!Number.isInteger(l.number)||l.number<=precedent||l.number>2147483647||!texte(l.account_code,30)||!texte(l.account_label,200)||(l.direction!=='debit'&&l.direction!=='credit')||!nombre(l.amount_minor))return null;
    ids.add(l.id.toLowerCase());precedent=l.number;if(l.direction==='debit')debit+=BigInt(l.amount_minor);else credit+=BigInt(l.amount_minor);
    lines.push({id:l.id,number:l.number,account_code:l.account_code,account_label:l.account_label,direction:l.direction,amount_minor:l.amount_minor});}
  if(debit===0n||debit!==credit||debit.toString()!==r.debit_minor||credit.toString()!==r.credit_minor)return null;
  return {id:r.id,journal_id:r.journal_id,period_id:r.period_id,entry_date:r.entry_date,entry_number:r.entry_number,label:r.label,reversal_of:r.reversal_of,company_id:r.company_id,reversal_reason:r.reversal_reason as string|null,reversed_by:r.reversed_by as string|null,debit_minor:r.debit_minor,credit_minor:r.credit_minor,lines};
}
