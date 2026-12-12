import type { DocumentItem } from './types';

const MAX_ARCHIVE=110*1024*1024, MAX_OCTETS=100*1024*1024, MAX_INVENTAIRE=2*1024*1024;
type DocumentLocal = Pick<DocumentItem,'id'|'companyId'|'name'|'size'>;
export type OriginalPrepare = {id:string; nom:string; taille:number; fichier:File};
const erreur=():never=>{throw new Error("Archive invalide, incompatible avec ce dossier ou corrompue. Aucun original restauré.");};
const decoder=new TextDecoder('utf-8',{fatal:true});
const table=Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=(n>>>1)^(0xedb88320&-(n&1));return n>>>0;});
// Le ZIP ne stocke pas le type MIME d'origine : seuls les formats d'aperçu
// existants sont reconnus par extension, sans prétendre valider leur contenu.
function typeApercu(nom:string):string {
 const ext=nom.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1];
 return ({pdf:'application/pdf',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',webp:'image/webp',bmp:'image/bmp'} as Record<string,string>)[ext??''] ?? '';
}
function crc32(data:Uint8Array){let crc=0xffffffff;for(const b of data)crc=(crc>>>8)^table[(crc^b)&255];return (crc^0xffffffff)>>>0;}
/** Analyse hors ligne et sans écriture d'un ZIP STORE produit par FIMAAC. SHA-256 n'authentifie pas son origine. */
export async function preparerOriginauxSession(archive:File, companyId:string, documents:DocumentLocal[]):Promise<{originaux:OriginalPrepare[]; absents:number}> {
 if(!companyId||!Number.isSafeInteger(archive.size)||archive.size<22||archive.size>MAX_ARCHIVE||documents.length>1000||documents.some(d=>d.companyId!==companyId)||new Set(documents.map(d=>d.id)).size!==documents.length||!globalThis.crypto?.subtle) return erreur();
 const buffer=await archive.arrayBuffer();if(buffer.byteLength!==archive.size)return erreur();
 const bytes=new Uint8Array(buffer), view=new DataView(buffer);const u16=(p:number)=>{if(p<0||p+2>bytes.length)return erreur();return view.getUint16(p,true);};const u32=(p:number)=>{if(p<0||p+4>bytes.length)return erreur();return view.getUint32(p,true);};
 const text=(p:number,n:number)=>{if(p<0||n<0||p+n>bytes.length)return erreur();try{return decoder.decode(bytes.subarray(p,p+n));}catch{return erreur();}};
 const end=bytes.length-22;if(u32(end)!==0x06054b50||u16(end+4)||u16(end+6)||u16(end+20))return erreur();
 const count=u16(end+10), centralSize=u32(end+12), central=u32(end+16);if(count!==u16(end+8)||count<1||count>1002||central+centralSize!==end)return erreur();
 const fichiers=new Map<string,Uint8Array<ArrayBuffer>>(), intervals:Array<[number,number]>=[];let pos=central;
 for(let i=0;i<count;i++){
  if(u32(pos)!==0x02014b50||pos+46>end)return erreur();
  const flags=u16(pos+8),method=u16(pos+10),crc=u32(pos+16),compressed=u32(pos+20),size=u32(pos+24),nameLen=u16(pos+28),extra=u16(pos+30),comment=u16(pos+32),offset=u32(pos+42);
  if((flags&~0x800)||method!==0||compressed!==size||size>MAX_OCTETS||u16(pos+34)||!nameLen||pos+46+nameLen+extra+comment>end)return erreur();
  const name=text(pos+46,nameLen);if(!/^(inventaire\.json|originaux\/|originaux\/[0-9]{6})$/.test(name)||fichiers.has(name))return erreur();
  if(u32(offset)!==0x04034b50||offset+30>central||u16(offset+6)!==flags||u16(offset+8)!==method||u32(offset+14)!==crc||u32(offset+18)!==size||u32(offset+22)!==size)return erreur();
  const n=u16(offset+26), x=u16(offset+28);if(text(offset+30,n)!==name)return erreur();
  const start=offset+30+n+x, fin=start+size;if(fin>central||start>fin)return erreur();
  const contenu=bytes.subarray(start,fin);if(crc32(contenu)!==crc)return erreur();
  intervals.push([offset,fin]);fichiers.set(name,contenu);pos+=46+nameLen+extra+comment;
 }
 if(pos!==end)return erreur();intervals.sort((a,b)=>a[0]-b[0]);let next=0;for(const [a,b] of intervals){if(a!==next)return erreur();next=b;}
 const inventaire=fichiers.get('inventaire.json');if(next!==central||!inventaire||inventaire.length>MAX_INVENTAIRE||(fichiers.has('originaux/')&&fichiers.get('originaux/')!.length!==0))return erreur();
 let data:unknown;try{data=JSON.parse(decoder.decode(inventaire));}catch{return erreur();}
 if(!data||typeof data!=='object'||Array.isArray(data))return erreur();const inv=data as Record<string,unknown>;
 if(inv.version!==1||inv.companyId!==companyId||!Array.isArray(inv.documents)||inv.documents.length>1000)return erreur();
 const locaux=new Map(documents.map(d=>[d.id,d]));const ids=new Set<string>(), chemins=new Set<string>();const originaux:OriginalPrepare[]=[];let absents=0,total=0;
 for(const item of inv.documents){
  if(!item||typeof item!=='object'||Array.isArray(item))return erreur();const doc=item as Record<string,unknown>;
  if(typeof doc.documentId!=='string'||!doc.documentId||ids.has(doc.documentId)||typeof doc.nomDeclare!=='string'||!Number.isSafeInteger(doc.tailleDeclaree)||(doc.tailleDeclaree as number)<0)return erreur();ids.add(doc.documentId);
  const local=locaux.get(doc.documentId);if(!local||local.name!==doc.nomDeclare||local.size!==doc.tailleDeclaree)return erreur();
  if(doc.statut==='absent'){absents++;continue;}
  if(doc.statut!=='inclus'||typeof doc.chemin!=='string'||!/^originaux\/[0-9]{6}$/.test(doc.chemin)||chemins.has(doc.chemin)||!Number.isSafeInteger(doc.tailleOctets)||(doc.tailleOctets as number)<0||doc.tailleOctets!==local.size||typeof doc.sha256!=='string'||!/^[a-f0-9]{64}$/.test(doc.sha256))return erreur();
  const contenu=fichiers.get(doc.chemin);if(!contenu||contenu.length!==doc.tailleOctets)return erreur();total+=contenu.length;if(total>MAX_OCTETS)return erreur();
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',contenu)),b=>b.toString(16).padStart(2,'0')).join('');if(digest!==doc.sha256)return erreur();
  chemins.add(doc.chemin);originaux.push({id:local.id,nom:local.name,taille:local.size,fichier:new File([contenu],local.name,{type:typeApercu(local.name)})});
 }
 if(!originaux.length||[...fichiers.keys()].some(k=>k!=='inventaire.json'&&k!=='originaux/'&&!chemins.has(k)))return erreur();
 return {originaux,absents};
}
