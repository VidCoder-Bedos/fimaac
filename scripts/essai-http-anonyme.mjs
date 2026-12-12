#!/usr/bin/env node
import { essayerHttpAnonyme } from './lib/essai-http-anonyme.mjs';
try {
  const r=await essayerHttpAnonyme({projet:process.env.FIMAAC_HTTP_PROJET,clePubliable:process.env.FIMAAC_HTTP_CLE_PUBLIABLE,confirmation:process.env.FIMAAC_HTTP_CONFIRMATION,autorisation:process.env.FIMAAC_HTTP_AUTORISATION});
  console.log(`Diagnostic ${r.ok?'limité réussi':'non concluant ou échec'} : étape ${r.etape}, refus observés ${r.refuses}/14.`);
  console.log('Ne prouve ni Auth utilisateur, ni MFA, ni isolation RLS, ni sécurité ou restauration Storage.');
  if(!r.ok)process.exitCode=1;
} catch {console.error('Configuration ou confirmation invalide : aucun essai effectué.');process.exitCode=2;}
