#!/usr/bin/env node
import { essayerStorage } from './lib/essai-storage.mjs';

// Ne jamais fournir de clé dans les arguments ou la sortie de commande.
try {
  const resultat=await essayerStorage({projet:process.env.FIMAAC_ESSAI_PROJET,cleSecrete:process.env.FIMAAC_ESSAI_CLE_SECRETE,confirmation:process.env.FIMAAC_ESSAI_CONFIRMATION,autorisation:process.env.FIMAAC_ESSAI_AUTORISATION});
  console.log(`Essai ${resultat.ok?'réussi':'non validé'} : étape ${resultat.etape}, nettoyage ${resultat.nettoyage}.`);
  if(resultat.bucket) console.error(`Ressources synthétiques à vérifier : bucket ${resultat.bucket}, objet ${resultat.objet}.`);
  console.log('Ce test ne valide ni Auth utilisateur, ni politiques RLS, ni sauvegarde/restauration, ni sécurité en production.');
  if(!resultat.ok)process.exitCode=1;
} catch {
  console.error('Configuration ou confirmation invalide. Aucun essai effectué.');process.exitCode=2;
}
