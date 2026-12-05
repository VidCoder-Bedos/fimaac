# P189 — Une version retirée se range, elle ne s'évapore pas

> Reste nommé par la P185 : « un retrait n'est pas annulable ».

## Le défaut, mesuré

La P185 a appris à retirer une version du registre **avec son motif**. Le geste
effaçait la ligne :

```ts
const [retiree] = s.taxRules.splice(i, 1);
audit(…, "TAX_RULE_DELETE", …, `${code} — version du ${quand} (${rate} %) retirée — motif : ${texte}`);
```

Le motif survivait au journal. La **version** non : taux, base, date, source,
paramètres et id disparaissaient. Une règle retirée par erreur — un doublon de
date qu'on croyait fautif — ne se remettait qu'à la main, en ressaisissant tout,
et le registre ne disait nulle part qu'il lui manquait quelque chose.

## La règle

> **Ce qui a été retiré reste lisible, et se restaure là où il a été retiré.**

- le retrait **range** la version dans `taxRuleTrash` (id, taux, base, date,
  source, paramètres — l'objet intact), avec la date du retrait et son motif ;
- `verdictRestauration` refuse, en le nommant : une entrée inconnue, un motif de
  moins de 3 caractères, une version déjà au registre, et une version dont la
  date d'effet **existe déjà** pour ce code — restaurer ne doit pas recréer le
  chevauchement que la P184 signale et que la P185 sert à retirer ;
- `restaurerVersionRegle` remet la version **telle quelle**, la retire de la
  corbeille et trace `TAX_RULE_RESTORE` avec son motif ; rien n'est recalculé ;
- l'écran d'administration montre la corbeille (« TVA — version du 2027-01-01
  (20 %) retirée le 2026-11-28 — motif : … ») et un bouton **Restaurer** qui
  demande son motif.

## Schéma

`DB_VERSION` **8 → 9** : collection `taxRuleTrash`, initialisée à vide par
`migrate()` et par le seed. Une version retirée **avant** ce lot n'est pas
ressuscitée : seul le journal en garde la trace, et c'est dit.

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/types.ts` | `TaxRuleTrashEntry`, `DBState.taxRuleTrash` |
| `src/lib/store.ts` | `DB_VERSION` 9, collection dans `COLLECTION_KEYS` |
| `src/lib/seed.ts` | corbeille vide au départ |
| `src/lib/corbeilleRegles.ts` | `verdictRestauration`, `phraseEntree` |
| `src/lib/actions.ts` | `retirerVersionRegle` archive ; `restaurerVersionRegle` |
| `src/lib/auditLibelles.ts` | `TAX_RULE_RESTORE` |
| `src/pages/AdminPages.tsx` | corbeille du registre + modale de restauration |
| `src/lib/__tests__/restaurationVersion.test.ts` | 10 tests |

## Mesures attendues

| Cas | Attendu |
|---|---|
| retrait | version intacte dans la corbeille, absente du registre |
| entrée inconnue / motif `"ab"` | refus nommé, **0** trace |
| version déjà au registre | « déjà au registre » |
| même date d'effet qu'une version présente | « deux versions du même jour se chevaucheraient » |
| restauration | version identique remise, corbeille vidée, trace `TAX_RULE_RESTORE` : « TVA — version du 2027-01-01 (20 %) restaurée — motif : … » |
| restauration refusée | ni registre, ni corbeille, ni journal ne bougent |
| restaurer deux fois | refus (« inconnue dans la corbeille ») |
| version restaurée | gouverne de nouveau à sa date (en vigueur 20 % au 2027-06-30) |
| état antérieur | collection reçue vide, jamais déduite |
