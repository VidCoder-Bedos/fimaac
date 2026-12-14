/** Admission sans file, partagée entre requêtes d'une instance serveur. */
export function creerLimiteurFinalisations(maximum=2):()=> (()=>void)|null {
 if(!Number.isSafeInteger(maximum)||maximum<1||maximum>8)throw new Error('Limite de concurrence invalide.');
 let actifs=0;
 return ()=>{
  if(actifs>=maximum)return null;actifs++;let libere=false;
  return ()=>{if(!libere){libere=true;actifs--;}};
 };
}
