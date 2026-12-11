import {describe,it,expect} from 'vitest';
import {creerLimiteurFinalisations} from '../../../backend/supabase/server/limiteurFinalisations';
import {finaliserOriginal} from '../../../backend/supabase/server/finaliserOriginal';
const actor='11111111-1111-4111-8111-111111111111',request='22222222-2222-4222-8222-222222222222';
describe('Admission des finalisations',()=>{
 it('borne les travaux sans file et libère une seule fois',()=>{const admettre=creerLimiteurFinalisations(1),liberer=admettre()!;expect(admettre()).toBeNull();liberer();liberer();expect(admettre()).toBeTypeOf('function');expect(admettre()).toBeNull();for(const x of [0,9,1.5])expect(()=>creerLimiteurFinalisations(x)).toThrow();});
 it('ne libère pas un créneau sur délai si le travail continue',async()=>{
  const admettre=creerLimiteurFinalisations(1);let fin!:(v:{actorId:string;aal:'aal2'})=>void;
  const deps={verifierJeton:()=>new Promise<{actorId:string;aal:'aal2'}>(resolve=>{fin=resolve;}),lireReservation:async()=>null,lireVersionExacte:async()=>{throw new Error('inattendu');},finaliser:async()=>null};
  const premiere=finaliserOriginal('jeton',request,deps,{delaiMs:10,admettre});expect(await premiere).toEqual({etat:'non_confirmee'});
  expect(await finaliserOriginal('jeton',request,deps,{delaiMs:10,admettre})).toEqual({etat:'non_confirmee'});expect(admettre()).toBeNull();
  fin({actorId:actor,aal:'aal2'});await Promise.resolve();await Promise.resolve();await Promise.resolve();const place=admettre();expect(place).toBeTypeOf('function');place?.();
 });
});
