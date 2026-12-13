import {describe,expect,it,vi} from 'vitest';
import {retirerLienAuthEnModeLocal} from '../lienAuthModeLocal';

describe('Lien Auth reçu par le mode local',()=>{
 it('retire le fragment entier sans lire ou exposer ses valeurs',()=>{
  for(const hash of ['#access_token=synthetique&refresh_token=secret&type=recovery','#refresh_token=test','#error=access_denied&error_description=refus','#error_code=expired']){
   const replaceState=vi.fn();expect(retirerLienAuthEnModeLocal({hash,pathname:'/app',search:'?vue=1'},{replaceState})).toBe(true);
   expect(replaceState).toHaveBeenCalledOnce();expect(replaceState).toHaveBeenCalledWith(null,'','/app?vue=1');
  }
 });
 it('ne touche ni aux routes locales ni aux fragments sans paramètre Auth connu',()=>{
  for(const hash of ['','#/login','#/app/parametres?onglet=data','#autre=valeur']){
   const replaceState=vi.fn();expect(retirerLienAuthEnModeLocal({hash,pathname:'/',search:''},{replaceState})).toBe(false);expect(replaceState).not.toHaveBeenCalled();
  }
 });
 it('bloque même si le navigateur refuse la modification de l’historique',()=>{
  const replaceState=vi.fn(()=>{throw new Error('refus');});expect(retirerLienAuthEnModeLocal({hash:'#access_token=test',pathname:'/',search:''},{replaceState})).toBe(true);
 });
});
