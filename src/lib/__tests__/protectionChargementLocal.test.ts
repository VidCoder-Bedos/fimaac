import { afterEach, describe, expect, it, vi } from 'vitest';
const cle='fimaac_db_v1';
function environnement(initial:string|null) {
 let valeur=initial; const fenetre=new EventTarget();
 const stockage={getItem:vi.fn((k:string)=>k===cle?valeur:null),setItem:vi.fn((k:string,v:string)=>{if(k===cle)valeur=v;})};
 vi.stubGlobal('window',fenetre);vi.stubGlobal('localStorage',stockage);
 return {fenetre,stockage,source:()=>valeur, externe:(v:string|null)=>{valeur=v;}};
}
function evenement(fenetre:EventTarget, key:string|null, newValue:string|null) {
 const e=new Event('storage');Object.defineProperties(e,{key:{value:key},newValue:{value:newValue},storageArea:{value:null}});fenetre.dispatchEvent(e);
}
afterEach(()=>{vi.unstubAllGlobals();vi.resetModules();});
describe('Protection du stockage local au chargement',()=>{
 it.each(['{invalide','',JSON.stringify({booted:false})])('préserve la source illisible et interdit toute écriture : %s',async raw=>{
  const env=environnement(raw);const store=await import('../store');
  expect(store.incidentStockageLocal()).toEqual({raison:'illisible',copie:raw});expect(env.stockage.setItem).not.toHaveBeenCalled();
  store.mutate(s=>{s.companies=[];});await store.attendreMutations();store.resetDB();expect(store.importDB(store.exportDB())).toBe(false);
  expect(env.stockage.setItem).not.toHaveBeenCalled();expect(env.source()).toBe(raw);
 });
 it('ne rétrograde pas une base future',async()=>{
  const {seedDatabase}=await import('../seed');const future=JSON.stringify({...seedDatabase(),version:999});const env=environnement(future);
  const store=await import('../store');expect(store.incidentStockageLocal()?.raison).toBe('version');expect(env.source()).toBe(future);expect(env.stockage.setItem).not.toHaveBeenCalled();
 });
 it('protège une base actuelle incomplète et refuse un import futur',async()=>{
  const {seedDatabase}=await import('../seed');const seed=seedDatabase();const incomplete=JSON.stringify({...seed,companies:null});const env=environnement(incomplete);
  let store=await import('../store');expect(store.incidentStockageLocal()?.raison).toBe('illisible');expect(env.source()).toBe(incomplete);
  vi.resetModules();const env2=environnement(null);store=await import('../store');const avant=store.exportDB();
  expect(store.importDB(JSON.stringify({...seed,version:999}))).toBe(false);expect(store.exportDB()).toBe(avant);expect(env2.stockage.setItem).toHaveBeenCalledTimes(1);
 });
 it('migre une version antérieure valide sans écraser immédiatement la source',async()=>{
  const {seedDatabase}=await import('../seed');const ancienne=JSON.stringify({...seedDatabase(),version:9});const env=environnement(ancienne);
  const store=await import('../store');expect(store.incidentStockageLocal()).toBeNull();expect(store.getDB().version).toBe(store.DB_VERSION);expect(env.source()).toBe(ancienne);expect(env.stockage.setItem).not.toHaveBeenCalled();
 });
 it('initialise normalement une clé absente et recharge une base valide',async()=>{
  const env=environnement(null);let store=await import('../store');expect(store.incidentStockageLocal()).toBeNull();expect(env.stockage.setItem).toHaveBeenCalledTimes(1);
  const saved=env.source();vi.resetModules();store=await import('../store');expect(store.incidentStockageLocal()).toBeNull();expect(env.source()).toBe(saved);
 });
 it('interrompt les mutations en attente si un autre onglet rend la source invalide ou la supprime',async()=>{
  const env=environnement(null);const store=await import('../store');const avant=store.getDB().companies.length;const appel=vi.fn();store.abonnerIncidentStockage(appel);
  store.mutate(s=>{s.companies=[];});env.externe('{cassé');evenement(env.fenetre,cle,'{cassé');await store.attendreMutations();
  expect(store.incidentStockageLocal()).toMatchObject({raison:'illisible',copie:'{cassé'});expect(JSON.parse(store.incidentStockageLocal()!.copieMemoire!).companies).toHaveLength(avant);expect(store.getDB().companies.length).toBe(avant);expect(appel).toHaveBeenCalledOnce();expect(env.stockage.setItem).toHaveBeenCalledTimes(1);
 });
 it('détecte aussi un effacement global et ne se déverrouille pas automatiquement',async()=>{
  const env=environnement(null);const store=await import('../store');env.externe(null);evenement(env.fenetre,null,null);expect(store.incidentStockageLocal()?.raison).toBe('supprime');
  evenement(env.fenetre,cle,store.exportDB());store.resetDB();expect(store.incidentStockageLocal()?.raison).toBe('supprime');expect(env.stockage.setItem).toHaveBeenCalledTimes(1);
 });
 it('bloque une écriture si une autre version existe avant réception de l’événement',async()=>{
  const env=environnement(null);const store=await import('../store');const autre=JSON.parse(env.source()!);autre.companies[0].name='changement externe';const source=JSON.stringify(autre);
  env.externe(source);store.mutate(s=>{s.companies[0].name='modification locale';});await store.attendreMutations();
  expect(env.source()).toBe(source);expect(store.incidentStockageLocal()?.raison).toBe('conflit');
  expect(JSON.parse(store.incidentStockageLocal()!.copieMemoire!).companies[0].name).toBe('modification locale');
 });
 it.each(['reset','import'])('préserve le travail en mémoire avant %s si la source a changé',async operation=>{
  const env=environnement(null);const store=await import('../store');const avant=store.exportDB();
  const externe=JSON.parse(avant);externe.companies[0].name='source distante';env.externe(JSON.stringify(externe));
  if(operation==='reset')store.resetDB();else expect(store.importDB(avant)).toBe(false);
  expect(store.incidentStockageLocal()?.raison).toBe('conflit');expect(store.incidentStockageLocal()?.copieMemoire).toBe(avant);
  expect(store.exportDB()).toBe(avant);expect(env.source()).toBe(JSON.stringify(externe));
 });
 it('un événement retardé recharge la dernière source plutôt que sa valeur périmée',async()=>{
  const env=environnement(null);const store=await import('../store');const ancienne=JSON.parse(env.source()!);ancienne.companies[0].name='ancien';const ancienneRaw=JSON.stringify(ancienne);
  const nouvelle={...ancienne,companies:ancienne.companies.map((c:any,i:number)=>i===0?{...c,name:'nouveau'}:c)};env.externe(JSON.stringify(nouvelle));evenement(env.fenetre,cle,ancienneRaw);
  expect(store.getDB().companies[0].name).toBe('nouveau');expect(store.incidentStockageLocal()).toBeNull();
 });
 it('conserve les changements non enregistrés si un autre onglet écrit après un échec de quota',async()=>{
  const env=environnement(null);const store=await import('../store');env.stockage.setItem.mockImplementationOnce(()=>{throw new Error('quota');});
  store.mutate(s=>{s.companies[0].name='travail non enregistré';});await store.attendreMutations();expect(store.storageSnapshot().persistError).toContain('quota');
  const externe=JSON.parse(env.source()!);externe.companies[0].name='autre onglet';const raw=JSON.stringify(externe);env.externe(raw);evenement(env.fenetre,cle,raw);
  expect(store.incidentStockageLocal()?.raison).toBe('conflit');expect(JSON.parse(store.incidentStockageLocal()!.copieMemoire!).companies[0].name).toBe('travail non enregistré');expect(env.source()).toBe(raw);
 });
 it('bloque si le stockage est inaccessible',async()=>{
  vi.stubGlobal('window',new EventTarget());vi.stubGlobal('localStorage',{getItem:()=>{throw new Error('blocked');},setItem:vi.fn()});
  const store=await import('../store');expect(store.incidentStockageLocal()).toEqual({raison:'indisponible',copie:null});
 });
});
