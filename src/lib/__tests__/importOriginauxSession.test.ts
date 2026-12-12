import { afterEach, describe, expect, it, vi } from 'vitest';
import JSZip from 'jszip';
import { exporterOriginauxSession } from '../exportOriginauxSession';
import { preparerOriginauxSession } from '../importOriginauxSession';
const docs=[{id:'a',companyId:'dossier',name:'a.pdf',size:3},{id:'b',companyId:'dossier',name:'b.pdf',size:2}];
const zipFile=(bytes:Uint8Array)=>new File([bytes as BlobPart],'secours.zip',{type:'application/zip'});
async function exporte(){const r=await exporterOriginauxSession('dossier',docs,id=>id==='a'?new File(['abc'],'a.pdf'):null);return r.archive!;}
async function modifie(callback:(zip:JSZip,inv:Record<string,any>)=>void){
 const zip=await JSZip.loadAsync(await exporte()),inv=JSON.parse(await zip.file('inventaire.json')!.async('string'));
 callback(zip,inv);zip.file('inventaire.json',JSON.stringify(inv));return zipFile(await zip.generateAsync({type:'uint8array',compression:'STORE'}));
}
afterEach(()=>{vi.unstubAllGlobals();vi.resetModules();});
describe('Réassociation locale des originaux de secours',()=>{
 it('prépare les octets et signale les absents, sans modifier le registre',async()=>{
  const r=await preparerOriginauxSession(zipFile(await exporte()),'dossier',docs);
  expect(r.absents).toBe(1);expect(r.originaux).toHaveLength(1);expect(r.originaux[0].id).toBe('a');expect(await r.originaux[0].fichier.text()).toBe('abc');expect(r.originaux[0].fichier.type).toBe('application/pdf');
 });
 it('refuse autre dossier, métadonnées modifiées, doublons et archive trop grande',async()=>{
  const f=zipFile(await exporte());
  await expect(preparerOriginauxSession(f,'autre',docs.map(d=>({...d,companyId:'autre'})))).rejects.toThrow();
  await expect(preparerOriginauxSession(f,'dossier',docs.map(d=>({...d,name:'autre'})))).rejects.toThrow();
  await expect(preparerOriginauxSession(f,'dossier',[docs[0],docs[0]])).rejects.toThrow();
  await expect(preparerOriginauxSession({size:111*1024*1024} as File,'dossier',docs)).rejects.toThrow();
  await expect(preparerOriginauxSession(await modifie((_,i)=>{i.documents.push(i.documents[0]);}),'dossier',docs)).rejects.toThrow();
 });
 it('refuse octets altérés, empreinte invalide, fichiers supplémentaires et compression',async()=>{
  const base=await exporte();const alt=new Uint8Array(base);const i=alt.findIndex((v,j)=>v===97&&alt[j+1]===98&&alt[j+2]===99);expect(i).toBeGreaterThan(0);alt[i]^=1;
  await expect(preparerOriginauxSession(zipFile(alt),'dossier',docs)).rejects.toThrow();
  await expect(preparerOriginauxSession(await modifie((_,i)=>{i.documents[0].sha256='0'.repeat(64);}),'dossier',docs)).rejects.toThrow();
  await expect(preparerOriginauxSession(await modifie(z=>{z.file('originaux/999999','intrus');}),'dossier',docs)).rejects.toThrow();
  const compressed=await JSZip.loadAsync(base);await expect(preparerOriginauxSession(zipFile(await compressed.generateAsync({type:'uint8array',compression:'DEFLATE'})),'dossier',docs)).rejects.toThrow();
  await expect(preparerOriginauxSession(zipFile(base.subarray(0,base.length-1)),'dossier',docs)).rejects.toThrow();
 });
 it('ne remplace aucun fichier si un identifiant est occupé ou dupliqué',async()=>{
  vi.stubGlobal('window',new EventTarget());const {putDocumentFile,getDocumentFile,restaurerDocumentFiles}=await import('../documentStore');
  const original=new File(['old'],'old');const nouveau=new File(['new'],'new');putDocumentFile('existe',original);
  expect(restaurerDocumentFiles([{id:'vide',fichier:nouveau},{id:'existe',fichier:nouveau}])).toBe(false);
  expect(getDocumentFile('vide')).toBeNull();expect(getDocumentFile('existe')).toBe(original);
  expect(restaurerDocumentFiles([{id:'vide',fichier:nouveau},{id:'vide',fichier:nouveau}])).toBe(false);
  expect(restaurerDocumentFiles([{id:'vide',fichier:nouveau}])).toBe(true);expect(getDocumentFile('vide')).toBe(nouveau);
 });
});
