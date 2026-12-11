// Build Supabase sans configuration : refus explicite, aucun retour au local.
import { preview } from 'vite';
import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const executablePath = process.env.CHROME_PATH || ['/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser'].find(existsSync);
if (!executablePath) throw new Error('Chromium introuvable.');
assert(!(await readFile('dist/index.html','utf8')).includes('fimaac_db_v1'));
const server = await preview({ preview:{host:'127.0.0.1',port:0},logLevel:'error' });
let browser;
try {
  const address=server.httpServer.address(); if (!address || typeof address==='string') throw new Error('Port indisponible');
  const origin=`http://127.0.0.1:${address.port}`;
  browser=await chromium.launch({executablePath,args:['--no-sandbox']});
  const page=await browser.newPage(); const external=[];
  await page.route('**/*', route => { const url=route.request().url(); if(url.startsWith(origin+'/') || url.startsWith('data:')) return route.continue(); external.push(url); return route.abort(); });
  await page.goto(origin);
  await page.getByRole('alert').getByText(/Configuration Supabase absente ou invalide/).waitFor();
  assert.equal(await page.getByRole('button',{name:'Se connecter'}).count(),0);
  assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage)),[]);
  assert.deepEqual(external,[]);
  console.log('Configuration absente : refus explicite et aucun retour au prototype local.');
} finally {
  await browser?.close();
  await new Promise((resolve,reject)=>server.httpServer.close(error=>error?reject(error):resolve()));
}
