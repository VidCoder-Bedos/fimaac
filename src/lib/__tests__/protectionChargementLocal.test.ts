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
 it.each(['reset','import'])('refuse %s tant qu’une mutation de l’ancienne base est en attente',async operation=>{
  const env=environnement(null);const store=await import('../store');const ancien=store.exportDB();const source=env.source();
  store.mutate(s=>{s.companies[0].name='mutation en attente';});
  const ok=operation==='reset'?store.resetDB():store.importDB(ancien);
  expect(ok).toBe(false);expect(env.source()).toBe(source);await store.attendreMutations();
  expect(store.getDB().companies[0].name).toBe('mutation en attente');
  expect(operation==='reset'?store.resetDB():store.importDB(ancien)).toBe(true);
 });
 it.each(['reset','import'])('ne remplace pas la mémoire si %s échoue à écrire',async operation=>{
  const env=environnement(null);const store=await import('../store');store.mutate(s=>{s.companies[0].name='travail conservé';});await store.attendreMutations();
  const avant=store.exportDB(),source=env.source();const candidat=JSON.parse(avant);candidat.companies[0].name='import';
  env.stockage.setItem.mockImplementationOnce(()=>{throw new Error('quota');});
  const ok=operation==='reset'?store.resetDB():store.importDB(JSON.stringify(candidat));
  expect(ok).toBe(false);expect(store.exportDB()).toBe(avant);expect(env.source()).toBe(source);expect(store.storageSnapshot().persistError).toContain('quota');
 });
 it('libère la file même si une mutation lève une erreur',async()=>{
  const env=environnement(null);const store=await import('../store');const spy=vi.spyOn(console,'error').mockImplementation(()=>{});
  try {store.mutate(()=>{throw new Error('synthétique');});expect(store.resetDB()).toBe(false);await store.attendreMutations();expect(store.resetDB()).toBe(true);expect(env.stockage.setItem).toHaveBeenCalledTimes(2);}
  finally {spy.mockRestore();}
 });
 it('attend le verrou coopératif avant une mutation et refuse un remplacement en attente',async()=>{
  const env=environnement(null);let liberer!:()=>void;const attente=new Promise<void>(r=>{liberer=r;});const demander=vi.fn(async (_nom:string,_options:unknown,fn:()=>void)=>{await attente;fn();});
  vi.stubGlobal('navigator',{locks:{request:demander}});const store=await import('../store');const source=env.source();
  store.mutate(s=>{s.companies[0].name='sous verrou';});await Promise.resolve();expect(demander).toHaveBeenCalledTimes(1);expect(env.source()).toBe(source);expect(store.resetDB()).toBe(false);
  liberer();await store.attendreMutations();expect(store.getDB().companies[0].name).toBe('sous verrou');expect(JSON.parse(env.source()!).companies[0].name).toBe('sous verrou');
 });
 it('bloque sans appliquer la mutation si le verrou est refusé',async()=>{
  const env=environnement(null);vi.stubGlobal('navigator',{locks:{request:vi.fn(async()=>{throw new Error('refus');})}});
  const store=await import('../store');const source=env.source();const nom=store.getDB().companies[0].name;
  store.mutate(s=>{s.companies[0].name='ne pas appliquer';});await store.attendreMutations();
  expect(store.incidentStockageLocal()?.raison).toBe('verrou');expect(store.getDB().companies[0].name).toBe(nom);expect(env.source()).toBe(source);
 });
 it('refuse une acquisition tardive même si une implémentation ignore l’annulation',async()=>{
  vi.useFakeTimers();const env=environnement(null);let liberer!:()=>void;
  vi.stubGlobal('navigator',{locks:{request:(_nom:string,_options:unknown,fn:()=>void)=>new Promise<void>(r=>{liberer=()=>{fn();r();};})}});
  try {
   const store=await import('../store');const source=env.source();const nom=store.getDB().companies[0].name;
   store.mutate(s=>{s.companies[0].name='ne pas appliquer';});await Promise.resolve();await vi.advanceTimersByTimeAsync(10000);await store.attendreMutations();
   expect(store.incidentStockageLocal()?.raison).toBe('verrou');liberer();await Promise.resolve();
   expect(store.getDB().companies[0].name).toBe(nom);expect(env.source()).toBe(source);
  } finally {vi.useRealTimers();}
 });
 it.each(['reset','import'])('verrouille %s et revérifie son autorisation au moment de l’écriture',async operation=>{
  const env=environnement(null);let callback!:(verrou:object|null)=>boolean;let resolve!:(v:boolean)=>void;
  const request=vi.fn((_nom:string,options:unknown,fn:typeof callback)=>{expect(options).toEqual({mode:'exclusive',ifAvailable:true});callback=fn;return new Promise<boolean>(r=>{resolve=r;});});
  vi.stubGlobal('navigator',{locks:{request}});const store=await import('../store');const avant=env.source();let autorise=true;
  const resultat=operation==='reset'?store.resetDBAvecVerrou(()=>autorise):store.importDBAvecVerrou(store.exportDB(),()=>autorise);
  autorise=false;resolve(callback({}));expect(await resultat).toBe(false);expect(env.source()).toBe(avant);
  const second=operation==='reset'?store.resetDBAvecVerrou(()=>true):store.importDBAvecVerrou(store.exportDB(),()=>true);
  resolve(callback(null));expect(await second).toBe(false);expect(env.source()).toBe(avant);
 });
 it('refuse un remplacement tardif après expiration du verrou',async()=>{
  vi.useFakeTimers();try {
   const env=environnement(null);let callback!:(v:object)=>boolean;let resolve!:(v:boolean)=>void;
   vi.stubGlobal('navigator',{locks:{request:(_n:string,_o:unknown,fn:typeof callback)=>{callback=fn;return new Promise<boolean>(r=>{resolve=r;});}}});
   const store=await import('../store');const avant=env.source();const resultat=store.resetDBAvecVerrou(()=>true);
   await vi.advanceTimersByTimeAsync(10000);expect(await resultat).toBe(false);resolve(callback({}));await Promise.resolve();expect(env.source()).toBe(avant);
  } finally {vi.useRealTimers();}
 });
 it('détecte les originaux de la session sans les supprimer',async()=>{
  environnement(null);const documents=await import('../documentStore');expect(documents.contientOriginauxSession()).toBe(false);
  const fichier={} as File;documents.putDocumentFile('piece',fichier);expect(documents.contientOriginauxSession()).toBe(true);expect(documents.getDocumentFile('piece')).toBe(fichier);
 });
 it('protège les originaux et la base en mémoire si une source valide change ailleurs',async()=>{
  const env=environnement(null);const store=await import('../store');const docs=await import('../documentStore');
  const fichier={} as File;docs.putDocumentFile('piece',fichier);const avant=store.exportDB();const autre=JSON.parse(avant);autre.companies[0].name='base remplacée';const raw=JSON.stringify(autre);
  env.externe(raw);evenement(env.fenetre,cle,raw);
  expect(store.incidentStockageLocal()).toMatchObject({raison:'conflit',copie:raw,copieMemoire:avant});expect(store.exportDB()).toBe(avant);expect(docs.getDocumentFile('piece')).toBe(fichier);expect(env.source()).toBe(raw);
 });
 it('ne rejoue pas une mutation en attente sur une base externe déjà reçue',async()=>{
  const env=environnement(null);let liberer!:()=>void;const attente=new Promise<void>(r=>{liberer=r;});
  vi.stubGlobal('navigator',{locks:{request:async (_nom:string,_options:unknown,fn:()=>void)=>{await attente;fn();}}});
  const store=await import('../store');const avant=store.exportDB();store.mutate(s=>{s.companies[0].name='action périmée';});await Promise.resolve();
  const autre=JSON.parse(avant);autre.companies[0].name='source externe';const raw=JSON.stringify(autre);env.externe(raw);evenement(env.fenetre,cle,raw);
  liberer();await store.attendreMutations();expect(store.incidentStockageLocal()?.raison).toBe('conflit');expect(store.exportDB()).toBe(avant);expect(env.source()).toBe(raw);
 });
 it('bloque si le stockage est inaccessible',async()=>{
  vi.stubGlobal('window',new EventTarget());vi.stubGlobal('localStorage',{getItem:()=>{throw new Error('blocked');},setItem:vi.fn()});
  const store=await import('../store');expect(store.incidentStockageLocal()).toEqual({raison:'indisponible',copie:null});
 });
});
