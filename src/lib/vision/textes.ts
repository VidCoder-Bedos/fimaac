/** Libellés français du diagnostic, indépendants des règles comptables. */
export const CONSEIL_JOURNAL = {
  titre: "Aide au choix du journal",
  avertissement: "Diagnostic fondé sur la nature que vous indiquez, pas sur une analyse IA du document. Aucune écriture n'est créée.",
  nature: "Nature de l'opération",
  date: "Date comptable à vérifier",
  inconnu: "À déterminer",
  achat: "Facture d'achat — constatation",
  vente: "Facture de vente — constatation",
  banque: "Règlement bancaire",
  caisse: "Règlement en espèces",
  frais: "Frais bancaires",
  paie: "Paie",
  amortissement: "Amortissement",
  regularisation: "Régularisation",
  journaux: "Journaux compatibles à vérifier",
  dateOk: "Date située dans un exercice ouvert et hors période clôturée.",
  limites: "Comptes, TVA, numérotation et droits ne sont pas contrôlés par ce diagnostic. Une validation comptable reste nécessaire.",
} as const;

export const BROUILLON = {
  erreurCreation: "Création impossible.",
  journalUnique: "Journal présélectionné : seul journal d’achat du dossier. Vérifiez son usage ; le règlement relève d’une opération distincte.",
  journalVerifier: "Vérifiez et choisissez le journal adapté. Le statut actif et ses comptes associés ne sont pas disponibles dans ce dossier.",
  titre: "Préparer un brouillon d'achat",
  avertissement: "Saisie assistée manuelle, sans analyse IA ni validation fiscale. Reportez les montants de la pièce et choisissez les comptes après vérification. Pour un règlement, créez une opération distincte.",
  date: "Date comptable", reference: "Référence de facture", libelle: "Libellé comptable", journal: "Journal d'achat", fournisseur: "Fournisseur", charge: "Compte d'achat ou d'immobilisation", tvaCompte: "Compte de TVA (si TVA non nulle)", tiersCompte: "Compte fournisseur", ht: "Montant HT (FCFA)", tva: "Montant TVA (FCFA, zéro explicite si aucune TVA)", ttc: "Montant TTC (FCFA)", choisir: "Choisir", confirmation: "J'ai vérifié la pièce, les montants, les comptes et le traitement fiscal.", action: "Créer le brouillon", attente: "Création…", succes: "Brouillon créé et lié. Il reste à examiner et valider dans la comptabilité.", erreurMontants: "Indiquez chaque montant en FCFA entier, sans séparateur ni arrondi.",
} as const;

export const DOUBLONS = {
  titre: "Contrôle des fichiers identiques",
  explication: "Compare les fichiers originaux disponibles dans cette session, pour ce dossier uniquement. Aucun fichier n'est envoyé hors du navigateur. Les fichiers de plus de 20 Mio ne sont pas comparés.",
  action: "Comparer les fichiers", attente: "Comparaison en cours…", sourceAbsente: "Le fichier original de cette pièce n'est plus disponible dans cette session.", tropGrand: "Le fichier original dépasse la limite de 20 Mio pour ce contrôle.", nonPrisEnCharge: "Le navigateur ne permet pas le calcul sécurisé d'empreintes dans ce contexte.", erreur: "Impossible de lire le fichier original pour le comparer.",
  bilan: (compares: number, absents: number, grands: number, echecs: number) => `${compares} comparé(s) · ${absents} indisponible(s) · ${grands} trop volumineux · ${echecs} erreur(s)`,
  vide: "Aucun fichier identique parmi les fichiers comparés.", trouves: "Fichiers identiques à vérifier :", limite: "Ce contrôle ne détecte pas les factures similaires ou rephotographiées. Les fichiers absents ne peuvent pas être vérifiés.",
} as const;


export const IA_FACTURE = {
  titre: "Analyse expérimentale par IA visuelle",
  aide: "Modèle de vision-langage SmolVLM exécuté sur votre appareil avec WebGPU. Au premier usage, ses fichiers sont téléchargés depuis Hugging Face (plusieurs centaines de Mo) ; la facture n'est pas envoyée au fournisseur.",
  avertissement: "Cette IA peut inventer ou mal lire des informations. Aucun résultat n'est enregistré ni transféré dans une écriture. Vérifiez systématiquement l'original ; aucun contrôle fiscal ou comptable n'est effectué.",
  raccourci: "Analyse IA", enCours: "Analyse en cours…", lancer: "Analyser la facture", absent: "Fichier original indisponible dans cette session.", erreur: "Analyse impossible.", verification: "Proposition non vérifiée : comparez chaque information avec la facture originale.",
} as const;

export const ESPACE_VISION = {
  titre: "FIMAAC AI Vision", sousTitre: "Analyse visuelle expérimentale, indépendante du classement documentaire.",
  dossierAbsent: "Sélectionnez d'abord un dossier accessible.", droitAbsent: "Vous ne disposez pas du droit de consulter les documents de ce dossier.",
  choix: "Document image à analyser", choisir: "Choisir un document", aucun: "Aucune image disponible dans ce dossier.",
  sourceAbsente: "Le fichier original n'est plus disponible dans cette session. Réimportez-le dans les documents pour l'analyser.",
  apercu: "Aperçu du document original", noter: "Les PDF et les fichiers multipages ne sont pas encore pris en charge par ce moteur. Les propositions ne sont jamais comptabilisées automatiquement.",
} as const;
