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
  const creations = [];
  const creationsBrouillons = [];
  const creationsJournaux = [];
  const creationsComptes = [];
  const validations = [];
  const creationsPeriodes = [];
  const contrepassations = [];
  let cloturesPeriodes=0; let periodeCloturee=false;
  await page.route('**/*', async (route) => {
    const url = route.request().url();
    if (url.startsWith('https://app-fimaac.example.invalid/')) return route.fulfill({status:200,contentType:'text/html',body:build});
    if (url.startsWith(origin + '/') || url.startsWith('data:') || url.startsWith('blob:')) return route.continue();
    if (!url.startsWith('https://testprojet.supabase.co/')) { unexpected.push(url); return route.abort(); }
    calls.push(url);
    let body;
    if (url.includes('/auth/v1/signup')) body = {user,session:null};
    else if (url.includes('/auth/v1/recover')) body = {};
    else if (url.includes('/token') && refuserConnexion) return route.fulfill({status:400,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({message:'Identifiants refusés'})});
    else if (url.includes('/token')) body = {access_token:mfa ? tokenNiveau('aal1') : token,refresh_token:'fake',expires_in:3600,token_type:'bearer',user:mfa ? mfaUser : user};
    else if (url.includes('/auth/v1/user')) body = mfa ? mfaUser : user;
    else if (url.endsWith('/auth/v1/factors') && route.request().method() === 'POST') body = {id:factorId,type:'totp',totp:{secret:'ABCDEFGHIJKLMNOP',uri:'otpauth://totp/test',qr_code:''}};
    else if (url.endsWith('/challenge')) body = {id:'test-challenge',type:'totp',expires_at:Math.floor(Date.now()/1000)+60};
    else if (url.endsWith('/verify')) {
      const requete = route.request().postDataJSON();
      if (requete.code !== '123456') return route.fulfill({status:400,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({message:'Code incorrect'})});
      mfaVerifie = true;
      body = {access_token:tokenNiveau('aal2'),refresh_token:'fake-2',expires_in:3600,token_type:'bearer',user:mfaUser};
    }
    else if (url.includes('/logout')) return route.fulfill({status:204});
    else if (url.includes('/rest/v1/rpc/fimaac_recent_original_requests')) {
      assert.deepEqual(route.request().postDataJSON(),{p_company:'11111111-1111-4111-8111-111111111111'});
      body=[{request_id:'11111111-1111-4111-8111-111111111111',company_id:'11111111-1111-4111-8111-111111111111',original_name:'Pièce récente.pdf',size_bytes:3,state:'pending',expires_at:'2026-12-11T15:00:00Z',document_id:null,created_at:'2026-12-11T14:00:00Z'}];
    }
    else if (url.includes('/rest/v1/rpc/fimaac_original_request_status')) {
      const p=route.request().postDataJSON();
      if(p.p_request_id==='99999999-9999-4999-8999-999999999999') body=[];
      else { const etat=({'44444444-4444-4444-8444-444444444444':'pending','55555555-5555-4555-8555-555555555555':'expired','66666666-6666-4666-8666-666666666666':'cancelled','77777777-7777-4777-8777-777777777777':'incoherent'})[p.p_request_id]??'completed';body=[{request_id:p.p_request_id,company_id:p.p_request_id==='22222222-2222-4222-8222-222222222222'?'22222222-2222-4222-8222-222222222222':'11111111-1111-4111-8111-111111111111',original_name:'Pièce synthétique.pdf',size_bytes:3,state:etat,expires_at:'2026-12-11T15:00:00Z',document_id:etat==='completed'?'33333333-3333-4333-8333-333333333333':null,created_at:'2026-12-11T14:00:00Z'}]; }
    }
    else if (url.includes('/rest/v1/rpc/fimaac_export_company_snapshot')) {
      const p = route.request().postDataJSON();
      assert.equal(p.p_company_id, '11111111-1111-4111-8111-111111111111');
      body = {version:1,type:'fimaac-export-consultatif',created_at:'2026-01-01T00:00:00Z',company:{id:p.p_company_id,organization_id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',name:'Entreprise fictive',country_code:'TG',currency_code:'XOF'},journals:[],drafts:[],lines:[],documents:[],counts:{journals:0,drafts:0,lines:0,documents:0},limitations:['originaux absents','autres modules absents','restauration automatique indisponible']};
    }
    else if (url.includes('/rest/v1/rpc/fimaac_open_periods_for_date')) {
      assert.deepEqual(route.request().postDataJSON(),{p_company:'11111111-1111-4111-8111-111111111111',p_date:'2026-01-02'});
      body=[{id:'66666666-6666-4666-8666-666666666666',starts_on:'2026-01-01',ends_on:'2026-12-31'}];
    }
    else if (url.includes('/rest/v1/rpc/fimaac_recent_reversal_requests')) body=contrepassations.length<2?[]:[{request_id:contrepassations[0].p_request,entry_id:'88888888-8888-4888-8888-888888888888',company_id:'11111111-1111-4111-8111-111111111111',source_id:'77777777-7777-4777-8777-777777777777',period_id:'66666666-6666-4666-8666-666666666666',entry_date:'2026-01-02',entry_number:'2',approved_at:'2026-01-01T12:00:00Z'}];
    else if (url.includes('/rest/v1/rpc/fimaac_reverse_entry')) {
      contrepassations.push(route.request().postDataJSON());
      if(contrepassations.length===1)return route.fulfill({status:503,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({message:'Résultat inconnu'})});
      body='88888888-8888-4888-8888-888888888888';
    }
    else if (url.includes('/rest/v1/rpc/fimaac_list_posted_entries')) {
      const p=route.request().postDataJSON();assert.equal(p.p_company,'11111111-1111-4111-8111-111111111111');
      body=[{id:'77777777-7777-4777-8777-777777777777',journal_id:'33333333-3333-4333-8333-333333333333',period_id:'66666666-6666-4666-8666-666666666666',entry_date:'2026-01-01',entry_number:'1',label:'Écriture fictive',reversal_of:null}];
    }
    else if (url.includes('/rest/v1/rpc/fimaac_posted_entry_detail')) {
      const p=route.request().postDataJSON();assert.deepEqual(p,{p_company:'11111111-1111-4111-8111-111111111111',p_entry:'77777777-7777-4777-8777-777777777777'});
      body={id:p.p_entry,company_id:p.p_company,journal_id:'33333333-3333-4333-8333-333333333333',period_id:'66666666-6666-4666-8666-666666666666',entry_date:'2026-01-01',entry_number:'1',label:'Écriture fictive',reversal_of:null,reversal_reason:null,reversed_by:null,line_count:2,debit_minor:'9007199254740993',credit_minor:'9007199254740993',lines:[{id:'44444444-4444-4444-8444-444444444444',number:1,account_code:'601',account_label:'Achats fictifs',direction:'debit',amount_minor:'9007199254740993'},{id:'55555555-5555-4555-8555-555555555555',number:2,account_code:'401',account_label:'Fournisseurs fictifs',direction:'credit',amount_minor:'9007199254740993'}]};
    }
    else if (url.includes('/rest/v1/rpc/fimaac_list_periods')) {
      const p=route.request().postDataJSON();assert.equal(p.p_company,'11111111-1111-4111-8111-111111111111');
      body=[{id:'66666666-6666-4666-8666-666666666666',starts_on:'2026-01-01',ends_on:'2026-12-31',state:periodeCloturee?'closed':'open'}];
    }
    else if (url.includes('/rest/v1/rpc/fimaac_create_period_once')) {
      creationsPeriodes.push(route.request().postDataJSON());
      if(creationsPeriodes.length===1) return route.fulfill({status:503,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({message:'Résultat inconnu'})});
      body='66666666-6666-4666-8666-666666666666';
    }
    else if (url.includes('/rest/v1/rpc/fimaac_recent_period_requests')) body=creationsPeriodes.length<2?[]:[{request_id:creationsPeriodes[0].p_request,period_id:'66666666-6666-4666-8666-666666666666',company_id:'11111111-1111-4111-8111-111111111111',starts_on:'2026-01-01',ends_on:'2026-12-31',state:periodeCloturee?'closed':'open',created_at:'2026-01-01T12:00:00Z'}];
    else if (url.includes('/rest/v1/rpc/fimaac_close_period_for_company')) {
      assert.deepEqual(route.request().postDataJSON(),{p_company:'11111111-1111-4111-8111-111111111111',p_period:'66666666-6666-4666-8666-666666666666'});
      cloturesPeriodes++;periodeCloturee=true;
      return route.fulfill({status:503,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({message:'Résultat inconnu'})});
    }
    else if (url.includes('/rest/v1/rpc/fimaac_preview_posting')) {
      const p=route.request().postDataJSON();
      assert.deepEqual(p,{p_company:'11111111-1111-4111-8111-111111111111',p_draft:'22222222-2222-4222-8222-222222222222'});
      body={company_id:p.p_company,draft_id:p.p_draft,journal_id:'33333333-3333-4333-8333-333333333333',entry_date:'2026-01-01',label:'Brouillon fictif',digest:'a'.repeat(64),line_count:2,debit_minor:'9007199254740993',credit_minor:'9007199254740993',balanced:true,lines:[{id:'44444444-4444-4444-8444-444444444444',number:1,account_code:'601',account_label:'Achats fictifs',account_active:true,direction:'debit',amount_minor:'9007199254740993'},{id:'55555555-5555-4555-8555-555555555555',number:2,account_code:'401',account_label:'Fournisseurs fictifs',account_active:true,direction:'credit',amount_minor:'9007199254740993'}]};
    }
    else if (url.includes('/rest/v1/rpc/fimaac_open_periods_for_draft')) body=[{id:'66666666-6666-4666-8666-666666666666',starts_on:'2026-01-01',ends_on:'2026-12-31'}];
    else if (url.includes('/rest/v1/rpc/fimaac_recent_posting_requests')) body=validations.length<2?[]:[{request_id:validations[0].p_request,entry_id:'77777777-7777-4777-8777-777777777777',company_id:'11111111-1111-4111-8111-111111111111',draft_id:'22222222-2222-4222-8222-222222222222',period_id:'66666666-6666-4666-8666-666666666666',entry_date:'2026-01-01',entry_number:'1',approved_at:'2026-01-01T12:00:00Z'}];
    else if (url.includes('/rest/v1/rpc/fimaac_post_draft')) {
      validations.push(route.request().postDataJSON());
      if(validations.length===1) return route.fulfill({status:503,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({message:'Résultat inconnu'})});
      body='77777777-7777-4777-8777-777777777777';
    }
    else if (url.includes('/rest/v1/rpc/fimaac_list_chart_accounts')) body = [{id:'44444444-4444-4444-8444-444444444444',code:'401',label:'Fournisseurs fictifs',active:true}];
    else if (url.includes('/rest/v1/rpc/fimaac_create_chart_account_once')) {
      creationsComptes.push(route.request().postDataJSON());
      if (creationsComptes.length === 1) return route.fulfill({status:503,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({message:'Résultat inconnu'})});
      body = '55555555-5555-4555-8555-555555555555';
    }
    else if (url.includes('/rest/v1/rpc/fimaac_deactivate_chart_account')) body = true;
    else if (url.includes('/rest/v1/rpc/fimaac_trial_balance')) {
      assert.deepEqual(route.request().postDataJSON(), {p_company:'11111111-1111-4111-8111-111111111111',p_from:'2026-01-01',p_to:'2026-12-31'});
      body = [{account_code:'401',debit_minor:'0',credit_minor:'18446744073709551614',net_debit_minor:'-18446744073709551614'}];
    }
    else if (url.includes('/rest/v1/rpc/fimaac_recent_journal_requests')) body = [];
    else if (url.includes('/rest/v1/rpc/fimaac_create_journal_once')) {
      creationsJournaux.push(route.request().postDataJSON());
      if (creationsJournaux.length === 1) return route.fulfill({status:503,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({message:'Résultat inconnu'})});
      body = '33333333-3333-4333-8333-333333333333';
    }
    else if (url.includes('/rest/v1/rpc/fimaac_recent_draft_requests')) body = [];
    else if (url.includes('/rest/v1/rpc/fimaac_create_entry_draft_once')) {
      creationsBrouillons.push(route.request().postDataJSON());
      if (creationsBrouillons.length === 1) return route.fulfill({status:503,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({message:'Résultat inconnu'})});
      body = '22222222-2222-4222-8222-222222222222';
    }
    else if (url.includes('/rest/v1/rpc/fimaac_recent_creation_requests')) body = [{request_id:'55555555-5555-4555-8555-555555555555',request_kind:'organization',organization_id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',organization_name:'Cabinet récent',company_id:null,company_name:null,created_at:'2026-12-11T00:00:00Z'}];
    else if (url.includes('/rest/v1/rpc/fimaac_create_organization_once')) {
      creations.push(route.request().postDataJSON());
      if (creations.length === 1) return route.fulfill({status:400,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({message:'Résultat inconnu'})});
      body = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    }
    else if (url.includes('/rest/v1/rpc/fimaac_create_company_once')) { creations.push(route.request().postDataJSON()); body = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'; }
    else if (url.includes('/rest/v1/fimaac_organizations')) body = new URL(url).searchParams.get('offset') === '25' ? [{id:'onext',name:'Cabinet page deux',country_code:'TG'}] : Array.from({length:26}, (_,i) => ({id:i===0?'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa':`o${i}`,name:i===0?'Cabinet fictif':`Cabinet ${i}`,country_code:'TG'}));
    else if (url.includes('/rest/v1/fimaac_companies')) body = new URL(url).searchParams.get('offset') === '25' ? [{id:'22222222-2222-4222-8222-222222222223',name:'Entreprise page deux',organization_id:'o',country_code:'TG',currency_code:'XOF'}] : Array.from({length:26}, (_,i) => ({id:i===0?'11111111-1111-4111-8111-111111111111':`company${i}`,name:i===0?'Entreprise fictive':`Entreprise ${i}`,organization_id:'o',country_code:'TG',currency_code:'XOF'}));
    else if (url.includes('/rest/v1/fimaac_journals')) body = new URL(url).searchParams.get('offset') === '25' ? [{id:'j-next',code:'VT',name:'Ventes fictives'}] : Array.from({length:26}, (_,i) => ({id:i===0?'33333333-3333-4333-8333-333333333333':String(i),code:`AC${i}`,name:i===0?'Achats fictifs':`Journal fictif ${i}`}));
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
  await page.getByText(/L'inscription et la récupération de mot de passe sont indisponibles/).waitFor();
  assert.equal(await page.getByRole('button', {name:'Créer un compte'}).count(), 0);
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
  await page.getByRole('button', {name:'Voir mes créations récentes'}).click();
  await page.getByRole('listitem').filter({hasText:'Cabinet récent'}).waitFor();
  await page.getByText(/l'absence ne prouve pas un échec/).waitFor();
  await page.getByLabel("Nom de l'organisation").fill('Cabinet test');
  await page.getByRole('button', {name:"Créer l'organisation"}).click();
  await page.getByRole('status').getByText(/Résultat non confirmé/).waitFor();
  await page.getByRole('button', {name:'Réessayer la même demande'}).click();
  await page.getByRole('status').getByText(/Création confirmée/).waitFor();
  assert.deepEqual(creations[0], creations[1], 'Une reprise utilise la même clé et les mêmes données.');
  await page.getByLabel("Organisation de l'entreprise").selectOption('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
  await page.getByLabel("Nom de l'entreprise").fill('Entreprise test');
  await page.getByRole('button', {name:"Créer l'entreprise"}).click();
  await page.getByRole('status').getByText(/Création confirmée/).waitFor();
  assert.equal(creations[2].p_organization_id, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
  assert.notEqual(creations[2].p_request_id, creations[1].p_request_id);
  await page.getByLabel('Sélectionner une entreprise').selectOption('11111111-1111-4111-8111-111111111111');
  const blocExport = page.getByRole('region', {name:'Export consultatif'});
  await blocExport.getByText(/ne contient pas les originaux/).waitFor();
  const [download] = await Promise.all([page.waitForEvent('download'), blocExport.getByRole('button', {name:'Exporter les données consultatives'}).click()]);
  assert.equal(download.suggestedFilename(), 'fimaac-export-consultatif.json');
  const exportData = JSON.parse(await readFile(await download.path(), 'utf8'));
  assert.equal(exportData.company.id, '11111111-1111-4111-8111-111111111111');
  assert.equal(exportData.type, 'fimaac-export-consultatif');
  assert(exportData.limitations.includes('originaux absents'));

  await page.getByRole('navigation', {name:'Pages des organisations'}).getByRole('button', {name:'Suivant'}).click();
  await page.getByRole('listitem').filter({hasText:'Cabinet page deux'}).waitFor();
  assert.equal(await page.getByLabel('Sélectionner une entreprise').inputValue(), '11111111-1111-4111-8111-111111111111');
  await page.getByRole('navigation', {name:'Pages des entreprises'}).getByRole('button', {name:'Suivant'}).click();
  await page.getByRole('option', {name:'Entreprise page deux — TG · XOF'}).waitFor({state:'attached'});
  assert.equal(await page.getByLabel('Sélectionner une entreprise').inputValue(), '');
  await page.getByRole('navigation', {name:'Pages des entreprises'}).getByRole('button', {name:'Précédent'}).click();
  await page.getByRole('option', {name:/Entreprise fictive/}).waitFor({state:'attached'});
  await page.getByLabel('Sélectionner une entreprise').selectOption('11111111-1111-4111-8111-111111111111');
  await menu.getByRole('button', {name:'Journaux'}).click();
  await page.getByRole('listitem').filter({hasText:'Achats fictifs'}).waitFor();
  const creationJournal = page.getByRole('region', {name:'Création expérimentale de journal'});
  await creationJournal.getByRole('button', {name:'Voir mes demandes de journal'}).click();
  await creationJournal.getByText(/Aucune demande visible dans cette fenêtre/).waitFor();
  await creationJournal.getByLabel('Code du journal').fill('VE');
  await creationJournal.getByLabel('Nom du journal').fill('Ventes fictives');
  await creationJournal.getByRole('button', {name:'Créer le journal'}).click();
  await creationJournal.getByRole('status').getByText(/Résultat non confirmé/).waitFor();
  await menu.getByRole('button', {name:'Documents'}).click();
  await menu.getByRole('button', {name:'Journaux'}).click();
  await creationJournal.getByRole('button', {name:'Réessayer le même journal'}).click();
  await creationJournal.getByRole('status').getByText(/Journal créé/).waitFor();
  assert.deepEqual(creationsJournaux[0], creationsJournaux[1]);
  assert.equal(creationsJournaux[0].p_company_id, '11111111-1111-4111-8111-111111111111');
  await page.getByRole('navigation', {name:'Pages des journaux'}).getByRole('button', {name:'Suivant'}).click();
  await page.getByText(/Ventes fictives/).waitFor();
  await page.getByRole('navigation', {name:'Pages des journaux'}).getByRole('button', {name:'Précédent'}).click();
  await page.getByRole('listitem').filter({hasText:'Achats fictifs'}).waitFor();
  assert(calls.some(x => x.includes('fimaac_journals') && decodeURIComponent(x).includes('company_id=eq.11111111-1111-4111-8111-111111111111')));
  await menu.getByRole('button', {name:'Documents'}).click();
  await page.getByText(/Facture fictive.pdf/).waitFor();
  const reconciliation=page.getByRole('region',{name:"Réconciliation expérimentale d'un original"});
  await reconciliation.getByRole('button',{name:'Voir mes demandes récentes'}).click();
  await reconciliation.getByText(/Pièce récente.pdf/).waitFor();
  await reconciliation.getByRole('button',{name:'Utiliser cette référence'}).click();
  assert.equal(await reconciliation.getByLabel('Référence de la demande').inputValue(),'11111111-1111-4111-8111-111111111111');
  await reconciliation.getByRole('button',{name:'Vérifier la demande'}).click();
  await reconciliation.getByText(/Finalisation enregistrée en base/).waitFor();
  await reconciliation.getByText('Pièce synthétique.pdf — 3 octets').waitFor();
  for (const [id,message] of [
    ['44444444-4444-4444-8444-444444444444',/Réservation en attente/],
    ['55555555-5555-4555-8555-555555555555',/Réservation expirée/],
    ['66666666-6666-4666-8666-666666666666',/Réservation annulée/],
    ['77777777-7777-4777-8777-777777777777',/État incohérent/],
  ]) {
    await reconciliation.getByLabel('Référence de la demande').fill(id);
    assert.equal(await reconciliation.getByText('Pièce synthétique.pdf — 3 octets').count(),0);
    await reconciliation.getByRole('button',{name:'Vérifier la demande'}).click();
    await reconciliation.getByText(message).waitFor();
  }
  await reconciliation.getByLabel('Référence de la demande').fill('99999999-9999-4999-8999-999999999999');
  await reconciliation.getByRole('button',{name:'Vérifier la demande'}).click();
  await reconciliation.getByText(/Aucune demande visible/).waitFor();
  await reconciliation.getByLabel('Référence de la demande').fill('22222222-2222-4222-8222-222222222222');
  await reconciliation.getByRole('button',{name:'Vérifier la demande'}).click();
  await reconciliation.getByText(/demande non accessible dans ce dossier/).waitFor();
  assert.equal(await reconciliation.getByText('Pièce synthétique.pdf — 3 octets').count(),0);
  await page.getByRole('navigation', {name:'Pages des documents'}).getByRole('button', {name:'Suivant'}).click();
  await page.getByText(/Facture page deux.pdf/).waitFor();
  await page.getByRole('navigation', {name:'Pages des documents'}).getByRole('button', {name:'Précédent'}).click();
  await page.getByText(/Facture fictive.pdf/).waitFor();
  await menu.getByRole('button', {name:'Comptabilité'}).click();
  const comptes = page.getByRole('region', {name:'Comptes du dossier'});
  await comptes.getByText(/Aucun plan réglementaire/).waitFor();
  await comptes.getByRole('button', {name:'Charger les comptes'}).click();
  await comptes.getByText(/Fournisseurs fictifs/).waitFor();
  await comptes.getByRole('button', {name:'Désactiver 401'}).click();
  await comptes.getByRole('button', {name:'Confirmer la désactivation'}).click();
  await comptes.getByRole('status').getByText(/Compte désactivé/).waitFor();
  await comptes.getByLabel('Code du compte').fill('601');
  await comptes.getByLabel('Libellé du compte').fill('Achats fictifs');
  await comptes.getByRole('button', {name:'Créer le compte'}).click();
  await comptes.getByRole('status').getByText(/Résultat non confirmé/).waitFor();
  await comptes.getByRole('button', {name:'Réessayer le même compte'}).click();
  await comptes.getByRole('status').getByText(/Compte créé/).waitFor();
  assert.deepEqual(creationsComptes[0], creationsComptes[1]);
  assert.equal(creationsComptes[0].p_company, '11111111-1111-4111-8111-111111111111');
  const balance = page.getByRole('region', {name:'Balance consultative'});
  await balance.getByText(/Aucun solde d'ouverture/).waitFor();
  await balance.getByLabel('Du').fill('2026-01-01'); await balance.getByLabel('Au').fill('2026-12-31');
  await balance.getByRole('button', {name:'Consulter'}).click();
  await balance.getByRole('cell', {name:'-18446744073709551614', exact:true}).waitFor();
  await balance.getByLabel('Au').fill('2026-11-30');
  assert.equal(await balance.getByRole('table').count(), 0, 'Une modification des dates efface le résultat devenu obsolète.');
  const ecritures=page.getByRole('region',{name:'Écritures comptabilisées'});
  await ecritures.getByRole('button',{name:'Charger les écritures'}).click();
  await ecritures.getByRole('button',{name:/Écriture fictive/}).click();
  await ecritures.getByText('Débit 9007199254740993 · Crédit 9007199254740993 unités mineures.').waitFor();
  const correction=ecritures.getByRole('region',{name:'Contrepassation expérimentale'});
  await correction.getByText(/Ligne 1 · 601 — Achats fictifs · Crédit 9007199254740993/).waitFor();
  await correction.getByLabel('Date de contrepassation').fill('2026-01-02');
  await correction.getByLabel('Motif de contrepassation').fill('Erreur de test');
  await correction.getByRole('button',{name:'Vérifier la période'}).click();
  await correction.getByText(/Période ouverte : 2026-01-01/).waitFor();
  assert.equal(await correction.getByRole('button',{name:'Confirmer la contrepassation'}).isDisabled(),true);
  assert.equal(contrepassations.length,0,'Aucune contrepassation sans consentement explicite.');
  await correction.getByRole('checkbox').check();
  await correction.getByRole('button',{name:'Confirmer la contrepassation'}).click();
  await correction.getByText(/Résultat non confirmé/).waitFor();
  await correction.getByRole('button',{name:'Réessayer la même contrepassation'}).click();
  await correction.getByText(/Contrepassation .* confirmée/).waitFor();
  assert.deepEqual(contrepassations[0],contrepassations[1]);
  assert.equal(contrepassations[0].p_consent,true);
  await correction.getByRole('button',{name:'Voir mes contrepassations récentes'}).click();
  await correction.getByText(new RegExp(`Demande ${contrepassations[0].p_request}`)).waitFor();
  const periodes=page.getByRole('region',{name:'Périodes du dossier'});
  await periodes.getByLabel('Début de la période').fill('2026-01-01');
  await periodes.getByLabel('Fin de la période').fill('2026-12-31');
  await periodes.getByRole('button',{name:'Créer la période'}).click();
  await periodes.getByText(/Résultat non confirmé/).waitFor();
  await periodes.getByRole('button',{name:'Réessayer la même période'}).click();
  await periodes.getByText(/Période .* créée/).waitFor();
  assert.deepEqual(creationsPeriodes[0],creationsPeriodes[1]);
  await periodes.getByRole('button',{name:'Voir mes demandes de période'}).click();
  await periodes.getByText(new RegExp(`Demande ${creationsPeriodes[0].p_request}`)).waitFor();
  await periodes.getByRole('button',{name:'Charger les périodes'}).click();
  await periodes.getByRole('button',{name:'Clôturer 2026-01-01'}).click();
  assert.equal(cloturesPeriodes,0,'Une clôture exige confirmation explicite.');
  await periodes.getByRole('button',{name:'Annuler'}).click();
  assert.equal(cloturesPeriodes,0);
  await periodes.getByRole('button',{name:'Clôturer 2026-01-01'}).click();
  await periodes.getByRole('button',{name:'Confirmer la clôture'}).click();
  await periodes.getByText(/Clôture non confirmée/).waitFor();
  assert.equal(cloturesPeriodes,1);
  await periodes.getByRole('button',{name:'Charger les périodes'}).click();
  await periodes.getByText(/2026-01-01 au 2026-12-31 · Clôturée/).waitFor();
  assert.equal(await periodes.getByRole('button',{name:'Clôturer 2026-01-01'}).count(),0);
  const creationBrouillon = page.getByRole('region', {name:'Création expérimentale de brouillon'});
  await creationBrouillon.getByRole('option', {name:/Achats fictifs/}).waitFor({state:'attached'});
  await creationBrouillon.locator('select').first().selectOption('33333333-3333-4333-8333-333333333333');
  await creationBrouillon.getByLabel('Date du brouillon').fill('2026-01-12');
  await creationBrouillon.getByLabel('Libellé du brouillon').fill('Essai synthétique');
  await creationBrouillon.getByLabel('Compte 1').fill('601');
  await creationBrouillon.getByLabel('Montant entier en unités mineures 1').fill('9007199254740993');
  await creationBrouillon.getByLabel('Compte 2').fill('401');
  await creationBrouillon.getByLabel('Montant entier en unités mineures 2').fill('9007199254740993');
  await creationBrouillon.getByRole('button', {name:'Créer le brouillon'}).click();
  await creationBrouillon.getByRole('status').getByText(/Résultat non confirmé/).waitFor();
  await menu.getByRole('button', {name:'Documents'}).click();
  await menu.getByRole('button', {name:'Comptabilité'}).click();
  await creationBrouillon.getByRole('button', {name:'Réessayer le même brouillon'}).click();
  await creationBrouillon.getByRole('status').getByText(/Brouillon créé/).waitFor();
  assert.deepEqual(creationsBrouillons[0], creationsBrouillons[1]);
  assert.equal(creationsBrouillons[0].p_lines[0].amount_minor, '9007199254740993');
  await creationBrouillon.getByRole('button', {name:'Voir mes demandes de brouillon'}).click();
  await creationBrouillon.getByText(/Aucune demande visible dans cette fenêtre/).waitFor();
  await page.getByRole('button', {name:/Brouillon fictif/}).click();
  await page.getByText(/9007199254740993 unités mineures/).waitFor();
  await page.getByRole('button', {name:'Contrôler les totaux'}).click();
  await page.getByText('Totaux équilibrés au moment du contrôle').waitFor();
  await page.getByText(/ce résultat ne valide ni ne comptabilise/).waitFor();
  const validation = page.getByRole('region',{name:'Validation expérimentale'});
  await validation.getByRole('button',{name:'Revoir le brouillon sélectionné'}).click();
  await validation.getByText(/Totaux équilibrés : débit 9007199254740993/).waitFor();
  const comptabiliser=validation.getByRole('button',{name:'Comptabiliser ce brouillon'});
  assert.equal(await comptabiliser.isDisabled(),true,'Aucune validation sans consentement.');
  assert.equal(validations.length,0);
  await validation.getByRole('checkbox').check();
  await comptabiliser.click();
  await validation.getByText(/Résultat non confirmé/).waitFor();
  await menu.getByRole('button',{name:'Documents'}).click();
  await menu.getByRole('button',{name:'Comptabilité'}).click();
  assert.equal(await validation.getByRole('button',{name:'Réessayer la même validation'}).isDisabled(),true,'Le brouillon doit être de nouveau sélectionné.');
  await page.getByRole('button',{name:/Brouillon fictif/}).click();
  await validation.getByRole('button',{name:'Réessayer la même validation'}).click();
  await validation.getByText(/Écriture .* confirmée/).waitFor();
  assert.equal(validations.length,2);
  assert.deepEqual(validations[0],validations[1],'Le rejeu conserve clé, contenu et consentement.');
  assert.equal(validations[0].p_consent,true);
  assert.equal(validations[0].p_digest,'a'.repeat(64));
  await validation.getByRole('button',{name:'Voir mes validations récentes'}).click();
  await validation.getByText(new RegExp(`Demande ${validations[0].p_request}`)).waitFor();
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
  mfa = false;
  await page.getByLabel('Mot de passe').fill('test');
  await page.getByRole('button', {name:'Se connecter'}).click();
  await page.getByRole('option', {name:/Entreprise fictive/}).waitFor({state:'attached'});
  await page.getByText('Sécurité du compte').click();
  await page.getByRole('button', {name:'Activer la double authentification'}).click();
  await page.getByText('ABCDEFGHIJKLMNOP').waitFor();
  await page.getByLabel('Code de votre application').fill('123456');
  await page.getByRole('button', {name:"Confirmer l'activation"}).click();
  await page.getByRole('status').getByText(/Double authentification activée/).waitFor();
  assert.equal(await page.getByText('ABCDEFGHIJKLMNOP').count(), 0, 'La clé secrète disparaît après confirmation.');
  await page.getByRole('button', {name:'Se déconnecter'}).click();
  await page.getByRole('button', {name:'Se connecter'}).waitFor();
  await page.goto('https://app-fimaac.example.invalid/');
  await page.getByRole('button', {name:'Créer un compte'}).click();
  await page.getByLabel('Adresse e-mail').fill('test@example.invalid');
  await page.getByLabel('Mot de passe', {exact:true}).fill('motdepassefort123');
  await page.getByLabel('Confirmer le mot de passe').fill('motdepassefort123');
  await page.getByRole('button', {name:'Envoyer la demande'}).click();
  await page.getByRole('status').getByText(/Si la demande peut être traitée/).waitFor();
  assert(calls.some(x => x.includes('/auth/v1/signup') && new URL(x).searchParams.get('redirect_to') === 'https://app-fimaac.example.invalid/'));
  await page.getByRole('button', {name:'Mot de passe oublié'}).click();
  await page.getByLabel('Adresse e-mail').fill('test@example.invalid');
  await page.getByRole('button', {name:'Envoyer le lien'}).click();
  await page.getByRole('status').getByText(/Si cette adresse peut recevoir un lien/).waitFor();
  assert(calls.some(x => x.includes('/auth/v1/recover') && new URL(x).searchParams.get('redirect_to') === 'https://app-fimaac.example.invalid/'));
  await page.goto('https://app-fimaac.example.invalid/#access_token=' + encodeURIComponent(token) + '&refresh_token=fake&type=recovery');
  await page.reload();
  await page.getByRole('heading', {name:'Choisir un nouveau mot de passe'}).waitFor();
  assert.equal(await page.evaluate(() => window.location.hash), '');
  await page.getByLabel('Nouveau mot de passe').fill('nouveaumotdepasse123');
  await page.getByLabel('Confirmer le mot de passe').fill('nouveaumotdepasse123');
  await page.getByRole('button', {name:'Modifier le mot de passe'}).click();
  await page.getByRole('status').getByText(/Mot de passe modifié/).waitFor();
  assert.equal(await page.getByRole('button', {name:'Se connecter'}).count(), 1);
  await page.goto('https://app-fimaac.example.invalid/#access_token=faux&refresh_token=faux&type=signup');
  await page.reload();
  await page.getByRole('status').getByText(/Si votre lien était valide/).waitFor();
  assert.equal(await page.evaluate(() => window.location.hash), '', 'Le jeton ne doit pas rester dans le fragment.');
  assert.equal(await page.getByRole('button', {name:'Se connecter'}).count(), 1, 'La confirmation ne connecte pas automatiquement.');
  assert(calls.some(x => x.includes('fimaac_companies')));
  assert.deepEqual(unexpected, [], `Requête externe inattendue : ${unexpected.join(', ')}`);
  console.log('Mode Supabase isolé : connexion, lecture et déconnexion simulées, sans stockage local.');
} finally {
  await browser?.close();
  await new Promise((resolve, reject) => server.httpServer.close(error => error ? reject(error) : resolve()));
}
