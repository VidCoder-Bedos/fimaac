import { describe,it,expect } from 'vitest';
import { validerEcritures,validerDetailEcriture } from '../../../backend/supabase/client/ecrituresComptables';
const id=(n:number)=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const e={id:id(2),journal_id:id(3),period_id:id(4),entry_date:'2026-01-01',entry_number:'1',label:'Test',reversal_of:null};
const detail={...e,company_id:id(1),reversal_reason:null,reversed_by:null,line_count:2,debit_minor:'9007199254740993',credit_minor:'9007199254740993',lines:[{id:id(5),number:1,account_code:'601',account_label:'Achats',direction:'debit',amount_minor:'9007199254740993'},{id:id(6),number:2,account_code:'401',account_label:'Fournisseurs',direction:'credit',amount_minor:'9007199254740993'}]};
describe('Écritures comptabilisées cloud',()=>{
 it('conserve les grands montants et contrôle le dossier',()=>{expect(validerDetailEcriture(detail,id(1),id(2))?.debit_minor).toBe('9007199254740993');expect(validerDetailEcriture(detail,id(7),id(2))).toBeNull();});
 it('refuse erreurs de totaux, doublons et contrepassations incohérentes',()=>{
  for(const d of [{...detail,debit_minor:'1'},{...detail,lines:[detail.lines[0],detail.lines[0]]},{...detail,reversal_of:id(9)},{...detail,lines:[{...detail.lines[0],amount_minor:'09007199254740993'},detail.lines[1]]}])expect(validerDetailEcriture(d,id(1),id(2))).toBeNull();
 });
 it('vérifie la pagination décroissante et les limites',()=>{
  expect(validerEcritures([e],null)).toEqual([e]);expect(validerEcritures([e,e],null)).toBeNull();expect(validerEcritures([e],{date:e.entry_date,id:e.id})).toBeNull();expect(validerEcritures(Array(27).fill(e),null)).toBeNull();
 });
});
