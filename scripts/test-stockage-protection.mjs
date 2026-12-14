// Uniquement données synthétiques, sur un navigateur et une origine éphémères.
import { preview } from 'vite';
import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const executablePath=process.env.CHROME_PATH||['/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser'].find(existsSync);
if(!executablePath)throw new Error('Navigateur Chromium introuvable.');
const server=await preview({preview:{host:'127.0.0.1',port:0},logLevel:'error'});let browser;
try{
 const address=server.httpServer.address();if(!address||typeof address==='string')throw new Error('Port indisponible');
 const origin=`http://127.0.0.1:${address.port}`;browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox']});
 // Un lien Auth envoyé par erreur vers le build local ne démarre aucun store.
 const lien=await browser.newContext();const requetes=[];await lien.route('**/*',route=>{const url=route.request().url();if(url.startsWith(origin+'/'))return route.continue();requetes.push(url);return route.abort();});
 await lien.addInitScript(()=>localStorage.setItem('fimaac_db_v1','{source locale synthétique'));
 const pageLien=await lien.newPage();await pageLien.goto(`${origin}/?controle=1#access_token=factice&refresh_token=factice&type=recovery`);
 await pageLien.getByRole('heading',{name:'Lien de connexion indisponible'}).waitFor();
 assert.equal(await pageLien.evaluate(()=>window.location.hash),'');assert.equal(await pageLien.evaluate(()=>window.location.search),'?controle=1');
 assert.equal(await pageLien.evaluate(()=>localStorage.getItem('fimaac_db_v1')),'{source locale synthétique');assert.equal(await pageLien.locator('input[type="email"]').count(),0);
 // Les feuilles de polices locales peuvent avoir été demandées avant le JS ;
 // aucune destination externe ne doit recevoir le fragment.
 assert(requetes.every(url=>!url.includes('access_token')&&!url.includes('refresh_token')));await lien.close();
 const context=await browser.newContext();await context.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
 const page=await context.newPage();await page.goto(`${origin}/#/login`);await page.locator('input[type="email"]').waitFor();
 const valide=await page.evaluate(()=>localStorage.getItem('fimaac_db_v1'));assert(valide);
 const brut='{synthétique invalide';await page.evaluate(v=>localStorage.setItem('fimaac_db_v1',v),brut);await page.reload();
 await page.getByRole('heading',{name:/Stockage local protégé/}).waitFor();assert.equal(await page.locator('input[type="email"]').count(),0);
 assert.equal(await page.evaluate(()=>localStorage.getItem('fimaac_db_v1')),brut);
 const telechargement=page.waitForEvent('download');await page.getByRole('button',{name:/Télécharger la copie brute/}).click();
 assert.equal(await readFile(await (await telechargement).path(),'utf8'),brut);
 await page.reload();await page.getByRole('heading',{name:/Stockage local protégé/}).waitFor();assert.equal(await page.evaluate(()=>localStorage.getItem('fimaac_db_v1')),brut);
 const futur=JSON.stringify({...JSON.parse(valide),version:999});await page.evaluate(v=>localStorage.setItem('fimaac_db_v1',v),futur);await page.reload();
 await page.getByText(/version plus récente/).waitFor();assert.equal(await page.evaluate(()=>localStorage.getItem('fimaac_db_v1')),futur);
 await context.close();
 const multi=await browser.newContext();await multi.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
 const premier=await multi.newPage(),second=await multi.newPage();await premier.goto(`${origin}/#/login`);await second.goto(`${origin}/#/login`);
 await premier.locator('input[type="email"]').waitFor();await second.evaluate(()=>localStorage.setItem('fimaac_db_v1','{autre-onglet'));
 await premier.getByRole('heading',{name:/Stockage local protégé/}).waitFor();assert.equal(await premier.evaluate(()=>localStorage.getItem('fimaac_db_v1')),'{autre-onglet');
 const sauvegardeMemoire=premier.waitForEvent('download');await premier.getByRole('button',{name:/Télécharger l’état en mémoire/}).click();
 const copieMemoire=JSON.parse(await readFile(await (await sauvegardeMemoire).path(),'utf8'));assert.equal(copieMemoire.booted,true);
 await multi.close();
 // Écriture modifiée sans événement dans ce même onglet : reproduit une
 // modification observée avant la livraison d'un événement inter-onglets.
 const retard=await browser.newContext();await retard.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
 const retardPage=await retard.newPage();await retardPage.goto(`${origin}/#/login`);
 await retardPage.locator('input[type="email"]').fill('compta@cabinet.demo');await retardPage.locator('input[type="password"]').fill('Cabinet@2026');
 const externe=await retardPage.evaluate(()=>{const d=JSON.parse(localStorage.getItem('fimaac_db_v1'));d.companies[0].name='Modification synthétique extérieure';const s=JSON.stringify(d);localStorage.setItem('fimaac_db_v1',s);return s;});
 await retardPage.getByRole('button',{name:'Se connecter'}).click();await retardPage.getByRole('heading',{name:/Stockage local protégé/}).waitFor();
 assert.equal(await retardPage.evaluate(()=>localStorage.getItem('fimaac_db_v1')),externe);
 await retard.close();
 // Deux pages coopérantes : une mutation doit attendre le verrou Web Locks.
 const verrous=await browser.newContext();await verrous.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
 const bloqueur=await verrous.newPage(),travail=await verrous.newPage();await bloqueur.goto(`${origin}/#/login`);await travail.goto(`${origin}/#/login`);
 assert.equal(await bloqueur.evaluate(()=>!!navigator.locks),true,'Web Locks doit être disponible dans Chromium sur cette origine');
 await bloqueur.evaluate(()=>{window.verrouPris=false;window.verrouTest=navigator.locks.request('fimaac-local-store-v1',()=>{window.verrouPris=true;return new Promise(r=>{window.libererVerrou=r;});});});
 await bloqueur.waitForFunction(()=>window.verrouPris===true);
 await travail.locator('input[type="email"]').fill('compta@cabinet.demo');await travail.locator('input[type="password"]').fill('Cabinet@2026');
 await travail.getByRole('button',{name:'Se connecter'}).click();
 await travail.waitForFunction(async()=>((await navigator.locks.query()).pending||[]).some(x=>x.name==='fimaac-local-store-v1'));
 assert.equal(await travail.evaluate(()=>JSON.parse(localStorage.getItem('fimaac_db_v1')).session.userId),null);
 await bloqueur.evaluate(()=>window.libererVerrou());
 await travail.waitForFunction(()=>JSON.parse(localStorage.getItem('fimaac_db_v1')).session.userId!==null);
 // Un échec du remplacement ne doit ni écraser la base ni afficher un succès.
 await travail.goto(`${origin}/#/app/parametres?onglet=data`);
 await travail.getByRole('button',{name:'Réinitialiser',exact:true}).waitFor();
 const avantQuota=await travail.evaluate(()=>{const brut=localStorage.getItem('fimaac_db_v1');const original=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='fimaac_db_v1')throw new DOMException('quota','QuotaExceededError');return original.call(this,k,v);};return brut;});
 await travail.getByRole('button',{name:'Réinitialiser',exact:true}).click();await travail.getByRole('button',{name:'Effacer et restaurer'}).click();
 await travail.getByText(/Opération non effectuée/).waitFor();assert.equal(await travail.evaluate(()=>localStorage.getItem('fimaac_db_v1')),avantQuota);
 await verrous.close();console.log('Stockage protégé, concurrence et échec de remplacement : contrôles synthétiques réussis.');
}finally{await browser?.close();await new Promise((resolve,reject)=>server.httpServer.close(e=>e?reject(e):resolve()));}
