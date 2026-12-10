# FIMAAC — Ce qui reste à faire

> Registre tenu à jour à chaque lot livré. Il sert de point de reprise : tout ce
> qui est ici est **non fait**, avec sa raison et son blocage éventuel.
> Dernière mise à jour : 28/11/2026, après les PR #5 à #235.

## Déjà réglé (ne plus y revenir)

| Lot | Objet | PR |
|---|---|---|
| P0-1 | Moteur d'états unique, bilan équilibré (27 960 921 = 27 960 921 après P15) | #5 |
| P0-2 | Fiscalité : un seul calcul (IS 201 900, TVA 2 473 332, base 20 190 000) | #6 |
| P0-3 | Paie : barème IRPP progressif + AMU retenue | #7 |
| P0-3b | AMU salariale déductible de l'assiette IRPP (art. 26 CGI) | #10 |
| P0-3c | Taux AMU arbitrés 5 % / 5 % | #12 |
| P0-4 | Import de balance robuste, refus explicite | #8 |
| P0-5 | Garde-fou de quota + signal de démonstration | #9 |
| P1a | Bilan unifié à l'écran + document imprimable (PDF navigateur) | #11 |
| P2a | Contrôles croisés branchés dans le Centre de conformité | #13 |
| P2b | Journal d'audit chaîné (détection d'altération locale) | #14 |
| P1b | Liasse fiscale imprimable (modèle GUDEF) | #16 |
| P3 | Export FEC conforme (18 colonnes, point décimal, contrôles) | #17 |
| P4 | Échéances légales reportées aux jours ouvrés + calendrier affiché | #18 |
| P5 | Ventilation de la TVA par taux (18 / 9 / exonéré) | #19 |
| P6 | Numérotation des pièces sans recyclage + contrôle affiché | #20 |
| P7 | TAFIRE calculé, bouclé et imprimé (liasse, PDF, XLSX) | #21 |
| P8 | Notes annexes calculées, imprimées et exportées | #22 |
| — | Retrait des marqueurs de conflit fusionnés + build bloquant | #23 |
| P9 | Écriture hors exercice : refus explicite, plus de déplacement | #24 |
| P10 | Réintégrations / déductions fiscales persistées et traçables | #25 |
| P11 | Base fiscale avec classe 8, déclarations TVA ventilée et IS générées | #26 |
| P12 | Dialogues accessibles (focus, Échap, rôle) et notifications non bloquantes | #27 |
| P13 | FEC par exercice, périmètre et nom de dépôt affichés | #28 |
| P14 | Tiers manquants : détection, propositions, affectation tracée | #29 |
| P15 | Sens du solde au bilan : 441 débiteur à l'actif, total 27 960 921 | #30 |
| P16 | Notes 04 et 16A éclatées par compte (détail vérifiable) | #31 |
| P17 | Saisie des notes manuelles persistée, datée et auditée | #32 |
| P18 | Jours fériés exceptionnels déclarés : les échéances se décalent | #33 |
| P19 | Palette de commandes ⌘K : navigation, actions, données | #34 |
| P20 | Réintégrations proposées depuis les comptes non déductibles | #35 |
| P21 | Régime déclaré (réel/forfait/exonéré) et taux par catégorie | #36 |
| P22 | Balance 6 colonnes : un seul lecteur, diagnostic complet | #37 |
| P23 | Parcours d'amorçage en 6 étapes, déduit de l'état réel | #38 |
| P24 | Écrans vides : nommer le prérequis manquant | #39 |
| P25 | Moteurs dormants : quatre modules archivés, garde-fou de test | #40 |
| P26 | Exports sans usage : mesure, politique, moteur factorisé requalifié en oracle | #41 |
| P27 | `actions.ts` : doublons supprimés, exports internes refermés, clé du dossier unifiée | #42 |
| P28 | Ouverture d'exercice : implémentation unique, période à la vraie fin de mois, bouton N+1 | #43 |
| P29 | Cinq dernières actions : trois mutations auditées, un renommage honnête, une suppression | #44 |
| P30 | Tri des tableaux au clavier, `aria-sort`, comparaison française et vides en fin | #45 |
| P31 | Contraste : formule WCAG, 32 écrans corrigés, garde-fou de balayage | #46 |
| P32 | Fonds pleins : encre mesurée, puces du calendrier lisibles, libellés SVG et graphiques | #47 |
| P33 | Tri partagé : `SortableTh` extrait, balance et échéances triables, codes comparés comme des codes | #48 |
| P34 | TVA ventilée **à la ligne** : une facture à deux taux est éclatée, restes répartis et signalés | #49 |
| P35 | **Autoliquidation** : 4456/4452 déclarées par code, contrôle, action tracée, neutralité mesurée | #50 |
| P50 | **Contrôles fiscaux** : déclarations relues contre les moteurs (doublon de mois, crédit, déficit, liasse) | #65 |
| P51 | **Vue cabinet** des contrôles fiscaux, une seule fonction par dossier, absence ≠ écart | #66 |
| P52 | **Suivi des écarts** : constat → justifié / corrigé (note obligatoire, auteur, audit, « corrigé » non constaté redevient critique) | #67 |
| P53 | **Une seule composition** de la liquidation (crédit N-1, retraitements, déficits) : page Liasse, contrôles fiscaux et atelier d'états | #68 |
| P54 | **Détail des trois mois** dans une déclaration TVA trimestrielle + ligne de contrôle de somme, affiché dans l'écran Fiscalité | #69 |
| P55 | **Déclaration IS bornée à son exercice** (`entriesForExercise`, année exacte), refus explicite sur exercice vide, IS de l'écran sur l'exercice choisi | #70 |
| P56 | **Exercice ouvert du dossier** (`exerciceOuvert`) dans la vue cabinet et l'écran Fiscalité + ligne cabinet cliquable qui ouvre le dossier sur ses contrôles | #71 |
| P57 | **IS de l'écran Fiscalité avec la chaîne complète** (crédit N-1, déficits, retraitements via `liquidationOptionsDossier`) : écran = déclaration = liasse | #72 |
| P58 | **Exercice décalé** (1er juillet → 30 juin) : écritures et mois de TVA bornés par les dates, libellés « Exercice 2025-2026 », déclaration IS et contrôles alignés | #73 |
| P59 | **Contrôle de ventilation TVA** : base déclarée par taux = ventilation des écritures des périodes déclarées (une répartition fausse à total juste est critique) | #74 |
| P60 | **Aucun écran muet** : états financiers, paie, banque et notes annexes branchés sur le parcours d'amorçage (`missingFor`), avec garde-fou de test | #75 |
| P61 | **Périodicité TVA vs CA** : recommandation chiffrée (CA, seuil, écart), bascule jamais automatique ; seuil 50 000 000 **non vérifié**, paramétrable | #76 |
| P62 | **Dates du FEC** : `validatedAt` au geste, relu dans l'audit à défaut, **vide** sans trace ; `DateLet` seulement si le code de lettrage a une trace unique ; 2 avertissements → 0 | #77 |
| P63 | **Déficits fiscaux expirés** : fenêtre de report appliquée **pendant** le chaînage (5 ans, paramétrable et non vérifié), contrôle `deficit-expire` informatif et chiffré | #78 |
| P64 | **Clôture étanche** : validation, contrepassation et lettrage refusés sur une période close ; clôture impossible sur des brouillons ; refus toujours motivés et affichés | #79 |
| P65 | **Clôture d'exercice** : contrôle des prérequis (périodes closes, zéro brouillon), avertissements (aucune déclaration IS, dossier vide), geste tracé, réouverture qui ne déverrouille pas douze mois | #80 |
| P66 | **Scellement de la liasse** : empreinte canonique des figures, écart nommé poste par poste, re-scellement motivé et tracé ; DB_VERSION 8 | #81 |
| P67 | **Un seul calendrier d'échéances** : accueil et fiche société lisent `calendrierReglementaire` (mêmes instances que le Centre), plus `taxDeadlines` ; compteurs en retard/urgents vérifiés contre `summarizeObligations` | #82 |
| P68 | **Densité des écrans** : `GroupedTabs` à deux niveaux, Liasse 10 → 3 groupes (4/3/3), Comptabilité 8 → 3 groupes (3/3/2), identifiants d'onglets inchangés ; garde-fou qui compte les listes (forme en ligne comprise) | #83 |
| P69 | **Un seul jugement sur un montant** : `parseAmount`/`normalizeHeader` uniques dans `balanceImport`, `balance6` les importe (adaptateur seul) ; suffixe D/C lu, `12,345` = 12 345, garde anti-duplication | #84 |
| P70 | **Le montant partout** : `montant.ts` (une règle), quatre lecteurs y délèguent (`importers`, `format`, `entryImport`, `ocr`) ; « 1,250,000 » ne vaut plus 1 FCFA, « 2 500- » garde son signe ; un seul fichier juge un montant | #85 |
| P71 | **Une date, un seul lecteur** : `date.ts` (série Excel, année à 2 chiffres, ISO non remplie, AAAAMMJJ), `parseImportDate`/`fecDate`/OCR y délèguent ; journal en séries Excel importé, FEC plus jamais daté vide | #86 |
| P72 | **En-têtes de balance** : `balanceEntetes.ts` (vocabulaire français/anglais, SD/SC, colonnes signées, période N/N-1) ; `balanceImport` et `balance6` projettent — plus de position supposée quand un en-tête est reconnu | #87 |
| P73 | **Erreurs au niveau du champ** : `erreursChamps.ts` (toutes les erreurs, ordre de lecture), `Field` porte `aria-invalid`/`role="alert"`, focus au premier champ invalide ; la saisie d'écriture passe de 1 message en bas à 3 messages sous leurs champs | #88 |
| P74 | **Erreur de ligne** : `erreursLignes` nomme la ligne fautive (montant sans compte, compte sans montant, négatif, illisible, débit+crédit), message sous la cellule, focus sur la première ; le compteur du tableau ne parle plus seul | #89 |
| P75 | **Tiers dans la saisie** : le sélecteur ne s'affichait jamais (`=== "401"` contre un plan en 4011) ; options limitées aux tiers compatibles (2 fournisseurs sur 4011, 1 client sur 4111), ligne de tiers sans tiers signalée sans être refusée | #90 |
| P76 | **Cohérence tiers/compte** : `incoherencesTiers` (tiers inconnu, compte non-tiers, nature croisée) appelée par `addEntry` **et** `updateEntry` ; une règle d'écran devient une règle de dossier | #91 |
| P77 | **Onglet dans l'URL** : `ongletUrl.ts` (`lireOnglet` valide, `ecrireOnglet` conserve les autres paramètres et retire le défaut, `urlAvecOnglet`) ; Comptabilité et Liasse lisent/écrivent `?onglet=`, changement d'onglet après import compris ; `Tabs` devient un vrai `tablist` (flèches, Début/Fin, focus suiveur) | #92 |
| P78 | **Balayage des tiers** : `lignesIncoherentes` nomme les lignes **déjà** enregistrées dont le tiers ne s'accorde pas avec le compte (pièce, ligne, compte, motif) ; `corrigerTiersLigne` (tiers conforme obligatoire) et `detacherTiersLigne` réparent ; bloc « Rattachements incohérents » dans l'onglet Tiers | #93 |
| P79 | **Politique de tiers par dossier** : `exigerTiersALaValidation` refuse la validation d'une pièce dont une ligne 40x/41x n'a pas d'auxiliaire (comptes nommés) ; l'activation est refusée si des pièces **déjà** validées deviendraient fautives (62 dans la démonstration) ; réglage tracé | #94 |
| P80 | **Réparation par compte** : `reparerTiersDuCompte` répare toutes les lignes incohérentes d'un compte d'un geste (tiers conforme ou détachement), sans toucher une ligne saine ; écran groupé par compte avec *Tout corriger* / *Tout détacher* | #95 |
| P81 | **Réparation par (compte, tiers fautif)** : `reparerGroupeTiers` remplace un mauvais tiers posé sur un compte sans toucher aux autres auxiliaires du même compte ; écran « Tiers posé à tort » par groupe, réparation de compte conservée quand il n'y a qu'un coupable | #96 |
| P82 | **Onglet partout** : `useOngletUrl` (une seule copie) migre les **huit** écrans à onglets simples et les deux écrans groupés ; la liste affichée est celle qui valide l'URL ; pilule animée par instance (`useId`) | #97 |
| P83 | **Audit des exports honnête** : `dead-exports.mjs` classe (vivant / tests / interne / archive / mort) en 1,3 s au lieu de 12,9 s ; 79 exports morts et 4 modules vides supprimés (−1 826 lignes) ; garde-fou `exportsMorts.test.ts` à **0 mort** | #98 |
| P84 | **Politique de tiers du cabinet** : `politiqueTiersDe` (dossier puis cabinet puis silence), `Organization.exigerTiersALaValidation`, `setExigerTiersCabinet` (activation refusée si un dossier héritier est déjà fautif), surcharge de dossier effaçable ; origine affichée à l'écran | #99 |
| P85 | **Date OCR honnête** : une date repérée mais impossible (`32/13/2026`, mois 13) n'est plus « lue » — statut `unreadable`, confiance 0, texte brut conservé, avertissement « à saisir manuellement », la pièce n'est pas jetée pour autant | #100 |
| P86 | **Mois en lettres** : `date.ts` lit `15 mars 2026`, `1er février 26`, `le 31 déc. 2025` (mois français plein/abrégé, accents et casse libres) ; l'OCR repère ces dates (étiquetées et nues) et la P85 s'applique (`32 mars 2026` signalé) ; import d'écritures et FEC en héritent | #101 |
| P87 | **Exports internes refermés** : `retirer-exports-morts.mjs --internes` retire le mot `export` de ce que personne n'importe (225 sur 69 fichiers, sur l'AST) ; garde-fou de test à **0 interne** ; 1 type réellement mort supprimé | #102 |
| P88 | **Noms accessibles** : `scripts/audit-aria.mjs` (`npm run audit:aria`) lit l'arbre syntaxique et exige **0** contrôle ou bouton muet ; 55 oublis nommés dans 18 fichiers (ligne d'écriture, corbeilles, calendrier, recherches, dossier actif) ; garde-fou de test | #103 |
| P89 | **Exercice N-2** : la période d'une colonne se lit **avant** sa catégorie ; N-2 et au-delà sont nommées et écartées (jamais reclassées en N), les deux lecteurs disent l'écart et **refusent** un fichier sans exercice courant ; une colonne au créneau déjà pris ne glisse plus vers les mouvements | #104 |
| P90 | **Repli des balances** : plus de disposition à six colonnes imposée — solde signé pour 2/3 colonnes (le signe n'est plus jeté), deux colonnes numériques supposées débit/crédit à l'import (les montants entiers ressemblaient à des codes), excédent nommé au-delà de 6, refus explicite quand la forme ne suffit pas ; test d'accord entre les deux lecteurs | #105 |
| P91 | **Exports de test seul** : sur 111, treize n'étaient cités nulle part dans l'application — 8 supprimés (doublons d'un chemin vivant, dont un seuil ramené à sa définition unique), 2 branchés (l'écran Liasse dit quelles notes manuelles restent ; un sélecteur unique pour les décisions de contrôle fiscal), 7 justifiés comme règles nommées ou données de référence ; seuils WCAG ramenés à une seule définition ; garde fermée (le compte ne remonte plus, la liste des 7 est exacte) | #106 |
| P92 | **Mois sans jour** : `date.ts` lit les mois anglais (deux ordres, abréviations non ambiguës, `mar` = mars), un mois sans quantième reste refusé comme date mais se lit comme période — l'import dit « il manque le quantième » au lieu de « date illisible », l'OCR ne déclare plus le champ `missing` ; rien n'est converti en 1er du mois | #107 |
| P93 | **Confiance OCR** : un champ repéré par un motif faible (date en lettres nue à 50 %, « n° » à 65 %, désignation à 60 %) n'est plus présenté comme « lu » — statut `uncertain` « À confirmer », avertissement nommé avec la confiance, compteurs distincts (lu / à confirmer / illisible), badge à l'écran et ligne d'audit ; la démo montre l'état | #108 |
| P94 | **Activation au clavier** : 15 éléments rendus en DOM ne s'activaient qu'à la souris (cartes de dossier, formalités, détail d'écriture) — règle unique `touchesClavier` (Entrée/Espace), journal par bouton `aria-expanded`, fonds décoratifs + Échap, et `audit:aria` refuse désormais une activation souris seule | #109 |
| P95 | **Palette contextuelle** : les 18 commandes de ⌘K étaient les mêmes partout — section « Depuis cet écran » (onglets et gestes en liens profonds vérifiés contre l'écran qui les honore), « Récents » (5 dernières, relançables) et « Saisir une écriture » qui ouvre vraiment l'éditeur | #110 |
| P96 | **Sélection de ligne au journal** : case par ligne, case d'en-tête indéterminée, barre annonçant nombre/débit/statuts, actions en lot par `setEntryStatus` avec refus nommés, Échap efface, seules les lignes affichées sont traitées | #111 |
| P97 | **Palette sur la sélection** : état de sélection partagé (publier/effacer, appartenance à un écran), commandes ⌘K « Valider / Rejeter les N sélectionnées » et « Effacer », même moteur que la barre de la P96 | #112 |
| P98 | **Numérotation du dossier de démonstration** : compteur global → séquence par journal (377 trous signalés → 0), pièces importées gardant leur numéro, garde permanente qui rejoue l'ancienne règle en échec | #113 |
| P99 | **Périodes du dossier de démonstration** : 102 pièces toutes en janvier (Clôture : 102/0/0…, 90 anomalies d'héritage), périodes finissant au 28 → chaque pièce suit le mois de sa date, périodes au dernier jour du mois, garde en échec vérifiée | #114 |
| P100 | **Confiance d'une pièce** : la moyenne (94 %) excusait le champ faible et une pièce « toute à confirmer » était dite « aucune donnée lisible » → verdict du pire champ, plus faible nommé avec son %, illisibles comptés à part | #115 |
| P101 | **Réparation groupée des tiers** : une case par couple (compte, tiers fautif), tiers limité à l'intersection des comptes sélectionnés, réparation/détachement en lot par les gestes unitaires, refus nommés | #116 |
| P102 | **Palette sur les écrans sans onglets** : six écrans répondent par une intention (`?televerser=1`, `?saisir=1`, `?regles=1`, `?nouvelle=1`, `?nouveau=1`, `?taux=1`, `?a_classer=1`) consommée par `useIntention`, et la garde vérifie désormais onglet **ou** intention | #117 |
| P103 | **Le dossier de pièces a une adresse** : `?exercice=&mois=&dossier=` (validés, défaut non écrit, autres paramètres conservés, historique), « À classer » restant une vue locale | #118 |
| P102b | **Archive du prompt P102** : le lot (PR #117) avait été mergé sans son `docs/PROMPT_P102_*.md` — reconstitué depuis le journal, règle « un lot = un prompt archivé » rétablie | #119 |
| P104 | **Les filtres aussi ont une adresse** : `?statut=` au journal, `?categorie=`/`?etat=` aux obligations (validés contre les valeurs réelles, défaut non écrit, valeur inconnue → défaut, autres paramètres conservés, remplace l'historique) | #120 |
| P105 | **Un filtre qui ne filtre rien** : le select de catégorie de la bibliothèque de modèles n'était jamais lu (`return true;`) → `filtrerCatalogue` pur (catégorie résolue par l'identifiant du catalogue), `?categorie=` en URL, écran vide qui dit la vraie raison | #121 |
| P106 | **Ce qui manque n'est pas ce qui est incertain** : poids par importance comptable (décisif/important/accessoire), moyenne pondérée, départage par poids à confiance égale, et verdict `incomplet` quand le montant ou la date n'existe pas — la démo montre l'état | #122 |
| P107 | **Une ligne de tiers porte un tiers, même en démonstration** : 62 lignes de comptes collectifs sans auxiliaire → `attribuerTiersDemo` (tiers nommé par le libellé, bon collectif), libellés nominatifs, dettes réparties à somme constante, 9 tiers utilisés ; une seule ligne reste « à ventiler » à dessein | #123 |
| P108 | **Un groupe d'onglets se souvient, et se parcourt** : la mémoire du dernier onglet de chaque groupe (`ongletCible`/`memoriser`) fait passer le sous-niveau de deux clics à un, et la rangée de groupes reçoit les règles clavier de la P77 (flèches, Début/Fin, focus suiveur) | #124 |
| P109 | **Une pièce incomplète se demande** : le verdict `incomplet` de la P106 produit un projet de demande (période des pièces, échéance à 7 jours, corps nommant chaque manque), montré avant envoi, créé par `createDocumentRequest` — les scans entièrement illisibles en sont exclus | #125 |
| P110 | **La palette sait demander à l'assistant, et ouvrir les paramètres** : l'agent devient une adresse (`?onglet=tax`, six agents égaux à `AGENTS`), `?demander=1` place le curseur, quatre onglets de paramètres nommés — 53 commandes, garde de palette étendue aux listes passées au hook d'URL | #126 |
| P111 | **Un filtre ne félicite pas** : l'écran Obligations disait « Toutes les obligations sont à jour 🎉 » pour un dossier vide ou un filtre actif → `raisonVideObligations` distingue les trois vides, nomme le filtre et son total hors filtre, et réserve la félicitation au vrai cas | #127 |
| P112 | L'adresse fait foi : lien de palette, Retour et lien collé changent l'onglet, le filtre et le dossier d'un écran déjà monté | #128 |
| P113 | **La balance a une adresse** : `?classe=4`, cartes de classe cliquables, totaux sur les lignes affichées, vide nommé | #129 |
| P114 | **Un compte a une adresse** : `?compte=401`, arrivée sur un compte mouvementé, trois vides nommés | #130 |
| P115 | **Un lien s'écrit une fois** : `lienEcran` + `useLienEcran`, bouton « grand livre » par ligne de balance, lien qui se relit | #131 |
| P116 | **Les vides de Demandes se nomment** : liste, origine, geste (bouton qui ouvre la même modale), et « rien à faire ici » pour les demandes du portail | #132 |
| P117 | **Missions** : deux vides qui nomment (dossier absent → geste ailleurs), lignes qui portent leur dossier, tâche créée avec son client | #133 |
| P118 | **Entreprises** : recherche sans résultat ≠ portefeuille vide (geste « Effacer la recherche »), fiches introuvable/hors périmètre avec retour, compteur « N sur M » | #134 |
| P119 | **Documents** : le vide nomme le dossier ouvert (exercice › mois › catégorie), la recherche et son geste, et réserve 🎉 au vrai « rien à classer » | #135 |
| P120 | **Conformité** : un dossier sans écriture n'est plus « conforme », 🎉 réservé au vrai cas, écarts C1…C9 nommés dans l'onglet Anomalies | #136 |
| P121 | **Portail client** : l'écran Factures lit enfin `db.invoices` (brouillons exclus mais nommés), six vides nommés avec geste selon l'auteur | #137 |
| P122 | **Les trois derniers vides** (Cabinets, portefeuille d'un cabinet, Assistant) et **item 14 refermé** : plus aucun écran vide à un mot dans le dépôt | #138 |
| P123 | **Sélection dans la balance** : cases + en-tête à trois états, barre qui dit les comptes hors vue, export CSV (seul lot honnête sur un tableau lisible) | #139 |
| P124 | **Un tableau se parcourt au clavier** : roving tabindex + flèches bornées + `Home`/`End` + Entrée ouvre la fiche, sur la balance | #140 |
| P125 | **Le parcours ne vole pas le clavier de ses boutons** : Entrée sur une case ne l'ouvre plus ; le plan des tiers se parcourt comme la balance | #141 |
| P126 | **Le plan comptable se parcourt** : le clavier suit l'ordre affiché (classes ouvertes, recherche) ; un test de dépôt interdit tout tableau à double-clic sans parcours | #142 |
| P127 | **Une tâche se rattache à une mission, et seulement à la bonne** : `missionId` est enfin écrit, filtré par dossier, et visible des deux côtés | #143 |
| P128 | **Le grand livre se lit dans l'ordre du journal** : date, numéro d'écriture et **solde courant** par ligne ; la dette « pas de tri » devient une règle | #144 |
| P129 | **Le grand livre s'exporte tel qu'il se lit** : CSV avec date, n°, libellé, débit, crédit, solde signé et sens | #145 |
| P130 | **Un dossier sans écriture n'a pas de score** : la formule 60/30/10 rend `null` au lieu de 100, la moyenne n'exclut plus rien en silence | #146 |
| P131 | **Le compte qu'on regardait se retrouve dans la balance** : retour depuis le grand livre, classe posée, `compte` conservé et ligne surlignée | #147 |
| P132 | **La balance âgée vieillit par échéance** : échéance = pièce + conditions du tiers, tranche « Non échu » en tête, libellés partagés tableau/CSV | #148 |
| P133 | **Un encours réglé ne vieillit plus** : compensation FIFO par échéance des lignes non lettrées ; reste à l'échéance d'origine, avance en négatif | #149 |
| P134 | **L'échéancier lit le même encours que la balance âgée** : compensation FIFO partagée, facture soldée absente, reste seul proposé | #150 |
| P135 | **La balance âgée tombe juste, ou elle dit pourquoi** : réconciliation avec le solde des comptes 411/401, cause de l'écart nommée | #151 |
| P136 | **Une nature sans compte se déclare** : catalogue des retraitements, « charges non justifiées » avec référence obligatoire | #152 |
| P137 | **Un module qui ne dort plus est un module qui compte** : garde sur les fichiers de `lib/` et `components/`, oracles justifiés et vérifiés par un test | #153 |
| P138 | **Une trace de lettrage nomme ses lignes** : `DateLet` daté par la ligne et non par le code, délettrage enfin tracé (`UNLETTER`) | #154 |
| P139 | **Une fiche tiers qui porte des écritures ne s'efface pas** : refus nommé (pièces, lignes, chemin de réparation), trace d'audit du geste, sélection et suppression en lot dans le plan des tiers | #155 |
| P140 | **L'écart de la balance âgée a un nom : le tiers** : partition exhaustive du solde collectif (fiches / sans tiers / tiers inconnus), cause constatée par fiche, pont vérifié avec le verdict de la P135 | #156 |
| P141 | **La recherche aussi a une adresse** : `?q=` sur le plan comptable et le plan des tiers, espaces de bord retirés, longueur bornée, vide = paramètre retiré | #157 |
| P142 | **Le plan comptable se coche** : sélection bornée aux comptes affichés, barre (imputables/titres/classes), export CSV — un compte ne se valide pas | #158 |
| P143 | **Les tranches d'âge se règlent** : trois grilles dans `?tranches=`, libellés et CSV qui suivent la grille, total invariant — et l'export CSV qui perdait le nom des tiers est réparé | #159 |
| P144 | **Le grand livre se parcourt, et ses lignes ouvrent leur écriture** : nom accessible, une ligne tabulable, flèches/Entrée, `entryId` porté par chaque mouvement — l'ordre du journal reste une règle, pas un réglage | #160 |
| P145 | **Un grand livre qui commence quelque part dit où il commence** : fenêtre `?du=`/`?au=`, solde d'ouverture annoncé, mouvements hors période comptés, export nommé avec la fenêtre — une fenêtre invalide ne filtre rien | #161 |
| P146 | **Le grand livre se coche, mais son solde ne se découpe pas** : case d'en-tête indéterminable, Échap, barre qui compte lignes **et** écritures, export de sélection à 5 colonnes avec le n° d'écriture — les totaux et l'export du compte ne bougent pas | #162 |
| P147 | **Une sélection publiée dit ce qu'elle est** : la nature voyage avec la sélection, la palette ne propose valider/rejeter qu'aux écritures, nomme les comptes/tiers/lignes et n'offre que de les effacer — un seul câblage (`usePublierSelection`) pour les cinq écrans | #163 |
| P148 | **Un tableau de chiffres se nomme** : 56 tableaux nommés (52 ne l'étaient pas), 230 en-têtes à portée déclarée (229 ne l'avaient pas), `scripts/audit-tables.mjs` + `npm run audit:tables` — et la règle écrite : pas de flèches ni d'Entrée sur une table sans action | #164 |
| P149 | **Un encours se calcule une fois, deux présentations** : `encoursOuverts.ts` porte échéance, compensation et retard ; `agedBalance` et `echeancier` ne font plus que projeter — et un test vérifie que leurs totaux coïncident sur toute la démo | #165 |
| P150 | **Le lettrage partiel se déclare, il ne se devine pas** : `letteredAmount` sur la ligne, case explicite à l'écran, côté le plus petit lettré en entier, l'autre du plus ancien au plus récent, reste annoncé — et l'encours (donc la balance âgée et l'échéancier) ne garde que ce reste | #166 |
| P151 | **Un mouvement dit s'il est lettré, et de combien** : `lettre`/`lettrePartielle` sur le mouvement, colonne « Lettrage » entre crédit et solde, badge vert/ambre et part en clair, export à 8 colonnes avec `A (60000/100000)` | #167 |
| P152 | **Le dossier de démonstration est lettré** : une paire entière (`A`) et une paire partielle (`P`, 300 000 sur 590 000), retrouvées par référence, équilibrées — elles montrent la colonne du grand livre sans déplacer un franc d'encours | #168 |
| P153 | **Le dossier de démonstration a une note annexe saisie** : `NOTE_23` (effectif moyen) complète, datée, attribuée — la liasse la calcule depuis la saisie (`entered`, `enteredAt`) et la phrase de complétion progresse d'une note | #169 |
| P154 | **La règle qui calcule est celle qui est annoncée** : `computeTax` reçoit la règle résolue, la version de l'exercice décide (versions futures écartées et nommées), les déclarations IS/TVA passent la règle annoncée, et un dossier sans impôt n'affiche plus de détail chiffré | #170 |
| P155 | **Un audit qui ne peut pas échouer n'audite rien** : `audit:aria` et `audit:dead` sortaient toujours en 0 et aucun audit n'était dans `verify` — les deux échouent désormais sur ce qu'ils dénoncent, les trois sont branchés **avant** Vitest, et `--dir` permet de prouver la sortie en échec sur un dépôt fabriqué | #171 |
| P156 | **La garde des modules voit tout le dépôt** : 183 fichiers analysés (150 avant), trois formes d'import lues (dont `import()` et l'effet de bord), résolution par **chemin** (3 `types.ts` et 2 `fiscalite.ts` ne se confondent plus), et deux modules orphelins injectés font passer la garde de **5/5 vert** à **1 rouge** | #172 |
| P157 | **Un tableau de chiffres dit où sont ses en-têtes** : **12 tableaux sur 56** n'avaient aucun `<thead>` (bilans, résultat, TAFIRE, balance imprimés, comptes, rapprochement) ; ils en ont un (261 `<th>` à portée, contre 230), et `audit:tables` refuse désormais un tableau sans en-tête | #173 |
| P158 | **Une moyenne de portefeuille dit ce qu'elle pèse** : la moyenne de conformité était arithmétique (60 % annoncés pour un portefeuille dont 2 000 des 2 002 écritures étaient à 20 %) ; elle est pondérée par les écritures évaluées, la carte s'appelle « Score moyen pondéré » et l'écran nomme le poids | #174 |
| P159 | **Une écriture se coche d'un clic** : le grand livre affichait une ligne par mouvement (24 écritures de la démo portent 2 lignes sur `4011`) et demandait deux clics ; un bouton par écriture (`✓ / ± / +`) coche, complète ou décoche l'écriture entière, en annonçant ce qu'il fera | #175 |
| P160 | **Le lettrage de la démonstration est daté comme un vrai** : le seed lettrait sans trace, le FEC du dossier démo annonçait « 4 ligne(s) lettrée(s) ; 0 datée(s) » ; chaque paire porte désormais une trace `LETTER` datée du règlement et nommant ses lignes, `DateLet` est rempli, et la réserve « la date reste vide » ne s'affiche que s'il en manque une | #176 |
| P161 | **Un relevé dit d'où il part et ce qu'il totalise** : l'export du grand livre portait les mouvements sans ouverture ni totaux ; il ouvre désormais sur un « Solde d'ouverture » **déduit** du premier mouvement et ferme sur « Totaux (N mouvements) », débit, crédit, solde final et sens — la sélection cochée reste sans solde | #177 |
| P162 | **Le journal d'audit parle la langue du dossier** : l'écran affichait `LETTER` sur `JournalEntryLine`, recopiait le code en minuscules dans le fil d'activité et nommait son tableau « Country packs disponibles » ; les 70 actions et 25 entités émises par le code ont un libellé français, un code inconnu s'affiche tel quel, et la recherche porte sur ce que l'écran montre | #178 |
| P163 | **La démonstration montre aussi un délettrage** : elle ne montrait que des lettrages qui restaient posés ; une paire équilibrée (loyer/ règlement 250 000 sur `4011`) est lettrée le 20 janvier puis délettrée le 27, avec ses deux traces nommées, et les lignes redeviennent à lettrer | #179 |
| P164 | **La chaîne de vérification tourne sur chaque PR** : `npm run verify` existait et échouait sur ce qu'elle dénonce, mais aucune CI ne la lançait ; un workflow GitHub lance `npm ci` puis `npm run verify` sur chaque pull request et sur `main`, et une garde de test échoue si une étape disparaît de `verify`, si le workflow cesse de l'appeler ou si la majeure de Node diverge | #180 |
| P165 | **La mémoire d'un groupe d'onglets survit au changement d'écran** : elle vivait dans un `useState` et mourait au démontage — revenir par le menu repartait du premier onglet ; elle s'écrit désormais dans le stockage de **session**, par clé déduite des groupes de l'écran, l'onglet venu de l'URL entre aussi dans la mémoire, et rien d'illisible n'est deviné | #181 |
| P166 | **Le second dossier de la démonstration a ses tiers** : `Distribution Golfe SARL` avait 0 tiers — plan des tiers vide, sélecteur de saisie vide ; il porte désormais 6 tiers nommés (3 clients `4111`, 3 fournisseurs `4011`), codes propres au dossier, **aucune écriture ajoutée** (dossier 1 : 102 écritures, 9 tiers) | #182 |
| P167 | **Une tâche se rattache à une mission, même après coup** : `missionId` ne s'écrivait qu'à la création — impossible de rattacher une tâche existante, de la détacher ou de corriger une mauvaise mission ; `setTaskMission` refuse la mission d'un autre dossier ou une tâche de cabinet (refus nommés), détache toujours, trace `AFFECT_TASK_MISSION` et ne trace rien quand rien ne change ; un sélecteur par tâche dans l'écran Missions | #183 |
| P168 | **Une mission s'ouvre sur ses tâches** : la carte affichait « 1 tâche(s) » et rien ne permettait de les voir (`tachesDeMission` n'était lue que pour ce nombre) ; un bouton `aria-expanded` déplie la liste (une seule à la fois), chaque tâche porte son état et son échéance, et le résumé s'accorde en français (« 3 tâches · 2 terminées · 1 à faire ») | #184 |
| P169 | **La progression d'une mission ne contredit pas ses tâches en silence** : `progress` est saisi et n'était confronté à rien — la démonstration affichait 60 %, 10 % et 40 % avec **zéro** tâche terminée ; l'écart est désormais calculé et **nommé** sous la barre (« 60 % déclaré · 0 % fait selon les tâches — l'écart est nommé, pas corrigé »), jamais corrigé, et silence quand les deux se valent | #185 |
| P170 | **La progression d'une mission se change d'un geste, et ce geste est borné** : la P169 nommait l'écart sans offrir de quoi le résoudre ; `setMissionProgress` borne la valeur (0–100, arrondie, refus nommé si non numérique), trace « Progression 60 % → 0 % » et ne trace rien sans changement ; l'écran offre « Aligner sur les tâches (N %) » là où l'écart est écrit | #186 |
| P171 | **Une tâche en retard se voit** : les trois tâches de la démonstration étaient échues et rien ne le disait ; le retard se juge sur la date (aujourd'hui en paramètre, tâche faite ou sans échéance jamais en retard), un compteur le nomme sous « Tâches » (« 3 tâches en retard au 03/12/2026 ») et un badge le porte aux deux endroits où la tâche se lit | #187 |
| P172 | **Une règle fiscale ne vaut qu'à partir de sa date d'effet** : le registre choisissait la règle par exercice (P154) mais sans date d'effet — un taux changé au 1er juillet recalculait juin ; `TaxRuleRef.effectiveFrom` (absente = toute période), la fin de la période déclarée sert de date de référence, la règle en vigueur la plus récente l'emporte, une règle postérieure est écartée **et nommée**, aucune règle en vigueur rend le montant indicatif | #188 |
| P173 | **Une tâche se termine là où la mission la montre, et ce geste laisse une trace** : le dépliage d'une mission (P168) lisait ses tâches sans permettre de les terminer, et `setTaskStatus` n'écrivait **aucune** trace (mesure : `undefined` en retour, 0 trace, tâche inconnue avalée) ; même coche dans le dépliage et la liste, refus nommés (tâche inconnue, statut inconnu), rien de tracé sans changement, `TASK_STATUS` « à faire → terminée » sinon — et la progression **déclarée** ne bouge pas, c'est l'écart qui se déplace | #189 |
| P174 | **Aucun geste ne se fait sans trace** : mesure — **26** fonctions exportées écrivaient dans le dossier sans appeler `audit(` une seule fois, et aucune garde ne le disait ; 13 gestes sont désormais tracés (journal, mission, tâche, immobilisation, stock, échéance, modèle, règles de rapprochement, pièce reclassée/comptabilisée), les 13 autres sont **exemptés avec motif** dans `scripts/audit-trace.mjs`, et `npm run audit:trace` (dans `verify`) refuse un geste muet, une exemption sans motif ou périmée — la dette ne peut que diminuer | #190 |
| P175 | **La dette des gestes muets se solde, et une trace non scellée se voit** : les 11 dettes laissées par la P174 (portail, pièces permanentes, session d'états financiers, paie, conformité) sont tracées, et `updatePlanPrice` — qui écrivait sa trace **à la main**, donc sans `seq` ni `hash` (`verifyAuditChain` : 6 → 7 non scellées) — passe par `audit()` et porte l'ancien tarif en `before` ; exemptions **13 → 4**, toutes des constats | #191 |
| P176 | **Un délettrage dit pourquoi, et un lettrage refait porte sa dernière date** : le geste qui retire un état comptable n'avait aucun motif, et deux gestes nuls passaient pour des succès (viser une ligne jamais lettrée, liste vide : `ok: true`, 0 trace) ; `unletterLines(targets, motif)` exige le motif (3 caractères), refuse un lot sans ligne lettrée, écrit « — motif : … · lignes: … » avec `before` = l'état lettré, l'écran ouvre une fenêtre de motif, la démonstration délettre avec le sien, et un test **prouve** le relettrage (date = la plus récente) | #192 |
| P177 | **Une règle datée se voit et s'édite là où on la lit** : la P172 faisait respecter la date d'effet au calcul, mais l'écran n'en montrait rien et n'en écrivait rien — et le registre de démonstration ne portait aucune date ; `daterRegleFiscale` refuse une date qui n'existe pas (`2026-02-30`, `2026-13-01`), refuse une règle inconnue, trace `TAX_RULE_DATE` avec l'avant et l'après, ne trace rien sans changement ; champ « En vigueur depuis » dans la fiche de la règle, date affichée au moteur réglementaire, registre de démonstration daté au 1er janvier sans déplacer un montant | #193 |
| P178 | **Un seuil fiscal n'est pas une constante du code** : le seuil de trimestrialité TVA (27 bis) et la durée de report des déficits (27 ter) vivaient en dur — une option existait, aucun écran ne la passait ; ils s'attachent maintenant à la règle qui les porte (`seuilTvaTrimestrielle`, `reportDeficitAnnees`), se règlent à l'écran avec refus nommés (mauvais code, valeur nulle ou négative, durée non entière ou hors 1–30), se tracent (`TAX_RULE_PARAM`) avec la valeur par défaut en face, et la recommandation de périodicité dit d'où vient le seuil | #194 |
| P179 | **Une règle qui change prend une version, elle ne se réécrit pas** : `updateTaxRate` réécrivait toutes les reprises du code, `daterRegleFiscale` écrasait la date, deux règles du même code pouvaient prendre effet le même jour, et deux boutons produisaient deux traces pour un seul geste. Désormais un verdict pur (`rien` / `maj` / `date` / `nouvelle`) tranche, la devancière reste intacte, une date déjà prise ou antérieure est refusée, l'écran n'a plus qu'un bouton et liste les versions du code par date. Les deux actions d'avant sont supprimées | #195 |
| P180 | **Une seule fenêtre de report, lue dans la règle** : la P178 n'avait branché que la déclaration d'IS ; `deficit-chaine`, `deficit-expire` et la liasse restaient sur la constante de 5 ans — mesuré, une règle à 1 an rendait la perte d'un déficit **muette**. `fenetreReportDepuisRegles` calcule la fenêtre une fois (règle IS datée la plus récente), les quatre lecteurs la reçoivent, et la phrase du contrôle dit d'où elle vient | #196 |
| P181 | **Un écart de déficit s'explique, et le cabinet lit la règle** : `deficit-chaine` affichait deux montants sans cause ni issue, et la vue cabinet expirait les déficits sur la constante pendant que le dossier les expirait sur la règle. `expliquerEcartDeficit` nomme le sens de l'écart (attendu si la déclaration porte plus que la fenêtre, anomalie si un déficit manque) et donne la résolution ; le contrôle gradue `warning`/`critical` ; le cabinet reçoit `db.taxRules` | #197 |
| P182 | **Le cabinet rejoue la règle du dossier, pas la première trouvée** : `Financials.tsx` prenait `db.taxRules.find(code === "TVA")?.rate`, donc la première version du registre, sans régime ni date — une TVA versionnée à 20 % au 2027-01-01 laissait le cabinet calculer à 18 % et crier sur des déclarations justes. `tauxTvaDuDossier`/`tauxTvaDeEntreprise` passent par `resolveTaxRule` (date, portée, versions), `phraseTaux` nomme la règle et sa vérification, et `tva-somme` affiche le taux utilisé | #198 |
| P183 | **L'historique d'un code de lettrage se lit là où on le délettre** : l'écran montrait le code, ses lignes et son solde, jamais son passé — un code repris ressemblait à un lettrage neuf et le motif de la P176 ne se relisait qu'en texte brut. `historiqueParCode` reconstitue les traces `LETTER`/`UNLETTER` (jour, lignes, motif) du plus récent au plus ancien, `nombreLignesTrace` lit aussi les traces d'avant la P138, et l'écran affiche un panneau « Historique » avec le badge « code repris » | #199 |
| P184 | **Le registre se lit par code, et la version en vigueur se voit** : `AdminRegulatory` listait les règles à plat, si bien que deux reprises d'un même code (P179) se lisaient comme deux règles et que rien ne disait laquelle valait aujourd'hui ; deux versions datées du même jour restaient invisibles. `regrouperParCode` rend des groupes par code avec versions triées, version en vigueur désignée et doublons signalés, et l'écran porte le badge « en vigueur » | #200 |
| P185 | **Un chevauchement nommé se résout là où il est nommé** : la P184 signalait deux versions datées du même jour sans offrir de geste. `verdictRetraitVersion` refuse la dernière version d'un code, un code ou une version inconnus et un motif de moins de 3 caractères ; `retirerVersionRegle` retire et trace `TAX_RULE_DELETE` (date, taux, motif), l'écran d'administration portant le bouton « Retirer » et sa modale de motif | #201 |
| P186 | **Un délettrage peut retirer un montant, pas tout le code** : la P150 lettrait un montant partiel, mais `unletterLines` retirait le code entier — ramener un règlement de 60 000 à 40 000 imposait de tout délettrer puis relettrer. `verdictDelettragePartiel` refuse un montant nul ou supérieur au lettrage, `unletterMontant` retire le montant, exige son motif et trace dans la forme P138/P176, et l'écran liste les lignes de chaque code avec le bouton « Retirer un montant » | #202 |
| P187 | **Aucun geste n'écrit hors du module d'actions, ou il est nommé** : `audit-trace.mjs` ne lisait que `src/lib/actions.ts`, si bien qu'un module neuf important `mutate` serait passé inaperçu — et `auth.ts` (4 gestes) n'était pas vérifié du tout. La garde lit désormais tout `src/`, exige que chaque module mutant soit nommé avec son motif (`store.ts`, `auth.ts`), vérifie que chaque geste trace par `audit(` ou `pushAudit(`, et signale les modules nommés qui n'écrivent plus | #203 |
| P188 | **Le seuil dont parle l'écran est celui que le calcul utilise** : la vue par code ne montrait pas les paramètres P178, et deux lectures divergentes coexistaient — `Tax.tsx` prenait la **première** règle TVA du tableau (donc souvent une version périmée, ou aucune), `fenetreDeficit.ts` sa propre sélection. `parametreEnVigueur` lit désormais une fois (version en vigueur du code porteur, repli nommé), la fenêtre IS et l'écran passent par elle, et le registre affiche provenance et paramètre porté par version | #204 |
| P189 | **Une version retirée se range, elle ne s'évapore pas** : le retrait de la P185 effaçait la ligne (taux, base, date, paramètres, id) en laissant le motif au journal, si bien qu'une règle retirée par erreur ne se remettait qu'à la main. `taxRuleTrash` (DB_VERSION 9) garde la version intacte, `verdictRestauration` refuse entrée inconnue / motif court / version déjà là / chevauchement de date, `restaurerVersionRegle` la remet à l'identique et trace `TAX_RULE_RESTORE` ; la corbeille se lit dans l'écran d'administration | #205 |
| P190 | **Un test n'attend pas au hasard : il attend la file** : la CI de la P189 a échoué puis est repassée sans changement de code — les tests dormaient (`setTimeout` 0 à 180 ms, **67** fois dans 49 fichiers) pour laisser la file de mutations se vider. `attendreMutations()` rend la file observable, les 49 fichiers l'attendent, une garde refuse tout `setTimeout` dans les tests, et le plafond d'exports de test seul devient **98 + les règles nommées**. Durée des tests : 67,84 s → 19,42 s | #206 |
| P191 | **Un code partiel dit ce qui reste ouvert** : le badge affichait « partiel 40000 » — le montant lettré sous un mot qui se lit aussi « reste à lettrer », sans total ni reste ; la fenêtre de retrait s'ouvrait vide sans dire la borne. `resteDuCode` rend lettré / total / reste, `phraseResteDuCode` les dit (« partiel : 60000 FCFA lettrés sur 100000 · 40000 encore ouverts »), et le retrait propose le montant porté par la ligne | #207 |
| P192 | **La CI garde la preuve de son échec** : `verify` est passé rouge puis vert à la relance en P189 et P191 sans changement de code, et **aucun journal n'était lisible** (API en `EOF`) — diagnostic à l'aveugle. La sortie part dans `verify.log` (`tee` + `pipefail`), l'échec dépose un artefact, le job est borné à 15 min, et le délai d'un test passe de 5 s à 20 s (cause probable : runner partagé). Une garde tient les cinq points | #207 |
| P193 | **Une corbeille ne grossit pas sans fin** : la corbeille de la P189 gardait les versions retirées sans sortie. `verdictOubli` exige un motif et **90 jours** de corbeille (en donnant la date d'oublisabilité), `oublierVersionRegle` retire l'entrée et trace `TAX_RULE_FORGET` avec tout ce qui disparaît ; l'écran affiche l'échéance et un bouton **Oublier**. Défaut trouvé au passage : une date de retrait illisible levait `Invalid time value` sur l'écran d'administration | #208 |
| P194 | **Une langue se choisit, et un libellé se dit** : le produit n'était français que par accident (**≈ 1 324** littéraux en dur dans les écrans, **34** libellés de navigation en dur, aucune préférence). Catalogue typé (`FR` référence, `EN` en `Record<Cle, string>` : une clé oubliée ne compile pas), `t(cle, langue)` avec repli français, langue gardée dans le dossier (DB_VERSION 10), navigation par **clés**, sélecteur FR/EN. **Reste : les ≈ 1 300 chaînes des écrans** | #209 |
| P195 | **Le journal se lit dans la langue choisie, la base garde ses codes** : **106** actions et **41** entités n'avaient qu'un libellé français. Deux tables anglaises typées (une action sans traduction ne compile pas), `libelleActionAudit(action, langue)` / `libelleEntiteAudit(entity, langue)`, code inconnu rendu tel quel, écran et recherche bilingues. Garde : refuse le français dans l'anglais (accents, élisions, articles) et vérifie la parité des codes | #210 |
| P196 | **Un écran entier parle deux langues : le portail client** : **57** phrases françaises en dur, **5** vides monolingues, et un `aria-label` écrit dans le texte d'un bouton (aucun nom accessible). 52 clés `portail.*`, cinq écrans, vides en deux langues (défaut français), étiquettes de statut en clés, écran reformaté. Garde : aucun accent hors commentaire, phrases retirées listées, aucune clé morte, aucune clé inventée | #211 |
| P197 | **Un deuxième écran entier, et la langue qui cesse d'être recopiée** : **95** phrases françaises en dur dans `Settings.tsx`, offre commerciale écrite dans la constante `PLANS`, `texteur` recopié d'écran en écran. `texteur()` remonté dans `i18n.ts`, 95 clés (`parametres.*`, `facturation.*`), plans typés en clés. Garde : aucun accent hors commentaire, aucune clé morte, aucun écran ne redéfinit `texteur` | #212 |
| P198 | **Un troisième écran, et les phrases qui venaient d'ailleurs** : `Missions.tsx` (**26** accents, **43** phrases) appelait trois bibliothèques monolingues (`videMissions`, `rattachementTache`, `statutTache`) et affichait deux codes machine (priorité `medium`, type de mission). `langue = "fr"` par défaut partout, 43 clés `missions.*`, priorités et types étiquetés, `TASK_STATUS_LABELS` dés-exporté (la trace d'audit garde son mot). La mesure d'accents devient un **plafond qui ne baisse qu'à la baisse** (2 619) | #213 |
| P199 | **Les libellés de données parlent la langue du dossier** : **25** statuts dans `ui.tsx`, **13** rôles dans `permissions.ts`, **6** états de demande dans `clientCatalog.ts` n'avaient qu'une langue — et un état inconnu rendait un badge **vide**. `libelleStatut`, `libelleRole`, `libelleStatutDemande` (repli sur le code), couleurs séparées des mots, deux listes de codes vérifiées égales, tables françaises dés-exportées. Plafond 2 619 → **2 603** | #214 |
| P200 | **Un refus se dit dans la langue du dossier** : `actions.ts` portait **142** refus (98 littéraux, 30 modèles, 14 relais) et **459** accents — le dernier français du produit, invisible depuis les écrans. **85 codes** traduits dans `refusAction.ts`, places `{compte}` (non fournie = laissée visible), code inconnu rendu tel quel, langue lue au moment du refus. Traces, notifications et rapports d'import restent français **par décision**. Garde : chaque code doit être prononcé, aucun `error:` littéral ne reste | #215 |
| P201 | **Les modules frères parlent aussi la langue du dossier** : **30** refus restaient français dans les modules de calcul (`periods` 11, `corbeilleRegles` 7, `registreParCode` 4, `versionsRegle` 4, `delettragePartiel` 3, `thirdParties` 3), plus 8 phrases d'écran et un mois français dans un écran anglais. `refusAction.ts` **85 → 137 codes**, `MONTHS_EN` + `monthLabel(iso, langue)`, `langueDuDossier` déplacée dans `i18n` et branchée par `store` (le cycle `store → periods → refusAction → store` faisait tomber `NOW`), garde « la table n'importe pas `store` ». Journal et mois restent français **par décision** | #216 |
| P202 | **Les quatre modules d'opérations parlent la langue du dossier** : `Operations.tsx` porte Banque, Immobilisations, Stocks et Paie — **128** accents, **4** `aria-label` et **4** `toast` français. **135** clés `operations.*`, `remplirPlaces` extraite dans `i18n` (place non fournie **visible**, règle partagée avec les refus), `texteur(langue)(cle, params?)`, garde « les deux langues portent les mêmes places ». Plafond 2 603 → **2 476** ; restent français deux valeurs par défaut stockées (`Fournitures`, `Lomé`) | #217 |
| P203 | **Les obligations parlent la langue du dossier** : `Obligations.tsx` (cinq sources, trois onglets) portait **97** accents, une catégorie-libellé qui servait d'URL (`?categorie=Fiscal`) et trois phrases de vide françaises dans `videObligations.ts`. La catégorie devient un **code** stable (la source), `STATUS_META` porte une **clé**, le tri et les mois du calendrier suivent la langue, `raisonVideObligations(…, langue)` traduit les trois vides avec leur conjonction. **84** clés, plafond 2 476 → **2 380** | #218 |
| P204 | **La page publique parle la langue du dossier** : `Landing.tsx` (seule page vue avant connexion) portait **115** accents et trois structures à mots — huit modules, quatre plans, cinq noms de pays. Listes typées `Cle` (un module sans traduction ne compile pas), titre animé découpé selon la traduction, `fcfaShort(n, langue)` (séparateur fr/en), garde de parité **renforcée** (mots français sans accent). **111** clés, plafond 2 380 → **2 265** | #219 |
| P205 | **Les composants partagés parlent la langue du dossier** : huit composants traversant tous les écrans (en-tête triable, graphiques, coquille, panneau d'erreur, stockage, amorçage, consultation de compte) portaient **48** accents et des phrases sans accent que le thermomètre ignorait. **46** clés `commun.*`, `aria-label` et en-tête CSV traduits, heure `fr-FR`/`en-GB`, panneau d'erreur lisant la langue au rendu. Plafond 2 265 → **2 217** | #220 |
| P206 | **Documents bilingues** : états vides, navigation, téléversement, reclassement, diagnostics et demandes de compléments ; 107 clés, codes conservés, plafond 2 217 → **2 098**. Diagnostics OCR connus traduits à l’affichage ; notes inconnues signalées et conservées. | #222 |
| P207 | **Demandes bilingues** : cinq onglets, vides et filtres, 121 clés ; codes conservés, plafond 2 098 → **1 986**. Modèles enregistrés et erreurs d’actions restent des données ou messages distincts. | #223 |
| P208 | **Présentation de la liasse imprimée bilingue** : 90 clés et 69 textes connus des moteurs traduits à l’affichage ; plafond 1 986 → **1 893**. Libellés inconnus préservés ; traduction indicative, sans validation réglementaire. | #224 |
| P209 | **Visionneuse et pièces jointes bilingues** : 26 clés ; catégories et diagnostics OCR connus traduits au rendu, textes inconnus conservés. | #225 |
| P210 | **États financiers imprimés bilingues** : libellés, montants et tableaux accessibles localisés ; contrôles connus traduits au rendu, inconnus conservés. | #226 |
| P211 | **Quatre onglets des états financiers bilingues** : 61 clés, ratios et prérequis connus traduits ; Éditions et Conformité restent à faire. Plafond corrigé à 1 733. | #227 |
| P212 | **Aperçu, auxiliaire et échéancier bilingues** : 37 clés ; balance âgée et FEC à l’écran restent à traduire, exports conservés. Plafond 1 699. | #228 |
| P213 | **Balance âgée bilingue** : tranches, verdicts et motifs localisés ; écran FEC et autres pages restent à traduire. Plafond 1 681. | #229 |
| P214 | **Écran FEC bilingue** : 24 clés et contrôles connus au rendu ; fichier exporté et détails inconnus inchangés. Plafond 1 653. | #230 |
| P215 | **Centre de conformité bilingue** : présentation et contrôles croisés connus localisés ; points fiscaux calculés et textes libres conservés. Plafond 1 607. | #231 |
| P216 | **Vue d’ensemble administration bilingue** : indicateurs, activité et sélecteur de logo ; autres pages admin à traduire. Plafond 1 606. | #232 |
| P217 | **Utilisateurs, annonces et données administration bilingues** : filtres, notifications et export ; autres écrans à traduire. Plafond 1 598. | #233 |
| P218 | **Cabinets administration bilingues** : liste, fiche, états vides et actions ; autres écrans à traduire. Plafond 1 598. | #234 |
| P219 | **Tarifs et revenus administration bilingues** : prix, factures et plans connus ; autres écrans à traduire. Plafond 1 598. | #235 |
| P220 | **Journal d’audit bilingue** : tableau, recherche et vérification de chaîne ; autres écrans à traduire. Plafond 1 566. | En cours |

## 1. Bloqué par une décision d'infrastructure (à arbitrer par le porteur)

Ces points ne peuvent pas avancer sans base de données et hébergement d'API.

1. **Persistance réelle** — aujourd'hui tout vit dans le `localStorage`. Le
   `schema.prisma` (≈ 40 entités) est écrit mais jamais utilisé.
   *Décision attendue :* Neon / Supabase / autre Postgres, et fonctions Vercel.
2. **Authentification serveur et RBAC** — 16 permissions et 13 rôles existent,
   mais ne sont appliqués que côté interface (`<Can>`). Un appel direct à une
   action n'est pas contrôlé.
3. **Pièces justificatives persistées** — stockage objet + métadonnées +
   empreinte ; aujourd'hui les fichiers sont en base64 local.
4. **Journal d'audit inviolable côté serveur** — chaînage de hachages, acteur
   réel, adresse IP réelle (aujourd'hui `127.0.0.1` en dur).

## 2. Faisable sans infrastructure (ordre recommandé)

5. ~~**Liasse GUDEF imprimable**~~ — **fait (PR #16)** ;
   ~~**TAFIRE**~~ — **fait (PR #21)** ;
   ~~**notes annexes**~~ — **fait (PR #22)**. Reste : **saisie des 15 notes
   manuelles** (engagements hors bilan, effectifs, ventilation du CA, cessions)
   et ~~éclatement ligne à ligne~~ — **fait (PR #31)** pour NOTE_04 et NOTE_16A :
   chaque ligne porte ses comptes, la somme des détails valant la ligne.
   ~~Saisie des 15 notes manuelles~~ — **mécanisme livré (PR #32)** : les notes
   sont saisissables, persistées par société × exercice × note, datées et
   auditées ; une ligne non saisie reste vide. Reste : **les saisir sur le dossier
   de démonstration**, ce qui demande les pièces du client (statuts, bail,
   registre du personnel) — données qu'on n'invente pas.
6. ~~**Journal d'audit chaîné localement**~~ — **fait (PR #14)**. Reste la
   version serveur : ancrage hors du poste, acteur et IP réels (point 4).
7. ~~**Export FEC conforme**~~ — **fait (PR #17)** : 18 colonnes, point décimal,
   `CompAuxNum` alimenté, numérotation continue par journal, contrôles statués.
   ~~Reste : filtrer par **exercice**~~ — **fait (PR #28)** : périmètre
   d'exercice bornes incluses, nombre d'écritures écartées affiché, nom de
   dépôt suffixé. ~~Historiser une date de validation et une date de lettrage
   réelles~~ — **fait (PR #77)** : `validatedAt` écrit au geste, relu dans
   l'audit chaîné pour l'historique, **vide** quand aucune trace n'existe (jamais
   `updatedAt`) ; `DateLet` seulement si le code de lettrage a une trace unique.
   ~~Porter les **identifiants de ligne** dans la trace de lettrage~~ — **fait
   (PR #154)** : la trace nomme ses lignes, `DateLet` suit la ligne avant le
   code, et le délettrage laisse enfin une trace `UNLETTER`.
   ~~Le délettrage dit son **motif**, et un lettrage refait porte sa dernière
   date~~ — **fait (PR #192)** : `unletterLines(targets, motif)` refuse sans
   motif (trois caractères), refuse un lot sans aucune ligne lettrée, écrit
   `— motif : … · lignes: …` avec `before` = l'état lettré, et un test prouve
   qu'après délettrage puis relettrage la date retenue est la **dernière**.
   Reste : le délettrage reste **total** (on ne retire pas une part d'un
   lettrage partiel sans délettrer la ligne entière).
   ~~renseigner les tiers~~ — **outil livré (PR #29)** :
   l'écran « Tiers manquants » liste les lignes fautives, propose les tiers du
   bon collectif et affecte par compte ou ligne à ligne, avec audit.
   ~~Affecter le dossier de démonstration~~ — **fait (PR #123)** : la règle est
   appliquée aux données (`attribuerTiersDemo`), 62 lignes sans auxiliaire
   deviennent **1**, laissée « à ventiler » à dessein pour que l'écran garde un
   cas à montrer.
8. ~~**Obligations : règles de report**~~ — **fait (PR #18)** : jours fériés
   togolais (fixes + Pâques/Ascension/Pentecôte), report au jour ouvré suivant,
   trimestre T4 au 15 janvier N+1, fenêtre glissante 12/24 mois, moteur branché
   dans un onglet « Calendrier légal ». ~~Fêtes musulmanes~~ — **fait (PR #33)** :
   les jours fériés exceptionnels et prorogations se **déclarent** (date, libellé,
   référence), décalent réellement les échéances et sont audités ; le seed n'en
   invente aucun. Reste : **régimes réel / forfait** (assujettissement) et
   ~~Régimes réel/forfait et taux différenciés~~ — **fait (PR #36)** : la règle
   porte désormais sa portée (`regimes`, `categories`) ; un régime exonéré ne
   calcule plus rien et ses déclarations sont refusées, un régime sans règle
   propre n'emprunte plus celle d'un autre, et la catégorie d'entreprise se
   déclare (auditée). Reste : **saisir les règles réelles** par régime dans le Regulatory Engine
   (c'est une source OTR, pas une donnée à inventer). ~~Choisir la version~~ —
   **fait (PR #170)** : le calcul reçoit la règle annoncée (portée + version de
   l'exercice), les versions postérieures sont écartées et nommées, un registre en
   avance le dit. ~~L'effet **par date**~~ — **fait (PR #188)** : une règle porte
   sa `effectiveFrom` (absente = toute période), la **fin de la période déclarée**
   décide (juin au 30 juin, un exercice au 31 décembre), la règle en vigueur la
   plus récente l'emporte, une règle postérieure est écartée **et nommée** et
   l'absence de règle en vigueur rend le montant **indicatif**.
   ~~Éditer la date d'effet depuis l'écran, et dater le registre de
   démonstration~~ — **fait (PR #193)** : `daterRegleFiscale` refuse une date qui
   n'existe pas (`2026-02-30`, `2026-13-01`, `01/07/2026`), refuse une règle
   inconnue, trace `TAX_RULE_DATE` avec l'avant et l'après (« aucune (toute
   période) » quand on la retire) et ne trace rien sans changement ; le champ
   « En vigueur depuis » est dans la fiche de la règle, la date se lit aussi au
   moteur réglementaire, et les trois règles de démonstration sont datées au
   1er janvier — sans déplacer un montant.
9. ~~**TVA à taux multiples**~~ — **fait (PR #19)** : ventilation par taux avec
   résolution code taxe → taux effectif → exonération constatée, contrôles et
   affichage dans la grille. ~~Ventilation à la ligne~~ — **fait (PR #49)** : une
   facture à deux taux alimente **une tranche par taux** (100 000 @18 % +
   50 000 @9 % ne sont plus déclarés 150 000 à 18 %, ce qui créait un écart de
   −4 500) ; les restes sans code se répartissent au prorata de la TVA théorique
   et le contrôle dit lesquels ont été **déduits** ; la somme des tranches vaut
   le total au centime. ~~Autoliquidation~~ — **fait (PR #50)** : une ligne
   d'achat qui porte le code `AUTOLIQ` déclare l'autoliquidation ; la dette
   (4456 « TVA transférée ») et la déduction (4452 « TVA récupérable sur
   achats ») sont posées **ensemble**, du même montant, par une action tracée
   qui refuse d'ajouter un second 4456 ; le contrôle mesure ce qui manque et la
   neutralité, et le net de TVA ne bouge pas. ~~Détection automatique~~ —
   **fait (PR #53)** : la fiche tiers porte son **pays** (ISO), un catalogue de
   zones (UEMOA / CEMAC / autre) en déduit le régime de TVA, et un contrôle
   nomme les achats de fournisseurs étrangers restés **sans** autoliquidation
   déclarée. C'est une question posée, jamais une écriture automatique.
10. ~~**Cas 441 débiteur**~~ — **fait (PR #30)** : le sens du solde décide du
    côté du bilan (nouveau poste « Créances sociales et fiscales »), dans le
    moteur de liasse **et** dans le moteur factorisé. Le total du bilan passe de
    27 440 921 à **27 960 921** des deux côtés : 520 000 FCFA d'actif qui
    n'existaient nulle part sont désormais visibles.
11. ~~**IS : réintégrations / déductions**~~ — **fait (PR #25)** : collection
    persistée (DB_VERSION 4), saisie tracée, calcul unique de l'IS. Reste :
    ~~**reprendre ces montants dans la déclaration IS générée**~~ — **fait
    (PR #26)** : `generateIsDeclaration` produit l'IS de l'exercice (résultat
    fiscal, IS au taux, minimum de perception, impôt dû, échéance 31/03 reportée).
    ~~Réintégrations types~~ — **fait (PR #35)** : les comptes 647, 6582/6583/835
    et 6581 sont proposés avec leur montant et leur raison ; la reprise est
    tracée (`suggestionId`) et n'est jamais automatique. ~~Crédit d'impôt
    reporté / acomptes~~ — **fait (PR #51)** : les acomptes du compte 441
    entrent dans la liquidation, la déclaration porte le **reste à payer**
    (201 900 d'impôt couverts par 520 000 versés → 0 à payer, **318 100** de
    crédit reportable), et ce crédit s'impute automatiquement sur la
    déclaration de l'exercice suivant. ~~Deux liquidations concurrentes~~ —
    **fait (PR #58)** : la liasse ne recalcule plus l'IS, elle **délègue** à
    `computeIsFiscal` (acomptes et crédit antérieur compris) : un seul impôt dû
    pour un même exercice, où qu'on le lise. ~~Feuille « Liquidation »~~ —
    **fait (PR #59)** : le classeur porte la liquidation ligne à ligne (CA,
    résultat fiscal, minimum, IS, acomptes du 441, crédit N-1, reste, crédit
    reportable) avec deux contrôles à zéro, et l'écran montre les mêmes chiffres.
    ~~Retraitements dans l'export~~ — **fait (PR #60)** : l'écran Liasse lit
    `taxAdjustments` par `adjustmentsForExercise` (la même fonction que la
    déclaration IS) et transmet les réintégrations/déductions à la feuille
    « Liquidation ». ~~Déficits reportables~~ — **fait (PR #61)** : le résultat
    fiscal est stocké **signé**, `deficitsReportablesAt` refait le chaînage des
    reports, le déficit s'impute après les retraitements et la liasse porte les
    lignes `D52`/`D53`. ~~Charges non justifiées sans compte dédié~~ — **fait (PR #152)** :
    elles se déclarent depuis un catalogue de natures, référence obligatoire.
    ~~La limite d'ancienneté du report~~ — **fait (PR #78)** : fenêtre de
    report appliquée pendant le chaînage (5 ans par défaut, **valeur de travail
    non vérifiée**, paramétrable, `null` = historique), avec un contrôle
    `deficit-expire` informatif —, et les acomptes antérieurs hors solde 441
    n'entrent pas dans la feuille.

## 3. Qualité produit (audit §D)

12. **Accessibilité AA — en cours (PR #27)** : modales avec `role="dialog"`,
    `aria-modal`, nom accessible, Échap, **piège de focus** et restitution du
    focus ; champs reliés à leur indication (`aria-describedby`), astérisque
    décoratif ; notifications dans une région `aria-live`. Reste : **navigation
    clavier des tableaux** (tri, sélection de ligne), **contraste** à auditer,
    ~~et `htmlFor` explicite pour les contrôles hors `Field`~~ — **fait
    (PR #103)** : les contrôles hors enveloppe reçoivent un `aria-label` explicite
    (55 oublis nommés), et `npm run audit:aria` exige **0** contrôle muet, lu sur
    l'arbre syntaxique (un balayage de texte ratait 18 boutons-icônes sur 19).
    ~~Activation au clavier~~ — **fait (PR #109)** : mesuré sur l'arbre
    syntaxique, **15** éléments rendus en DOM ne s'activaient qu'à la souris —
    dont les cartes de dossier, les formalités du portail et le détail d'une
    écriture, c'est-à-dire les trois gestes les plus courants. Règle unique
    (`clavier.ts` : Entrée et Espace, `role="button"`, `tabIndex`), cartes
    activables, journal ouvert par un **bouton** `aria-expanded`, fonds
    superposés décoratifs (`aria-hidden`) avec **Échap** ajouté aux menus de la
    barre supérieure ; `audit:aria` exige **0** anomalie de clavier.
    ~~**Sélection de ligne**~~ — **fait (PR #111)** : le journal n'en avait
    aucune (20 pièces = 20 clics sur 20 boutons). Case nommée par ligne, case
    d'en-tête **indéterminée** quand la sélection est partielle, barre de
    sélection qui annonce nombre, débit et statuts (`aria-live`), actions en lot
    passant par `setEntryStatus` — donc les mêmes refus (période close,
    politique tiers) — comptés et **nommés** ; Échap efface ; seules les
    écritures **affichées** sont traitées. ~~⌘K sur la sélection~~ — **fait
    (PR #112)** : l'écran publie sa sélection (`selectionPartagee.ts`, via
    `useSyncExternalStore`), la palette n'agit que **sur l'écran qui l'a
    publiée** et propose « Valider / Rejeter les N écritures sélectionnées » et
    « Effacer la sélection », par le même moteur que la barre. ~~Balance~~ —
    **fait (PR #123)**. ~~Tiers~~ — **fait (PR #155)** : cases nommées, en-tête
    indéterminé, barre qui compte clients/fournisseurs et additionne le solde des
    fiches **affichées**, export CSV et suppression en lot refusée fiche par fiche
    (une fiche qui porte des écritures ne s'efface plus). ~~Plan comptable~~ —
    **fait (PR #158)** : ce qui est replié n'est pas sélectionnable, la barre
    compte imputables/titres/classes, le seul lot est un export CSV. ~~Grand
    livre~~ — **fait (PR #162)** : case d'en-tête indéterminable, Échap, barre qui
    compte lignes **et** écritures distinctes (une contre-passation en met deux
    sur le même compte), export à 5 colonnes **sans solde** — cocher ne filtre ni
    les totaux, ni le solde final, ni l'export du compte. ~~Publication de la
    sélection pour ⌘K~~ — **fait (PR #163)** : chaque écran publie sa sélection
    **avec sa nature** (`ecritures`, `comptes`, `tiers`, `lignes`) ; la palette ne
    propose valider/rejeter que sur des écritures, nomme les autres et n'offre
    que de les effacer.
    ~~Navigation clavier des tableaux~~ — **fait (PR #45)** pour le journal :
    logique de tri pure (`tableSort.ts`), en-têtes **boutons** avec `aria-sort`,
    bascule croissant → décroissant → ordre d'origine, montants comparés comme
    des nombres, textes à la française, vides toujours en fin et tri stable.
    ~~Contraste~~ — **fait (PR #46)** : formule WCAG mesurée (`contrast.ts`),
    `slate-400` (2,56:1, **327** occurrences) et cinq autres teintes corrigées,
    deux tests qui balaient les écrans pour empêcher le retour. Reste : le
    **texte blanc sur fond coloré** (`bg-emerald-500`, `bg-rose-500` : 3,77:1 et
    3,67:1) — **fait (PR #47)** : encre blanche sur `amber-700` (**5,02:1**),
    `sky-700` (5,93:1), `slate-600` (7,58:1) et `rose-700` (6,29:1) pour les puces
    du calendrier et les compteurs ; encre **choisie par la mesure**
    (`bestTextOn`) pour les couleurs venues des données ; libellés SVG et couleurs
    de seuil corrigés ; garde-fou de quatre balayages. ~~Teintes
    claires des barres de composition~~ — **fait (PR #52)** : palette
    séquentielle dédiée (`palette.ts`), deux rampes ordonnées par luminance et
    toutes **≥ 3:1** (testées), les neuf dérogations de la PR #47 supprimées (six
    au tableau de bord), `analytics.ts` purgé de sa couleur morte et les
    quatre copies du trio de seuils remplacées par `seuilInk`.
    ~~Extension du tri~~ — **fait (PR #48)** : `SortableTh` extrait en composant
    partagé, **balance** (6 colonnes) et **matrice des obligations** triables,
    avec un **comparateur par colonne** (`compareCodes`) parce qu'un code de
    compte ne se compare pas comme un montant : la comparaison générique range
    « 601 » avant « 4011 ». Documents (grille de cartes) et calendrier légal
    (chronologique par construction) restent sans tri — décision écrite.
13. ~~**Densité des écrans**~~ — **fait (PR #83)** : `GroupedTabs` (groupes + onglets du
    groupe actif), jamais plus de **5** onglets affichés, identifiants d'onglet
    inchangés ; Liasse 10 → 3 groupes, Comptabilité 8 → 3 groupes ; garde-fou qui
    compte réellement les listes (`tabs={[…]}` **et** `tabs: […]`). ~~Onglet actif
    absent de l'URL~~ — **fait (PR #92)** : `?onglet=` lu/écrit par les deux
    écrans, défaut non écrit, autres paramètres conservés. ~~ARIA partiel~~ —
    **fait (PR #92)** : `role="tablist"`/`tab`/`tabpanel`, flèches, Début/Fin,
    focus suiveur. ~~`Tabs` non groupé hors URL~~ — **fait (PR #97)** :
    `useOngletUrl` migre les huit autres écrans, la liste affichée est celle
    qui valide ; ~~`layoutId` global~~ — **fait (PR #97)** : une pilule par
    instance (`useId`). ~~Les filtres hors URL~~ — **fait (PR #118)** pour le
    dossier de pièces : `?exercice=2026&mois=3&dossier=achat` ouvre le dossier
    au chargement, les valeurs inconnues sont ignorées, la racine reste propre,
    les autres paramètres survivent et ouvrir un dossier pousse une entrée
    d'historique (« À classer » reste une vue locale). ~~Les filtres hors URL~~ —
    **fait (PR #120)** pour le journal (`?statut=`) et les obligations
    (`?categorie=`, `?etat=`) : validés contre les valeurs réelles, défaut non
    écrit (revenir à « Toutes » retire le paramètre), valeur inconnue retombant
    sur le défaut, autres paramètres conservés, changement de filtre remplaçant
    l'entrée d'historique. ~~Filtre de la bibliothèque de modèles~~ — **fait
    (PR #121)** : le select de catégorie ne filtrait rien ; il filtre maintenant
    par `filtrerCatalogue` (catégorie résolue par l'identifiant du catalogue) et
    vit dans `?categorie=`, l'écran vide nommant la vraie raison. ~~Le
    sous-niveau coûte toujours un clic~~ — **fait (PR #124)** : `GroupedTabs`
    retient le dernier onglet de chaque groupe (`ongletCible`/`memoriser`) et se
    parcourt au clavier comme la rangée du dessous. ~~La recherche `q` reste une
    frappe~~ — **fait (PR #157)** : `?q=` porte les deux recherches de
    Comptabilité (plan comptable, plan des tiers), borné à 80 caractères, écrit
    en `replace` (une entrée d'historique par frappe ? non).
14. ~~**Parcours d'amorçage**~~ — **fait (PR #38)** : six étapes **déduites de
    l'état réel** (organisation, NIF, exercice ouvert, écritures, équilibre de la
    balance, liasse), chacune avec sa raison et son lien ; la carte disparaît
    d'elle-même à 6/6 et n'est jamais effaçable. ~~Écrans vides~~ — **fait
    (PR #39)** : chaque écran déclare ses prérequis (les mêmes six étapes), nomme
    la première qui manque avec son chiffre et son lien, et n'affiche **aucun**
    conseil quand tout est rempli. ~~Écrans vides à un mot~~ — **refermé
    (P111, P116–P122)** : Obligations, Demandes, Missions, Entreprises, Documents,
    Conformité, Portail (dont l'écran Factures qui ne lisait pas ses données),
    Cabinets, Assistant — chacun nomme la cause, le compte, le geste (ou dit qu'il
    n'est pas ici), et réserve la félicitation au cas où elle est vraie. Ce qui
    reste d'une autre nature : le branchement au parcours d'amorçage (P24) pour les
    écrans vides de première utilisation.
15. ~~**Recherche globale / palette ⌘K**~~ — **fait (PR #34)** : ⌘K / Ctrl+K
    annoncé par un bouton, navigation et actions avant les données, parcours aux
    flèches avec Entrée, rôles ARIA. ~~Commandes contextuelles et historique~~ —
    **fait (PR #110)** : les 18 commandes étaient les mêmes partout ; la palette
    ouvre désormais une section **« Depuis cet écran »** (onglets et gestes de
    l'écran courant, en liens profonds `?onglet=` déjà honorés) et **« Récents »**
    (5 dernières commandes, relançables, stockage local tolérant). Chaque lien
    profond est vérifié contre l'écran qui le déclare : un onglet inventé fait
    échouer la suite. « Saisir une écriture » agit vraiment (`?nouvelle=1` ouvre
    l'éditeur puis se consomme). ~~Agir sur une sélection~~ — **fait (PR #97)** :
    la palette commande la sélection publiée par l'écran. ~~Écrans sans
    onglets~~ — **fait (PR #117)** : six écrans de plus répondent à la palette
    par une **intention** (`?televerser=1`, `?saisir=1`, `?regles=1`,
    `?nouvelle=1`, `?nouveau=1`, `?taux=1`, `?a_classer=1`), consommée une fois
    par `useIntention` — téléverser une pièce, pièces à classer, saisir une
    transaction, règles de rapprochement, immobilisation, article, taux de paie,
    nouvelle entreprise. ~~L'assistant IA et les paramètres n'ont pas de geste~~ —
    **fait (PR #126)** : six agents adressables (`?onglet=tax`…), `?demander=1`
    pour écrire une question, quatre onglets de paramètres nommés (dont
    « Sauvegarde des données ») — 53 commandes au total.
16. ~~**`alert()` natifs restants**~~ — **fait (PR #27)** : 41 `alert()` et le
    dernier `confirm()` remplacés par des notifications non bloquantes et un
    dialogue de confirmation explicite. ~~Erreurs au niveau du champ~~ —
    **fait (PR #88)** sur la saisie d'écriture : `erreursChamps.ts` rend toutes
    les erreurs dans l'ordre de lecture, `Field` les porte sous le champ avec
    `aria-invalid` et `role="alert"`, le premier champ invalide reçoit le focus.
    ~~Erreur au niveau de la ligne~~ — **fait (PR #89)** : `erreursLignes`
    nomme la ligne et le champ (compte, montant, sens, lisibilité), message
    sous la cellule, focus sur la première ligne fautive. ~~Tiers manquant sur
    une ligne 40x/41x~~ — **fait (PR #90)** : le sélecteur de tiers s'affichait
    déjà jamais (`=== "401"` contre un plan en 4011) ; il est rendu, limité aux
    tiers compatibles, et la ligne sans tiers est signalée sans être refusée.
    ~~Cohérence tiers/compte~~ — **fait (PR #91)** : `incoherencesTiers` refuse
    (avec motif) un tiers inconnu, un tiers sur un compte non-tiers, ou un tiers
    d'une autre nature, dans `addEntry` **et** `updateEntry` ; l'affectation en
    masse reste permissive. ~~Balayage des écritures déjà incohérentes~~ —
    **fait (PR #93)** : `lignesIncoherentes` les nomme (pièce, ligne, compte,
    motif), `corrigerTiersLigne` / `detacherTiersLigne` les réparent, bloc
    dédié dans l'onglet Tiers. Reste : `Auth` et `WorkbookExtractor` (message
    global assumé), ~~les 62 lignes anciennes~~ — **traitées en PR #123** (une
    seule reste « à ventiler »), et une correction **en masse** du balayage (une
    ligne à la fois).
    ~~Bloquer les lignes de tiers sans auxiliaire à la validation~~ — **fait
    (PR #94)** : `exigerTiersALaValidation` (par dossier, tracé) refuse la
    validation en nommant les comptes, et refuse de s'activer si les pièces
    déjà validées deviendraient fautives. ~~Politique au niveau cabinet~~ —
    **fait (PR #99)** : le cabinet règle une fois, les dossiers héritent, un
    réglage explicite de dossier prime, et l'écran dit d'où vient la règle.
    ~~Correction en masse du balayage~~ —
    **fait (PR #95)** : `reparerTiersDuCompte` répare un compte entier, écran
    groupé. Reste : réparation à la carte et comptes à **plusieurs**
    auxiliaires (tiers commun impossible) — le détail ligne à ligne reste le
    chemin sûr. ~~Réparation par groupe de tiers fautif~~ — **fait (PR #96)** :
    `reparerGroupeTiers` répare le couple (compte, tiers fautif), donc un
    compte à plusieurs auxiliaires se répare sans mentir.
    ~~Sélection à la carte entre plusieurs comptes~~ — **fait (PR #116)** : une
    case par couple (compte, tiers fautif), barre de sélection annonçant groupes
    et lignes, tiers de remplacement limité à l'**intersection** des comptes
    sélectionnés (aucun fournisseur sur un compte client), réparation ou
    détachement en lot par les mêmes gestes unitaires, refus nommés un par un.
    ~~Le sélecteur de tiers de la démonstration (62 lignes)~~ — **fait
    (PR #123)** : les tiers sont nommés par les libellés et rattachés par
    `attribuerTiersDemo` ; reste une ligne « à ventiler », que l'écran traite.
17. **Mono-devise / mono-pays** — la promesse « espace OHADA » n'est pas tenue
    au-delà du Togo (country packs à prévoir). Première brique posée par la
    **PR #53** : le **pays du tiers** et le régime de TVA qui en découle.
   ~~Déclaration sur la bonne période~~ — **fait (PR #62)** : `entriesForMonth`
   borne la déclaration à son mois (les douze mois totalisent 2 473 332 au lieu
   d'être re-déclarés chaque mois) et l'écran Fiscalité choisit le mois affiché.
   ~~Périodicité trimestrielle~~ — **fait (PR #63)** : `Company.tvaPeriodicity`
   (auditée), `resolveTvaPeriode`, `entriesForQuarter` ; les quatre trimestres
   totalisent 2 473 332 comme les douze mois. ~~Obligations et périodicité~~ —
   **fait (PR #64)** : `adaptObligationTva` sert 4 échéances TVA à un dossier
   trimestriel, avec les mêmes libellé et échéance que la déclaration, sans
   toucher au catalogue. Reste : aucune bascule automatique n'existe selon le
   chiffre d'affaires (seuil légal à confirmer) — et ~~les échéances déjà
   générées ne sont pas recalculées rétroactivement~~ : **résolu autrement (PR
   #82)** ; le calendrier n'est pas persisté, il est recalculé à chaque
   affichage, donc il ne peut pas être périmé. `taxDeadlines` ne sert plus de
   calendrier (suivi manuel seulement).
    ~~Pays du dossier~~ — **fait (PR #55)** : la société déclare son pays, le
    « national » n'est plus codé en dur sur le Togo, et un **espace fiscal**
    (UEMOA / CEMAC / UE / pays isolé) décide de l'autoliquidation ou de
    l'importation. Reste : les **country packs** (taux, plan comptable, devise).

## 4. Qualité technique (audit §F)

> Les trois audits (`audit:dead`, `audit:aria`, `audit:tables`) sont **branchés**
> dans `npm run verify` et **échouent** sur ce qu'ils dénoncent depuis la P155.


18. ~~**Numérotation des pièces**~~ — **fait (PR #20)** : séquence reprise après
    le maximum du journal, unicité vérifiée, extournes exclues, contrôle
    « doublons / trous / illisibles » affiché dans l'onglet Écritures.
    ~~Trous du seed~~ — **fait (PR #113)** : le seed numérotait **toutes** les
    pièces avec un compteur unique (65 trous ACH, 64 BAQ, 71 PAI, 68 VTE, 56 ODV,
    53 IMM — 377 au total), que le contrôle signalait à juste titre : un dossier
    de démonstration apprenait que les trous sont normaux. La séquence est
    désormais **par journal** (la règle de `nextEntryNumber`), les pièces
    importées gardent leur numéro d'origine, et la suite refuse tout trou dans la
    démonstration (0 trou, 0 doublon, 0 illisible). ~~Périodes du seed~~ — **fait
    (PR #114)** : les 102 pièces étaient toutes rattachées à janvier alors que
    leurs dates couvrent les douze mois (l'onglet Clôture affichait 102 en
    janvier, 0 ailleurs ; le contrôle d'héritage signalait 90 pièces) et les
    périodes s'arrêtaient au 28. Chaque pièce suit désormais le mois de sa date,
    les périodes vont au dernier jour du mois, et la suite refuse tout écart
    (0 anomalie de placement, ≥ 10 mois représentés).
19. ~~**Écriture hors exercice**~~ — **fait (PR #24)** : l'exercice et la période
    qui contiennent la date sont résolus, sinon refus explicite nommant la date
    et les bornes ; période mensuelle absente créée et auditée. ~~Saisie en
    lot~~ — **fait (PR #56)** : il n'existait en réalité **aucun** import
    d'écritures ; `importEntries` lit un fichier délimité (regroupement par
    pièce, équilibre vérifié, comptes confrontés au plan, journal résolu et
    annoncé), fait passer **chaque pièce** par `resolveAccountingDate`, et
    dépose des **brouillons** numérotés à la suite. ~~Lire un `.xlsx` /
    prévisualiser~~ — **fait (PR #57)** : l'import lit la première feuille d'un
    classeur (une seule extraction, `xlsxGrid`), et l'écran **prévisualise** les
    pièces — date, journal, lignes, débit, crédit, écart — avant d'écrire quoi
    que ce soit.
20. ~~**Moteurs dormants**~~ — **fait (PR #40)** : inventaire refait sur
    l'import réel. `obligations.generateObligationInstances`, `notes` et
    `liasseEngine` sont **branchés** (Obligations, liasse, ateliers) ; quatre
    modules ne l'étaient par personne — `declarationEngine` (440 l.),
    `financialStatements` (369 l.), `liasseFiller` (267 l.), `formulaRegistry`
    (244 l.) — et sont désormais **archivés** dans `src/lib/archive/` avec leur
    en-tête, la notice des remplaçants, et un test qui échoue si l'un d'eux
    revient dans le chemin d'exécution. Reste : `modules morts` (point 21).
21. ~~**Modules morts**~~ — **refermé (PR #41, refondu PR #98, refermé #102, garde
    de fichiers #137)** : `audit:dead` compte les **exports** ; la P137 ajoute la
    mesure des **fichiers** (`src/lib` 128 modules / 1 orphelin justifié, `src/
    components` 17 / 0), avec une liste d'oracles que chaque test doit réellement
    importer. ~~Périmètre partiel~~ — **refermé (PR #172)** : la garde couvrait
    150 fichiers sur 183 et ne lisait que les imports relatifs `from` ; elle couvre
    désormais `src` entier, lit aussi `import()` et l'effet de bord, et compare des
    **chemins** (un `types.ts` mort n'est plus couvert par un `types.ts` vivant).
    Détail historique :
    mesure rejouable (`npm run audit:dead`) → ~~386 exports sur 932 sans usage
    applicatif~~ — l'audit mélangeait trois cas ; il classe désormais et rend
    **0 export mort**, ~~223 exports dont seul le mot `export` est inutile~~
    (**fait, PR #102** : 225 mots `export` retirés sur 69 fichiers, garde-fou à
    0 interne), ~~111 utilisés par les tests seuls~~ (**tranché, PR #106** : 13
    sans aucun usage applicatif → 8 supprimés, 2 branchés, 7 justifiés ; reste
    **105** coutures de test, plafonnées par test) et **39** dans les
    modules archivés, en **1,3 s** (12,9 s avant). Politique écrite dans
    `docs/AUDIT_EXPORTS_MORTS.md` (archivé / oracle / conservé-documenté / à
    trancher). Le moteur factorisé (970 l.), présenté comme co-source de vérité,
    n'était importé que par les tests : il devient **oracle de
    contre-vérification**, protégé par test. ~~Actions non branchées~~ — **première
    passe (PR #42)** : 4 doublons supprimés (`addCompany`, `addClientRequest`,
    `createServiceRequest`, `setServiceRequestStatus`), 4 exports internes
    refermés, et la clé `fimaac_company` unifiée dans `companyScope.ts` (elle était
    recopiée dans trois fichiers ; le dossier actif ne survit plus à une
    déconnexion). Reste : 6 actions à trancher (`ensureFiscalYear`,
    ~~`ensureFiscalYear`~~ — **branché (PR #43)** : c'était une seconde
    implémentation de la création d'exercice, jamais appelée, et **rien**
    n'ouvrait l'exercice suivant (les périodes de la copie finissaient au 28).
    Désormais une seule fonction, une période à la vraie fin de mois, un bouton
    « Ouvrir l'exercice N » dans l'onglet Clôture. ~~Cinq dernières actions~~ —
    **faites (PR #44)** : `setDocStatus`, `setDocCategory` et
    `setDocumentRequestStatus` **auditées et branchées** (bouton « Archiver »,
    nature corrigeable dans la modale, statut de demande côté cabinet) ;
    `runAllSubscriptions` renommée `runAllEntryTemplates` — son nom mentait, elle
    exécute les modèles d'écriture — et branchée en « Tout exécuter » ;
    `togglePlanActive` **supprimée** (audit sans effet). ~~Reste : `analytics`,
    `production`, `etatsMapping`.~~ — **mesuré (PR #137)** : `analytics` est
    importé par `Dashboard.tsx`, `etatsMapping` par `liasse.ts`, et
    `production.ts` n'existe plus ; il n'y avait plus de reste.
22. ~~**Balance 6 colonnes**~~ — **fait (PR #37)** : `parseBalance6` passe par
    `balance6.ts`, entrée = grille de texte (testable sans fichier). Les **soldes**
    sont préférés aux mouvements (une balance « Débit · Crédit · SD · SC » était
    lue de travers), N et N-1 sont reconnus, le repli positionnel est annoncé, les
    lignes écartées sont listées avec leur motif et un fichier illisible est
    refusé explicitement. ~~Le repli positionnel devinait~~ — **fait (PR #105)** :
    il lit la forme du fichier (2/3 colonnes = solde signé, le signe n'est plus
    jeté ; 4 à 6 = disposition supposée annoncée ; au-delà, excédent nommé) et
    refuse ce qu'il ne peut pas trancher ; l'import lit enfin une balance
    « Compte · Libellé · Débit · Crédit » sans en-tête (2 lignes au lieu de 0). ~~Le même lecteur partout~~ — **fait (PR #84)** : le
    **jugement sur un montant** et la normalisation d'en-tête sont uniques
    (`balanceImport`), `balance6` les importe ; deux bugs réels corrigés
    (`500 000 D` refusé d'un côté et lu de l'autre, `12,345` lu 12) ; garde
    anti-duplication sur le source. ~~La détection de colonnes~~ — **fait
    (PR #87)** : `balanceEntetes.ts` porte l'unique lecture d'en-têtes (français,
    anglais, `SD`/`SC`, colonnes signées, période N/N-1) ; `balanceImport` et
    `balance6` n'en gardent que leur projection. Mesuré : une balance
    « Compte · Libellé · Montant » passait de **0 ligne lue** à 2 lignes, et
    `Débit N-1` n'est plus lu comme l'exercice courant. ~~Période N-2~~ —
    **fait (PR #104)** : la période est jugée avant la catégorie ; `N-2` (et
    `N-3`…) sont nommées dans `ignorees`, jamais affectées à N ni à N-1, les
    deux lecteurs disent l'écart et **refusent** un fichier sans exercice
    courant. Mesuré : une balance à trois exercices affichait `4111` à
    **300 au crédit** (colonne N-2) au lieu de **1 000 au débit**. ~~Cinq fichiers jugeaient un montant~~ — **fait (PR #85)** :
    `montant.ts` porte la règle unique, `importers`, `format`, `entryImport` et
    `ocr` y délèguent (« 1,250,000 » valait 1 FCFA dans deux lecteurs,
    « 2 500- » perdait son signe) ; un test interdit une seconde
    implémentation. ~~Les dates~~ — **fait (PR #86)** : `date.ts` lit un numéro
    de série Excel, une année à deux chiffres, une ISO non remplie et un
    AAAAMMJJ ; `parseImportDate`, `fecDate` et l'OCR y délèguent. Mesuré : un
    journal dont les dates sont des séries Excel passait de **0 à 2 écritures**,
    et `fecDate("2026-6-5")` de `""` à `20260605`. ~~Dates en lettres~~ —
    **fait (PR #101)** : `date.ts` lit les mois français pleins et abrégés
    (« 15 mars 2026 », « 1er février 26 », « le 31 déc. 2025 »), l'OCR repère ces
    dates au lieu de les taire, et une date impossible en lettres est signalée.
    ~~Reste : mois anglais et dates sans jour~~ — **fait (PR #107)** : `date.ts`
    lit les mois **anglais** (plein et abrégés non ambigus, jour-mois et
    mois-jour), `mar` cesse d'être refusé (un jour de semaine ne se tient pas
    dans une date), et un mois **sans quantième** reste refusé comme date mais
    se lit comme **période** (`parsePeriode`) : l'import et l'OCR disent
    désormais « il manque le quantième » au lieu de « date illisible » /
    « champ absent ». Mesuré : `parseDate("15 March 2026")` et
    `parseDate("March 15, 2026")` passent de `null` à `2026-03-15`.

## 5. Points fiscaux et sociaux à confirmer par un professionnel

23. **Barème IRPP** — 8 tranches (0 / 11 / 17 / 23 / 29 / 33 / 37 / 40 %) :
    `verified: false`.
24. **IS** — taux 27 %, minimum de perception 1 % du CA (forfait 20 000 sous
    2 000 000) : `verified: false`.
25. **CNSS** — 4 % / 17,5 %, plafond 300 000 : `verified: false`.
26. **Charges de famille et abattements IRPP** — non implémentés.
27. **Congés payés, primes, heures supplémentaires** — le brut est saisi, non
    composé ; `payrollComponents` existe et n'est pas branché.
27 bis. **Seuil de trimestrialité TVA** (50 000 000 FCFA par défaut) — **valeur
    de travail, non vérifiée**. ~~Le brancher sur le Regulatory Engine plutôt que
    sur une constante~~ — **fait (PR #194)** : la règle TVA porte son
    `seuilTvaTrimestrielle`, il se règle à l'écran, se trace (`TAX_RULE_PARAM`)
    et la recommandation dit d'où il vient (« seuil du registre » ou « à
    confirmer (seuil par défaut) »). Reste : **la valeur elle-même**, à confirmer
    sur le CGI / auprès de l'OTR.
27 ter. **Durée de report des déficits fiscaux** (5 ans par défaut) — **valeur de
    travail, non vérifiée**. ~~La porter dans le Regulatory Engine~~ — **fait
    (PR #194)** : la règle IS porte son `reportDeficitAnnees`, la déclaration
    d'IS impute les déficits sur **cette** fenêtre, et un retrait ramène au
    défaut en le disant. Reste : **la durée elle-même**, à confirmer.

## 6. Ce qui n'existe pas du tout

28. API publique et connecteurs (banques, OTR, paie externe).
29. OCR serveur avec revue humaine (l'OCR local existe).
30. IA RAG sourcée — expliquer, jamais calculer.
31. Mode « révision collaborative » (préparation → contrôle → validation).
32. Benchmark sectoriel anonymisé.
33. PDF serveur (facture, liasse) : l'impression navigateur est une solution
    d'attente, pas une chaîne documentaire.
