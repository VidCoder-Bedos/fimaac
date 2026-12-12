import { describe, expect, it } from 'vitest';
import { validerRevue, validerPeriodes } from '../../../backend/supabase/client/revueValidation';

const company='00000000-0000-0000-0000-000000000001', draft='00000000-0000-0000-0000-000000000002';
const id=(n:number)=>`00000000-0000-0000-0000-${String(n).padStart(12,'0')}`;
const revue=()=>({company_id:company,draft_id:draft,journal_id:id(3),entry_date:'2026-01-02',label:'Test',digest:'a'.repeat(64),line_count:2,debit_minor:'500',credit_minor:'500',balanced:true,lines:[{id:id(4),number:1,account_code:'401',account_label:'Compte',account_active:true,direction:'debit',amount_minor:'500'},{id:id(5),number:2,account_code:'512',account_label:'Banque',account_active:true,direction:'credit',amount_minor:'500'}]});
describe('revue comptable cloud non fiable',()=>{
 it('accepte une revue cohérente',()=>expect(validerRevue(revue(),company,draft)).not.toBeNull());
 it('refuse totaux, identité, empreinte ou lignes incohérentes',()=>{
  for(const x of [{...revue(),debit_minor:'501'},{...revue(),company_id:id(9)},{...revue(),digest:'faux'},{...revue(),balanced:false},{...revue(),lines:[revue().lines[0],revue().lines[0]]},{...revue(),lines:[{...revue().lines[0],amount_minor:'0500'},revue().lines[1]]}]) expect(validerRevue(x,company,draft)).toBeNull();
 });
 it('vérifie les bornes et la date des périodes',()=>{
  const p={id:id(6),starts_on:'2026-01-01',ends_on:'2026-12-31'};
  expect(validerPeriodes([p],'2026-01-02')).toEqual([p]);
  expect(validerPeriodes([p,p],'2026-01-02')).toBeNull();
  expect(validerPeriodes([p],'2027-01-01')).toBeNull();
  expect(validerPeriodes([{...p,starts_on:'2026-02-30'}],'2026-03-01')).toBeNull();
 });
});
