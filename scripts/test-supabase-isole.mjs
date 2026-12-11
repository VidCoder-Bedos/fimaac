// Build d'essai uniquement : réponses fictives, aucun contact avec Supabase réel.
import { preview } from 'vite';
import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const executablePath = process.env.CHROME_PATH || ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(existsSync);
if (!executablePath) throw new Error('Chromium introuvable. Définir CHROME_PATH.');
const build = await readFile('dist/index.html', 'utf8');
assert(!build.includes('fimaac_db_v1'), 'Le build Supabase ne doit pas inclure le store local.');
const server = await preview({ preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
let browser;
try {
  const address = server.httpServer.address();
  if (!address || typeof address === 'string') throw new Error('Port indisponible');
  const origin = `http://127.0.0.1:${address.port}`;
  browser = await chromium.launch({ executablePath, args: ['--no-sandbox'] });
  const page = await browser.newPage();
  const user = { id:'user-test', email:'test@example.invalid', aud:'authenticated', role:'authenticated', app_metadata:{}, user_metadata:{}, created_at:'2026-01-01T00:00:00Z' };
  const token = [{alg:'none',typ:'JWT'}, {sub:'user-test',exp:Math.floor(Date.now()/1000)+3600,session_id:'fake'}].map(x=>Buffer.from(JSON.stringify(x)).toString('base64url')).concat('test').join('.');
  const calls = [];
  let refuserConnexion = true;
  let mfa = false;
  let mfaVerifie = false;
  const factorId = '33333333-3333-4333-8333-333333333333';
  const mfaUser = {...user, factors:[{id:factorId,factor_type:'totp',status:'verified',friendly_name:'Application test',created_at:'2026-01-01T00:00:00Z',updated_at:'2026-01-01T00:00:00Z'}]};
  const tokenNiveau = (aal) => [{alg:'none',typ:'JWT'}, {sub:'user-test',exp:Math.floor(Date.now()/1000)+3600,session_id:'fake',aal}].map(x=>Buffer.from(JSON.stringify(x)).toString('base64url')).concat('test').join('.');
  const unexpected = [];
  await page.route('**/*', async (route) => {
    const url = route.request().url();
    if (url.startsWith(origin + '/') || url.startsWith('data:') || url.startsWith('blob:')) return route.continue();
    if (!url.startsWith('https://testprojet.supabase.co/')) { unexpected.push(url); return route.abort(); }
    calls.push(url);
    let body;
    if (url.includes('/token') && refuserConnexion) return route.fulfill({status:400,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({message:'Identifiants refusés'})});
    if (url.includes('/token')) body = {access_token:mfa ? tokenNiveau('aal1') : token,refresh_token:'fake',expires_in:3600,token_type:'bearer',user:mfa ? mfaUser : user};
    else if (url.includes('/auth/v1/user')) body = mfa ? mfaUser : user;
    else if (url.endsWith('/challenge')) body = {id:'test-challenge',type:'totp',expires_at:Math.floor(Date.now()/1000)+60};
    else if (url.endsWith('/verify')) {
      const requete = route.request().postDataJSON();
      if (requete.code !== '123456') return route.fulfill({status:400,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({message:'Code incorrect'})});
      mfaVerifie = true;
      body = {access_token:tokenNiveau('aal2'),refresh_token:'fake-2',expires_in:3600,token_type:'bearer',user:mfaUser};
    }
    else if (url.includes('/logout')) return route.fulfill({status:204});
    else if (url.includes('/rest/v1/fimaac_organizations')) body = [{id:'o',name:'Cabinet fictif',country_code:'TG'}];
    else if (url.includes('/rest/v1/fimaac_companies')) body = [{id:'11111111-1111-4111-8111-111111111111',name:'Entreprise fictive',organization_id:'o',country_code:'TG',currency_code:'XOF'}];
    else if (url.includes('/rest/v1/fimaac_documents')) body = new URL(url).searchParams.get('offset') === '25' ? [{id:'next',original_name:'Facture page deux.pdf',size_bytes:1234,created_at:'2026-01-01T00:00:00Z'}] : Array.from({length:26}, (_,i) => ({id:String(i),original_name:i===0?'Facture fictive.pdf':`Document fictif ${i}.pdf`,size_bytes:1234,created_at:'2026-01-01T00:00:00Z'}));
    else if (url.includes('/rest/v1/fimaac_entry_drafts')) body = [{id:'22222222-2222-4222-8222-222222222222',entry_date:'2026-01-01',label:'Brouillon fictif'}];
    else if (url.includes('/rest/v1/fimaac_entry_draft_lines')) body = [{id:'l',line_number:1,account_code:'401',direction:'credit',amount_minor:'9007199254740993'}];
    else if (url.includes('/rest/v1/rpc/fimaac_check_entry_draft')) body = [{line_count:2,debit_minor:'9007199254740993',credit_minor:'9007199254740993',balanced:true}];
    else { unexpected.push(url); return route.abort(); }
    return route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(body)});
  });
  await page.goto(origin);
  const menu = page.getByRole('complementary', { name:'Fonctionnalités' });
  await menu.waitFor();
  assert.equal(await menu.evaluate(el => getComputedStyle(el).position), 'fixed');
  assert.equal(await menu.getByText('Comptabilité').count(), 1);
  await page.getByLabel('Adresse e-mail').fill('test@example.invalid');
  await page.getByLabel('Mot de passe').fill('test');
  await page.getByRole('button', { name:'Se connecter' }).click();
  await page.getByRole('alert').getByText(/Connexion impossible/).waitFor();
  assert.equal(await page.getByRole('option', {name:/Entreprise fictive/}).count(), 0);
  refuserConnexion = false;
  await page.getByRole('button', { name:'Se connecter' }).click();
  await page.getByRole('option', {name:/Entreprise fictive/}).waitFor({timeout:15000,state:'attached'});
  await page.getByLabel('Sélectionner une entreprise').selectOption('11111111-1111-4111-8111-111111111111');
  await menu.getByRole('button', {name:'Documents'}).click();
  await page.getByText(/Facture fictive.pdf/).waitFor();
  await page.getByRole('navigation', {name:'Pages des documents'}).getByRole('button', {name:'Suivant'}).click();
  await page.getByText(/Facture page deux.pdf/).waitFor();
  await page.getByRole('navigation', {name:'Pages des documents'}).getByRole('button', {name:'Précédent'}).click();
  await page.getByText(/Facture fictive.pdf/).waitFor();
  await menu.getByRole('button', {name:'Comptabilité'}).click();
  await page.getByRole('button', {name:/Brouillon fictif/}).click();
  await page.getByText(/9007199254740993 unités mineures/).waitFor();
  await page.getByRole('button', {name:'Contrôler les totaux'}).click();
  await page.getByText('Totaux équilibrés au moment du contrôle').waitFor();
  await page.getByText(/ce résultat ne valide ni ne comptabilise/).waitFor();
  assert(calls.some(x => x.includes('fimaac_entry_draft_lines') && decodeURIComponent(x).includes('entry_id=eq.22222222-2222-4222-8222-222222222222')));
  assert.deepEqual(await page.evaluate(() => Object.keys(localStorage)), [], 'Pas de données ni de session en stockage local.');
  assert.deepEqual(await page.evaluate(() => Object.keys(sessionStorage)), [], 'Pas de session en sessionStorage.');
  assert.deepEqual(await page.evaluate(async () => (await indexedDB.databases()).map((db) => db.name)), [], 'Aucune base IndexedDB créée.');
  await page.getByRole('button', { name:'Se déconnecter' }).click();
  await page.getByRole('button', { name:'Se connecter' }).waitFor();
  mfa = true;
  await page.getByLabel('Mot de passe').fill('test');
  await page.getByRole('button', { name:'Se connecter' }).click();
  await page.getByText('Vérification en deux étapes').waitFor();
  assert.equal(await page.getByRole('option', {name:/Entreprise fictive/}).count(), 0);
  await page.getByLabel('Code à six chiffres').fill('000000');
  await page.getByRole('button', {name:'Vérifier'}).click();
  await page.getByRole('alert').getByText(/Code invalide/).waitFor();
  await page.getByLabel('Code à six chiffres').fill('123456');
  await page.getByRole('button', {name:'Vérifier'}).click();
  await page.getByRole('option', {name:/Entreprise fictive/}).waitFor({state:'attached'});
  assert.equal(mfaVerifie, true);
  await page.getByRole('button', {name:'Se déconnecter'}).click();
  await page.getByRole('button', {name:'Se connecter'}).waitFor();
  assert(calls.some(x => x.includes('fimaac_companies')));
  assert.deepEqual(unexpected, [], `Requête externe inattendue : ${unexpected.join(', ')}`);
  console.log('Mode Supabase isolé : connexion, lecture et déconnexion simulées, sans stockage local.');
} finally {
  await browser?.close();
  await new Promise((resolve, reject) => server.httpServer.close(error => error ? reject(error) : resolve()));
}
