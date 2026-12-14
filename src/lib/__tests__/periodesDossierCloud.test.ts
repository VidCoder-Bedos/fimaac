import { describe,expect,it } from 'vitest';
import { validerPagePeriodes } from '../../../backend/supabase/client/periodesDossier';
const p={id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',starts_on:'2026-01-01',ends_on:'2026-12-31',state:'open'};
const q={id:'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',starts_on:'2027-01-01',ends_on:'2027-12-31',state:'closed'};
describe('Périodes cloud',()=>{
  it('accepte des périodes ordonnées et un curseur valide',()=>{
    expect(validerPagePeriodes([p,q],null)).toEqual([p,q]);
    expect(validerPagePeriodes([q],{date:p.starts_on,id:p.id})).toEqual([q]);
  });
  it('refuse doublons, chevauchements, désordre, dates invalides et résultats volumineux',()=>{
    for(const page of [[p,p],[q,p],[p,{...q,starts_on:'2026-12-31'}],[{...p,starts_on:'2026-02-30'}],[{...p,state:'autre'}],Array(27).fill(p)])expect(validerPagePeriodes(page,null)).toBeNull();
    expect(validerPagePeriodes([p],{date:p.starts_on,id:p.id})).toBeNull();
    expect(validerPagePeriodes(null,null)).toBeNull();
  });
});
