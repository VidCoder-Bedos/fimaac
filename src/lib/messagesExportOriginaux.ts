/** Libellés de l'outil de secours local. */
export const messagesExportOriginaux = {
  refus: "Accès au dossier refusé.",
  absent: (n: number) => `${n} document(s) référencé(s), aucun original disponible dans cette session. Aucun fichier téléchargé.`,
  inclus: (n: number, absents: number) => `${n} original(aux) inclus, ${absents} absent(s). Vérifiez l'archive et conservez séparément le JSON. Aucun import automatique n'est disponible.`,
  erreur: "Export impossible : aucune archive créée.",
  avertissement: "Secours local pour ce dossier : seuls les fichiers encore présents dans cette session peuvent être exportés. L'archive peut être incomplète, n'est pas chiffrée et ne remplace pas une sauvegarde sécurisée. Les fichiers portent des numéros : l'inventaire JSON indique leurs noms et empreintes. Limite : 100 Mio et 1 000 documents.",
  preparation: "Préparation…",
  exporter: "Exporter les originaux disponibles",
};
