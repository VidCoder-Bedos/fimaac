import { dateValide } from './balanceConsultative';
export type LigneRevue = { id:string; number:number; account_code:string; account_label:string | null; account_active:boolean; direction:'debit'|'credit'; amount_minor:string };
export type Revue = { company_id:string; draft_id:string; journal_id:string; entry_date:string; label:string; digest:string; line_count:number; debit_minor:string; credit_minor:string; balanced:boolean; lines:LigneRevue[] };
const uuid = (v: unknown): v is string => typeof v==='string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const amount = (v: unknown): v is string => typeof v==='string' && /^[1-9][0-9]{0,18}$/.test(v) && BigInt(v)<=9223372036854775807n;
const total = (v: unknown): v is string => typeof v==='string' && /^(0|[1-9][0-9]{0,21})$/.test(v);
const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v==='object' && !Array.isArray(v);
export function validerRevue(x: unknown,company: string,draft: string): Revue | null {
  if (!record(x) || !uuid(x.company_id) || x.company_id.toLowerCase()!==company.toLowerCase() || !uuid(x.draft_id) || x.draft_id.toLowerCase()!==draft.toLowerCase() || !uuid(x.journal_id) || typeof x.entry_date!=='string' || !dateValide(x.entry_date) || typeof x.label!=='string' || !x.label.trim() || x.label.length>500 || typeof x.digest!=='string' || !/^[a-f0-9]{64}$/.test(x.digest) || !Number.isSafeInteger(x.line_count) || !Array.isArray(x.lines) || x.lines.length>100 || x.line_count!==x.lines.length || !total(x.debit_minor) || !total(x.credit_minor) || typeof x.balanced!=='boolean') return null;
  const ids=new Set<string>(); let previous=0; let debit=0n; let credit=0n; const lines:LigneRevue[]=[];
  for (const l of x.lines) {
    if (!record(l) || !uuid(l.id) || ids.has(l.id) || !Number.isInteger(l.number) || (l.number as number)<=previous || (l.number as number)>2147483647 || typeof l.account_code!=='string' || !l.account_code.trim() || l.account_code.length>30 || (l.account_label!==null && (typeof l.account_label!=='string' || !l.account_label.trim() || l.account_label.length>200)) || typeof l.account_active!=='boolean' || (l.account_active && l.account_label===null) || (l.direction!=='debit' && l.direction!=='credit') || !amount(l.amount_minor)) return null;
    ids.add(l.id); previous=l.number as number; if(l.direction==='debit') debit+=BigInt(l.amount_minor); else credit+=BigInt(l.amount_minor);
    lines.push({ id:l.id,number:l.number as number,account_code:l.account_code,account_label:l.account_label as string|null,account_active:l.account_active,direction:l.direction,amount_minor:l.amount_minor });
  }
  if (debit.toString()!==x.debit_minor || credit.toString()!==x.credit_minor || x.balanced!==(lines.length>=2 && debit>0n && debit===credit)) return null;
  return { company_id:x.company_id,draft_id:x.draft_id,journal_id:x.journal_id,entry_date:x.entry_date,label:x.label,digest:x.digest,line_count:lines.length,debit_minor:x.debit_minor,credit_minor:x.credit_minor,balanced:x.balanced,lines };
}
export function validerPeriodes(x: unknown, date: string): Array<{id:string; starts_on:string; ends_on:string}> | null {
  if (!Array.isArray(x) || x.length>1) return null;
  const result:Array<{id:string;starts_on:string;ends_on:string}>=[];
  for(const p of x) {
    if (!record(p) || !uuid(p.id) || typeof p.starts_on!=='string' || !dateValide(p.starts_on) || typeof p.ends_on!=='string' || !dateValide(p.ends_on) || p.starts_on>p.ends_on || date<p.starts_on || date>p.ends_on) return null;
    result.push({id:p.id,starts_on:p.starts_on,ends_on:p.ends_on});
  }
  return result;
}
