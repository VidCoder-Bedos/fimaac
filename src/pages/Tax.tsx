import { useMemo, useState } from "react";
import { Receipt, AlertTriangle, Check, FileDown, CalendarClock, ShieldAlert, Info } from "lucide-react";
import { useDB } from "../lib/store";
import { useCompanyScope, Page } from "../components/Layout";
import { Card, Button, Badge, StatusBadge, EmptyState, SectionHeading, Input, Tabs, Field, Select, Textarea } from "../components/ui";
import { computeTax } from "../lib/tax";
import { NATURES_RETRAITEMENT, natureRetraitement, validerDeclaration } from "../lib/naturesRetraitement";
import { libelleDateEffet } from "../lib/dateEffet";
import { libelleVersion, versionsDuCode } from "../lib/versionsRegle";
import { phraseTaux } from "../lib/tauxDossier";
import { REPORT_DEFICIT_DEFAUT, SEUIL_TVA_DEFAUT, parametreEnVigueur } from "../lib/seuilsFiscaux";
import { generateTvaDeclaration, generateIsDeclaration, enregistrerVersionRegle, parametrerRegle, setDeadlineStatus, tvaGrid, addTaxAdjustment, deleteTaxAdjustment, bookAutoliquidation, tvaCreditDePeriode, tvaPeriodLabel, tvaQuarterLabel, resolveTvaPeriode, setCompanyTvaPeriodicite, type TvaPeriodicite } from "../lib/actions";
import { entriesDeExercice, entriesForExercise, entriesForMonth, entriesForQuarter, exerciceDe, exerciceOuvert, libelleExercice, quarterOf } from "../lib/periods";
import { fcfa, formatDate } from "../lib/format";
import { ventilateVat } from "../lib/tvaVentilation";
import { totalAdjustments } from "../lib/fiscalite";
import { movementsByAccount, trialBalance } from "../lib/accounting";
import { fiscalBaseFromMoves } from "../lib/fiscalite";
import { fiscalChecksPourDossier } from "../lib/fiscalCoherence";
import { liquidationOptionsDossier } from "../lib/liasseLiquidation";
import { recommanderPeriodiciteTva } from "../lib/tvaPeriodicite";
import { decideFiscalCheck, resetFiscalCheckDecision, fiscalCheckDecisionsFor } from "../lib/actions";
import { suggestAdjustments, describeSuggestions } from "../lib/taxSuggestions";
import { missingFor } from "../lib/emptyStates";
import { resolveTaxRule, profileOfCompany, describeProfile, TAX_REGIME_CODES, TAX_REGIME_LABELS } from "../lib/taxRegime";
import { setCompanyCountry, setCompanyTaxProfile } from "../lib/actions";
import { PAYS, paysDossierDe, paysLabel } from "../lib/pays";
import type { TaxRegime } from "../lib/types";
import type { TaxRuleRef, DeclarationStatus } from "../lib/types";
import { toast, toastError, toastSuccess } from "../lib/toast";
import { useOngletUrl } from "../lib/useOngletUrl";

/** P82 — les onglets vivent dans l'URL : `?onglet=` (liste validante).
 *  P56 — la vue cabinet ouvrait `?onglet=controles` : le comportement est
 *  conservé, et les quatre autres onglets deviennent partageables aussi. */
const ONGLETS: string[] = ["calc", "tva", "rules", "controles", "deadlines"];
const ONGLETS_DEFAUT = "calc";

export default function Tax() {
  const db = useDB();
  const { id: companyId } = useCompanyScope();
  // P82 — l'onglet est dans l'URL (et validé) : `?onglet=controles` continue
  // d'ouvrir les contrôles fiscaux, et les autres onglets se partagent aussi.
  const [tab, choisirOnglet] = useOngletUrl(ONGLETS, ONGLETS_DEFAUT);
  // P52 — décision en cours de saisie sur un contrôle (note obligatoire).
  const [decision, setDecision] = useState<{ checkId: string; status: "justifie" | "corrige"; note: string } | null>(null);
  // P54 — la déclaration générée montre son détail (les trois mois d'un trimestre).
  const [detailDeclaration, setDetailDeclaration] = useState<string | null>(null);
  const company = db.companies.find((c) => c.id === companyId);
  const entries = db.entries.filter((e) => e.companyId === companyId);
  // P56 — l'exercice par défaut est celui que le dossier tient réellement
  // (exercice ouvert), plus l'année civile du jour.
  const [exercise, setExercise] = useState(() => exerciceOuvert(db.fiscalYears, companyId || ""));
  // P58 — la liste porte le libellé réel de l'exercice (décalé ou non), et la
  // valeur transmise reste sa clef (année de début), comme partout ailleurs.
  const exercicesDisponibles = useMemo(() => {
    const duDossier = db.fiscalYears.filter((f) => f.companyId === companyId);
    const liste = new Map(duDossier.map((f) => [f.startDate.slice(0, 4), libelleExercice(f)]));
    if (!liste.has(exercise)) liste.set(exercise, `Exercice ${exercise}`);
    return [...liste.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [db.fiscalYears, companyId, exercise]);
  // P58 — les dates de l'exercice choisi : écritures bornées, contrôles bornés.
  const exerciceChoisi = useMemo(
    () => exerciceDe(db.fiscalYears, companyId || "", exercise),
    [db.fiscalYears, companyId, exercise],
  );
  // P136 — un retraitement porte sa **nature** : celles qui ont un compte sont
  // proposées plus haut, celles qui n'en ont pas se déclarent ici, avec leur référence.
  const [adj, setAdj] = useState({ nature: "", type: "reintegration" as "reintegration" | "deduction", label: "", amount: "", reference: "" });
  const natureAdj = adj.nature ? natureRetraitement(adj.nature) : undefined;
  const adjustments = useMemo(() => {
    const list = db.taxAdjustments.filter((a) => a.companyId === companyId && a.exercise === exercise);
    return { reintegrations: totalAdjustments(list, "reintegration"), deductions: totalAdjustments(list, "deduction") };
  }, [db.taxAdjustments, companyId, exercise]);
  const exerciseAdjustments = db.taxAdjustments.filter((a) => a.companyId === companyId && a.exercise === exercise);
  // P47 — la TVA se calcule sur la période déclarée, pas sur l'exercice entier :
  // un chiffre annuel sous un libellé mensuel était un contresens fiscal.
  const [tvaMonth, setTvaMonth] = useState(new Date().getMonth());
  // P48 — la périodicité du dossier décide du découpage : mois ou trimestre.
  const periodiciteTva: TvaPeriodicite = company?.tvaPeriodicity ?? "mensuelle";
  const quarter = quarterOf(tvaMonth);
  const periode = useMemo(
    () => resolveTvaPeriode(periodiciteTva, { year: Number(exercise), month: tvaMonth }),
    [periodiciteTva, exercise, tvaMonth],
  );
  const monthName = periode.label;
  const tvaEntries = useMemo(
    () => (periodiciteTva === "trimestrielle"
      ? entriesForQuarter(entries, Number(exercise), quarter)
      : entriesForMonth(entries, Number(exercise), tvaMonth)),
    [entries, exercise, tvaMonth, periodiciteTva, quarter],
  );
  // P154 — la règle qui calcule est celle qui est **annoncée** : portée du
  // régime, catégorie et version applicable à l'exercice. Résolue ici, avant les
  // calculs, pour qu'aucun montant ne puisse venir d'une autre règle que celle
  // affichée au-dessus.
  const profilEcran = company ? profileOfCompany(company) : null;
  const scopeTVA0 = profilEcran ? resolveTaxRule(db.taxRules, "TVA", profilEcran, Number(exercise), `${exercise}-12-31`) : null;
  const scopeIS0 = profilEcran ? resolveTaxRule(db.taxRules, "IS", profilEcran, Number(exercise), `${exercise}-12-31`) : null;
  const tva = computeTax("TVA", tvaEntries, db.taxRules, {
    creditAnterieur: tvaCreditDePeriode(companyId || company?.id || "", periode.previousLabel ?? ""),
    rule: scopeTVA0?.rule ?? undefined,
  })!;
  // P55 — l'IS de l'écran porte sur l'exercice sélectionné, jamais sur tout
  // l'historique : deux exercices ne se cumulent pas dans un même impôt.
  const entriesExercice = useMemo(
    () => (exerciceChoisi ? entriesDeExercice(entries, exerciceChoisi) : entriesForExercise(entries, exercise)),
    [entries, exercise, exerciceChoisi],
  );
  const declarationsSociete = useMemo(
    () => db.taxDeclarations.filter((d) => d.companyId === companyId),
    [db.taxDeclarations, companyId],
  );
  // P57 — l'IS de l'écran applique la **même chaîne** que la déclaration et la
  // liasse : crédit de l'exercice précédent, déficits reportables et
  // retraitements viennent de `liquidationOptionsDossier`, plus d'une
  // composition locale. Sans elle, un dossier à déficit antérieur affichait ici
  // l'impôt dû calculé comme s'il n'y avait aucun déficit.
  const optionsIs = useMemo(
    () => liquidationOptionsDossier({
      exercise,
      declarations: declarationsSociete,
      taxAdjustments: db.taxAdjustments.filter((a) => a.companyId === companyId),
    }),
    [exercise, declarationsSociete, db.taxAdjustments, companyId],
  );
  // P61 — la périodicité se compare au CA de l'exercice : on propose, on ne
  // bascule jamais tout seul (seuil paramétrable et non vérifié).
  const caExercice = useMemo(() => fiscalBaseFromMoves(movementsByAccount(entriesExercice)).chiffreAffaires, [entriesExercice]);
  // P178 — le seuil vient de la règle TVA quand elle le porte ; sinon du repli,
  // et la phrase le dit (« seuil par défaut (non vérifié) »).
  // P188 — la règle qui le porte est celle **en vigueur** aujourd'hui, pas la
  // première du tableau : depuis la P179, un code peut avoir plusieurs versions,
  // et `.find` retombait sur la plus ancienne (seuil périmé, ou absent alors que
  // la version en vigueur le porte).
  const seuilTvaEnVigueur = parametreEnVigueur(db.taxRules, "seuilTvaTrimestrielle", new Date().toISOString().slice(0, 10));
  const seuilTvaRegistre = seuilTvaEnVigueur.origine === "registre" ? seuilTvaEnVigueur.valeur : undefined;
  const recommandationPeriodicite = useMemo(
    () => recommanderPeriodiciteTva({ periodicite: periodiciteTva, caAnnuel: caExercice, seuil: seuilTvaRegistre }),
    [periodiciteTva, caExercice, seuilTvaRegistre],
  );
  const is = computeTax("IS", entriesExercice, db.taxRules, {
    adjustments: optionsIs.adjustments,
    creditAnterieur: optionsIs.creditAnterieur,
    deficitsReportables: optionsIs.deficitsReportables,
    rule: scopeIS0?.rule ?? undefined,
  })!;
  // P50 — les déclarations déposées contre les moteurs : une déclaration en
  // double, un mois oublié, un crédit ou un déficit non transmis se voient ici.
  // P50/P51 — les contrôles fiscaux viennent d'une fonction unique, partagée
  // avec la vue cabinet : deux écrans ne peuvent pas contrôler deux choses.
  const controleFiscal = useMemo(
    () => fiscalChecksPourDossier({
      company: { id: company?.id || companyId || "", name: company?.name || "", tvaPeriodicity: company?.tvaPeriodicity },
      entries,
      accounts: db.accounts,
      declarations: declarationsSociete,
      taxAdjustments: db.taxAdjustments.filter((a) => a.companyId === companyId),
      tvaRate: tva.rule.rate,
      // P182 — un écart de TVA dit avec quel taux il a été calculé.
      tvaRateLibelle: phraseTaux({
        taux: tva.rule.rate,
        regleId: tva.rule.id,
        dateEffet: tva.rule.effectiveFrom,
        verifie: tva.rule.verified,
        indicatif: scopeTVA0?.indicativeOnly ?? true,
      }),
      // P180 — la fenêtre de report des déficits se lit dans la règle IS.
      taxRules: db.taxRules,
      exercise,
      bornes: exerciceChoisi ? { startDate: exerciceChoisi.startDate, endDate: exerciceChoisi.endDate } : undefined,
      decisions: fiscalCheckDecisionsFor(db.fiscalCheckDecisions, companyId || "", exercise),
    }),
    [company, companyId, entries, db.accounts, declarationsSociete, db.taxAdjustments, tva.rule.rate, db.taxRules, exercise, exerciceChoisi, db.fiscalCheckDecisions],
  );
  const deadlines = db.taxDeadlines.filter((d) => d.companyId === companyId);
  const declarations = db.taxDeclarations.filter((d) => d.companyId === companyId);
  const tiers = useMemo(() => db.tiers.filter((t) => t.companyId === companyId), [db.tiers, companyId]);
  const paysDossier = paysDossierDe(company);
  const vat = useMemo(() => ventilateVat(tvaEntries, db.accounts, { tiers, paysDossier }), [tvaEntries, db.accounts, tiers, paysDossier]);
  // P21 — le régime déclaré et la catégorie décident de la règle applicable.
  // P154 — la version applicable décide aussi : les scopes sont ceux du calcul.
  const profile = profileOfCompany(company!);
  const scopeIS = scopeIS0!;
  const scopeTVA = scopeTVA0!;
  // P20 — comptes de nature non déductible : on propose, le fiscaliste décide.
  const suggestions = useMemo(
    () => suggestAdjustments(
      trialBalance(entries, db.accounts).map((r) => ({ code: r.code, label: r.label, debit: r.debit, credit: r.credit })),
      db.taxAdjustments,
      exercise,
    ),
    [entries, db.accounts, db.taxAdjustments, exercise],
  );
  if (!company) return <Page><EmptyState icon={<Receipt />} title="Sélectionnez une entreprise" /></Page>;
  return (
    <Page>
      <div className="mb-5"><h2 className="text-xl font-black tracking-tight text-slate-900">Fiscalité — {company.tradeName || company.name}</h2><p className="text-sm text-slate-500">Moteur fiscal Togo · calculs explicables · GUDEF/OTR</p></div>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        {recommandationPeriodicite.action === "passer_mensuelle" && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            <AlertTriangle size={14} /> {recommandationPeriodicite.message}
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                const r = setCompanyTvaPeriodicite(company.id, "mensuelle");
                if (!r.ok) { toast(r.error || "Périodicité non modifiée"); return; }
                toast("Périodicité TVA passée en mensuelle (tracée dans l'audit)");
              }}
            >Passer en mensuelle</Button>
          </div>
        )}
        {recommandationPeriodicite.action === "verifier_trimestrielle" && (
          <div className="flex items-center gap-2 rounded-xl bg-sky-50 px-3 py-2 text-xs font-medium text-sky-700">
            <Info size={14} /> {recommandationPeriodicite.message}
          </div>
        )}
        <div className="flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-700"><AlertTriangle size={14} /> Taux paramétrables — à vérifier dans le Regulatory Engine</div>
        <div className="flex items-center gap-2 rounded-xl bg-sky-50 px-3 py-2 text-xs font-medium text-sky-700"><Info size={14} /> Dépôt GUDEF/OTR : mode préparation (aucune API officielle connectée)</div>
      </div>
      <Card className="mb-5 p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Profil fiscal déclaré</p>
            <p className="mt-0.5 text-sm font-semibold text-slate-800">{describeProfile(profile)}</p>
          </div>
          <Field label="Régime">
            <Select className="h-9 w-40" value={profile.regime} onChange={(e) => {
              const r = setCompanyTaxProfile(company!.id, { taxRegime: e.target.value, taxCategory: profile.category });
              if (!r.ok) toast(r.error);
            }}>
              {TAX_REGIME_CODES.map((code) => <option key={code} value={code}>{TAX_REGIME_LABELS[code]}</option>)}
            </Select>
          </Field>
          <Field label="Catégorie d'entreprise">
            <CategoryInput companyId={company!.id} regime={profile.regime} value={company!.taxCategory || ""} />
          </Field>
          <Field label="Pays du dossier" hint="Il décide de ce qui est « national » : un fournisseur d'une autre zone relève de l'autoliquidation ou de l'import.">
            <Select className="h-9 w-52" value={paysDossier} onChange={(e) => {
              const r = setCompanyCountry(company!.id, e.target.value);
              toast(r.ok ? `Pays du dossier : ${paysLabel(e.target.value)}.` : r.error!);
            }}>
              {PAYS.map((p) => <option key={p.code} value={p.code}>{p.label} ({p.code}) · {p.zone}</option>)}
            </Select>
          </Field>
        </div>
        {!scopeIS.shouldCompute || !scopeTVA.shouldCompute || scopeIS.indicativeOnly || scopeTVA.indicativeOnly ? (
          <div className={`mt-3 space-y-1.5`}>
            {[scopeTVA, scopeIS].filter((s) => s.status !== "ok").map((s, i) => (
              <div key={i} className={`flex items-start gap-2 rounded-xl px-3 py-2 text-xs ${s.shouldCompute ? "bg-amber-50 text-amber-800" : "bg-rose-50 text-rose-700"}`}>
                <ShieldAlert size={14} className="mt-0.5 shrink-0" /> <span>{s.message}</span>
              </div>
            ))}
          </div>
        ) : null}
      </Card>
      <div className="mb-6"><Tabs active={tab} onChange={choisirOnglet} tabs={[{ id: "calc", label: "Calculs", icon: <Receipt size={15} /> }, { id: "tva", label: "Grille TVA", icon: <Receipt size={15} /> }, { id: "rules", label: "Moteur réglementaire", icon: <ShieldAlert size={15} /> }, { id: "controles", label: "Contrôles fiscaux", icon: <ShieldAlert size={15} /> }, { id: "deadlines", label: "Échéances & déclarations", icon: <CalendarClock size={15} /> }]} /></div>
      {tab === "calc" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h3 className="flex items-center gap-2 font-bold text-slate-800"><Receipt size={17} className="text-indigo-600" /> TVA — {monthName}</h3><div className="flex flex-wrap items-center gap-2">
              <Select value={periodiciteTva} onChange={(e) => { const r = setCompanyTvaPeriodicite(company!.id, e.target.value as TvaPeriodicite); if (!r.ok) toast(r.error); }} className="h-8 w-40" aria-label="Périodicité TVA">
                <option value="mensuelle">Déclaration mensuelle</option>
                <option value="trimestrielle">Déclaration trimestrielle</option>
              </Select>
              {periodiciteTva === "trimestrielle"
                ? <Select value={String(quarter)} onChange={(e) => setTvaMonth((Number(e.target.value) - 1) * 3)} className="h-8 w-32" aria-label="Trimestre">{([1, 2, 3, 4] as const).map((q) => <option key={q} value={q}>{tvaQuarterLabel(Number(exercise), q)}</option>)}</Select>
                : <Select value={String(tvaMonth)} onChange={(e) => setTvaMonth(Number(e.target.value))} className="h-8 w-36" aria-label="Mois">{Array.from({ length: 12 }, (_, m) => <option key={m} value={m}>{tvaPeriodLabel(Number(exercise), m)}</option>)}</Select>}
              {!tva.verified && <Badge tone="amber">À vérifier</Badge>}</div></div>
            <div className="rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 p-5 text-white"><p className="text-xs uppercase opacity-80">TVA nette à payer</p><p className="mt-1 text-3xl font-black">{scopeTVA.shouldCompute ? fcfa(tva.montant) : "—"}</p><p className="mt-1 text-xs opacity-80">{scopeTVA.shouldCompute ? `Base HT : ${fcfa(tva.base)} · taux ${tva.rule.rate} %` : "Non calculée : régime exonéré déclaré"}</p>{tva.tva && tva.tva.creditAnterieur > 0 && <p className="mt-1 text-xs font-medium text-sky-100">Crédit de la période précédente imputé : {fcfa(tva.tva.creditAnterieur)}</p>}
            {tva.tva && tva.tva.creditReporte > 0 && <p className="mt-1 text-xs font-medium text-sky-100">Crédit de TVA à reporter : {fcfa(tva.tva.creditReporte)}</p>}</div>
            {scopeTVA.shouldCompute ? (
              <div className="mt-4 space-y-1.5">{tva.breakdown.map((b, i) => <div key={i} className="flex justify-between rounded-lg bg-slate-50 px-3 py-1.5 text-sm"><span className="text-slate-500">{b.label}</span><span className="font-semibold tabular-nums text-slate-800">{fcfa(b.amount)}</span></div>)}</div>
            ) : (
              <p className="mt-4 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500">Aucun détail de calcul : le dossier n'a pas de TVA à calculer dans ce régime. Un détail chiffré ferait croire à un montant.</p>
            )}
            <Button className="mt-4 w-full" onClick={() => { const r = generateTvaDeclaration(company.id, periodiciteTva === "trimestrielle" ? { year: Number(exercise), quarter } : { year: Number(exercise), month: tvaMonth }); if (!r.ok) toast(r.error); }}><FileDown size={15} /> Générer la déclaration TVA — {monthName}</Button>
          </Card>
          <Card className="p-5">
            <div className="mb-4 flex items-center justify-between"><h3 className="font-bold text-slate-800">Impôt sur les bénéfices (IS)</h3>{!is.verified && <Badge tone="amber">À vérifier</Badge>}</div>
            {entriesExercice.length === 0 && (
              <p className="mb-3 inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1 text-xs text-amber-800">
                <Info size={12} /> Aucune écriture sur l'exercice {exercise} : l'impôt affiché ne vient que du minimum de perception, et la déclaration sera refusée.
              </p>
            )}
            <div className="rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 p-5 text-white"><p className="text-xs uppercase opacity-80">Impôt estimé</p><p className="mt-1 text-3xl font-black">{scopeIS.shouldCompute ? fcfa(is.montant) : "—"}</p><p className="mt-1 text-xs opacity-80">{scopeIS.shouldCompute ? `Base (résultat) : ${fcfa(is.base)} · taux ${is.rule.rate}%` : "Non calculé : régime exonéré déclaré"}</p></div>
            {scopeIS.shouldCompute && is.is && is.is.resteAPayer > 0 && (
              <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
                Reste à payer : {fcfa(is.is.resteAPayer)} — impôt dû {fcfa(is.is.impotDu)}, moins {fcfa(is.is.acomptes)} d'acomptes (compte 441)
                {is.is.creditAnterieur > 0 ? ` et ${fcfa(is.is.creditAnterieur)} de crédit antérieur` : ""}.
              </p>
            )}
            {scopeIS.shouldCompute && is.is && is.is.creditReporte > 0 && (
              <p className="mt-3 rounded-xl bg-sky-50 px-3 py-2 text-xs font-medium text-sky-800">
                Impôt couvert par les acomptes : <strong>crédit d'impôt de {fcfa(is.is.creditReporte)}</strong> à imputer sur l'exercice suivant
                (acomptes {fcfa(is.is.acomptes)}{is.is.creditAnterieur > 0 ? ` + crédit antérieur ${fcfa(is.is.creditAnterieur)}` : ""}, impôt dû {fcfa(is.is.impotDu)}).
              </p>
            )}
            {scopeIS.shouldCompute ? (
              <div className="mt-4 space-y-1.5">{is.breakdown.map((b, i) => <div key={i} className="flex justify-between rounded-lg bg-slate-50 px-3 py-1.5 text-sm"><span className="text-slate-500">{b.label}</span><span className="font-semibold tabular-nums text-slate-800">{fcfa(b.amount)}</span></div>)}</div>
            ) : (
              <p className="mt-4 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500">Aucun détail de calcul : le dossier n'a pas d'impôt à calculer dans ce régime. Un détail chiffré ferait croire à un montant.</p>
            )}
            <Button className="mt-4 w-full" variant="outline" onClick={() => { const r = generateIsDeclaration(company.id, exercise); if (!r.ok) toast(r.error); }}><FileDown size={15} /> Générer la déclaration IS {exercise}</Button>
          </Card>
          <Card className="p-5 lg:col-span-2">
            <SectionHeading
              title="Retraitements fiscaux — réintégrations et déductions"
              subtitle="Amendes et pénalités, dons sans reçu, charges non justifiées (réintégrations) · produits non imposables (déductions)"
              action={
                <Select aria-label="Exercice affiché" value={exercise} onChange={(e) => setExercise(e.target.value)} className="h-9 w-32">
                  {exercicesDisponibles.map(([clef, libelle]) => <option key={clef} value={clef}>{libelle}</option>)}
                </Select>
              }
            />
            <div className="mb-3 grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-slate-50 px-4 py-3"><p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Résultat comptable</p><p className="mt-1 font-black tabular-nums text-slate-800">{fcfa(is.is?.resultatComptable ?? 0)}</p></div>
              <div className="rounded-xl bg-rose-50 px-4 py-3"><p className="text-[11px] font-semibold uppercase tracking-wide text-rose-700">+ Réintégrations</p><p className="mt-1 font-black tabular-nums text-rose-700">{fcfa(adjustments.reintegrations)}</p></div>
              <div className="rounded-xl bg-emerald-50 px-4 py-3"><p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">− Déductions</p><p className="mt-1 font-black tabular-nums text-emerald-700">{fcfa(adjustments.deductions)}</p></div>
            </div>
            <div className="mb-4 flex items-center justify-between rounded-xl bg-indigo-50 px-4 py-3">
              <span className="text-sm font-semibold text-indigo-900">Résultat fiscal avant arrondi</span>
              <span className="font-black tabular-nums text-indigo-900">{fcfa(is.is?.resultatFiscalAvantArrondi ?? 0)}</span>
            </div>
            {exerciseAdjustments.length === 0 ? (
              <p className="mb-4 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500">Aucun retraitement saisi pour l'exercice {exercise}. Le résultat fiscal est alors égal au résultat comptable — aucune réintégration n'est supposée.</p>
            ) : (
              <div className="mb-4 overflow-x-auto rounded-xl border border-slate-100">
                <div className="mb-4 rounded-xl border border-indigo-100 bg-indigo-50/50 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-indigo-700">Réintégrations proposées — exercice {exercise}</p>
                    <span className="text-[11px] text-indigo-700">{describeSuggestions(suggestions)}</span>
                  </div>
                  {suggestions.length === 0 ? (
                    <p className="mt-2 text-xs text-slate-500">Aucun compte de nature non déductible trouvé (pénalités 647x, dons 6582/6583/835, jetons 6581).</p>
                  ) : (
                    <div className="mt-2 space-y-2">
                      {suggestions.map((sg) => (
                        <div key={sg.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2">
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-800">{sg.label} · <span className="tabular-nums">{fcfa(sg.amount)}</span></p>
                            <p className="text-[11px] text-slate-500">{sg.rationale} <span className="text-slate-500">({sg.accounts.map((a) => a.code).join(", ")})</span></p>
                          </div>
                          {sg.alreadyRecorded ? (
                            <Badge tone="emerald">Reprise</Badge>
                          ) : (
                            <Button size="sm" variant="outline" onClick={() => {
                              const res = addTaxAdjustment(company.id, { exercise, type: sg.type, label: sg.label, amount: sg.amount, reference: sg.reference, suggestionId: sg.id });
                              if (!res.ok) { toast(res.error); return; }
                              toast("Réintégration reprise.", "Montant et origine conservés dans le journal d'audit.", "success");
                            }}>
                              Reprendre
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                  <p className="mt-2 text-[11px] text-slate-500">Un compte proposé n'est pas une décision : la déductibilité dépend des pièces et du texte applicable. Rien n'est enregistré sans votre clic.</p>
                </div>
                <table className="w-full text-sm" aria-label="Retraitements fiscaux — comptes proposés">
                  <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500"><tr><th scope="col" className="px-3 py-2">Type</th><th scope="col" className="px-3 py-2">Libellé</th><th scope="col" className="px-3 py-2">Référence</th><th scope="col" className="px-3 py-2 text-right">Montant</th><th scope="col" className="px-3 py-2" /></tr></thead>
                  <tbody>{exerciseAdjustments.map((a) => (
                    <tr key={a.id} className="border-t border-slate-50">
                      <td className="px-3 py-2"><Badge tone={a.type === "reintegration" ? "rose" : "emerald"}>{a.type === "reintegration" ? "Réintégration" : "Déduction"}</Badge></td>
                      <td className="px-3 py-2 text-slate-700">{a.label}</td>
                      <td className="px-3 py-2 text-xs text-slate-500">{a.reference || "—"}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{fcfa(a.amount)}</td>
                      <td className="px-3 py-2 text-right"><button className="text-xs font-semibold text-rose-700 hover:underline" onClick={() => deleteTaxAdjustment(a.id)}>Supprimer</button></td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-6">
              <Field label="Nature" hint={natureAdj ? natureAdj.rationale : "Retraitement libre : ce n'est pas une nature du catalogue."}>
                <Select aria-label="Nature du retraitement" value={adj.nature} onChange={(e) => {
                  const nature = natureRetraitement(e.target.value);
                  setAdj({
                    ...adj,
                    nature: e.target.value,
                    type: nature ? nature.type : adj.type,
                    label: nature ? nature.label : "",
                    reference: nature ? nature.reference : "",
                  });
                }}>
                  <option value="">— Libre —</option>
                  {NATURES_RETRAITEMENT.map((n) => <option key={n.id} value={n.id}>{n.label}</option>)}
                </Select>
              </Field>
              <Field label="Type"><Select value={adj.type} onChange={(e) => setAdj({ ...adj, type: e.target.value as "reintegration" | "deduction" })}><option value="reintegration">Réintégration</option><option value="deduction">Déduction</option></Select></Field>
              <Field label="Libellé" required><Input value={adj.label} onChange={(e) => setAdj({ ...adj, label: e.target.value })} placeholder="Amendes fiscales, dons…" /></Field>
              <Field label="Montant (FCFA)" required><Input value={adj.amount} onChange={(e) => setAdj({ ...adj, amount: e.target.value })} inputMode="numeric" /></Field>
              <Field label="Référence" required={natureAdj?.referenceRequise} hint={natureAdj?.referenceRequise ? "Obligatoire : nommez la pièce manquante." : undefined}><Input value={adj.reference} onChange={(e) => setAdj({ ...adj, reference: e.target.value })} placeholder={natureAdj?.referenceRequise ? "Pièce absente, exercice concerné" : "Pièce, article CGI"} /></Field>
              <div className="flex items-end">
                <Button className="w-full" onClick={() => {
                  const montant = Number(adj.amount.replace(/\s/g, "").replace(",", "."));
                  // P136 — une nature sans compte se déclare : elle exige son libellé,
                  // son montant et, si elle est « non justifiée », la pièce qui manque.
                  if (adj.nature) {
                    const verdict = validerDeclaration({ natureId: adj.nature, label: adj.label, montant, reference: adj.reference });
                    if (!verdict.ok) { toast(verdict.error ?? "Déclaration incomplète."); return; }
                  }
                  const res = addTaxAdjustment(company.id, { exercise, type: adj.type, label: adj.label, amount: montant, reference: adj.reference });
                  if (!res.ok) { toast(res.error); return; }
                  setAdj({ ...adj, nature: "", label: "", amount: "", reference: "" });
                }}>Ajouter</Button>
              </div>
            </div>
            <p className="mt-3 text-xs text-slate-500">
              Chaque ligne est attribuée, horodatée et scellée dans le journal d'audit. Le calcul de l'IS reprend ces montants : le même résultat fiscal alimente l'écran, la déclaration et la liasse.
            </p>
          </Card>
          <Card className="p-5 lg:col-span-2">
            <h3 className="mb-3 font-bold text-slate-800">Explication du calcul (traçabilité)</h3>
            <div className="grid gap-3 sm:grid-cols-4">
              {[["Montant", fcfa(tva.montant)], ["Base", fcfa(tva.base)], ["Règle", tva.rule.code], ["Version", tva.rule.version]].map(([k, v]) => <div key={k} className="rounded-xl border border-slate-100 p-3"><p className="text-xs text-slate-500">{k}</p><p className="mt-0.5 truncate font-bold text-slate-800">{v}</p></div>)}
            </div>
            <p className="mt-3 text-xs text-slate-500">Source : {tva.rule.source}</p>
          </Card>
        </div>
      )}
      {tab === "controles" && (
        <Card className="p-5">
          <SectionHeading
            title={`Contrôles fiscaux — ${exerciceChoisi ? libelleExercice(exerciceChoisi) : `exercice ${exercise}`}`}
            subtitle="Les déclarations déposées contre les moteurs : une déclaration en double, un mois oublié, un crédit ou un déficit non transmis sont nommés ici."
            action={<Badge tone={controleFiscal.status === "critical" ? "rose" : controleFiscal.status === "warning" ? "amber" : "emerald"}>
              {controleFiscal.criticals} critique(s) · {controleFiscal.warnings} avertissement(s) · {controleFiscal.ok} conforme(s){controleFiscal.infos > 0 ? ` · ${controleFiscal.infos} info` : ""}{controleFiscal.traites > 0 ? ` · ${controleFiscal.traites} traité(s)` : ""}
            </Badge>}
          />
          {controleFiscal.traites > 0 && (
            <p className="mb-3 inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs text-emerald-800">
              <Check size={12} /> {controleFiscal.traites} écart(s) traité(s) : justifiés ou corrigés, avec note et date. Les montants constatés restent affichés.
            </p>
          )}
          <div className="overflow-x-auto">
            <table className="w-full text-sm" aria-label="Écarts de contrôle fiscal">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
                  <th scope="col" className="px-3 py-2">Contrôle</th>
                  <th scope="col" className="px-3 py-2 text-right">Attendu</th>
                  <th scope="col" className="px-3 py-2 text-right">Constaté</th>
                  <th scope="col" className="px-3 py-2 text-right">Écart</th>
                  <th scope="col" className="px-3 py-2">Statut</th>
                  <th scope="col" className="px-3 py-2">Décision</th>
                </tr>
              </thead>
              <tbody>
                {controleFiscal.checks.map((c) => {
                  const tone = c.status === "critical" ? "rose" : c.status === "warning" ? "amber" : c.status === "info" ? "sky" : "emerald";
                  const label = c.status === "critical" ? "Écart" : c.status === "warning" ? "À vérifier" : c.status === "info" ? "Info" : "Conforme";
                  return (
                    <tr key={c.id} className="border-b border-slate-100 align-top">
                      <td className="px-3 py-2.5">
                        <p className="font-semibold text-slate-800">{c.label}</p>
                        <p className="mt-0.5 text-xs text-slate-500">{c.detail}</p>
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">{fcfa(c.expected)}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">{fcfa(c.actual)}</td>
                      <td className={`px-3 py-2.5 text-right tabular-nums font-semibold ${c.diff === 0 ? "text-slate-500" : "text-rose-700"}`}>{c.diff === 0 ? "—" : fcfa(c.diff)}</td>
                      <td className="px-3 py-2.5">
                        <Badge tone={tone as never}>{label}</Badge>
                        {c.decision?.status === "justifie" && <p className="mt-1 text-xs font-semibold text-emerald-700">Justifié</p>}
                        {c.decision?.status === "corrige" && (
                          <p className={`mt-1 text-xs font-semibold ${c.decision.stale ? "text-rose-700" : "text-emerald-700"}`}>
                            {c.decision.stale ? "Corrigé — écart persistant" : "Corrigé"}
                          </p>
                        )}
                      </td>
                      <td className="px-3 py-2.5 align-top">
                        {c.decision ? (
                          <div className="space-y-1">
                            <p className="text-xs text-slate-600">{c.decision.note}</p>
                            <p className="text-[11px] text-slate-500">{formatDate(c.decision.updatedAt.slice(0, 10))}</p>
                            <div className="flex gap-1.5">
                              <Button size="sm" variant="ghost" onClick={() => setDecision({ checkId: c.id, status: c.decision!.status, note: c.decision!.note })}>Revoir</Button>
                              <Button size="sm" variant="ghost" onClick={() => { resetFiscalCheckDecision(companyId || "", c.id, exercise); toast("Décision retirée — l'écart est de nouveau à traiter"); }}>Retirer</Button>
                            </div>
                          </div>
                        ) : c.status === "critical" || c.status === "warning" ? (
                          <div className="flex flex-wrap gap-1.5">
                            <Button size="sm" variant="secondary" onClick={() => setDecision({ checkId: c.id, status: "justifie", note: "" })}>Justifier</Button>
                            <Button size="sm" variant="secondary" onClick={() => setDecision({ checkId: c.id, status: "corrige", note: "" })}>Corriger</Button>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-500">—</span>
                        )}
                        {decision?.checkId === c.id && (
                          <div className="mt-2 w-64 space-y-2 rounded-lg border border-slate-200 p-2">
                            <p className="text-xs font-semibold text-slate-700">{decision.status === "justifie" ? "Justification" : "Correction"} — note obligatoire</p>
                            <Textarea aria-label="Motif de la décision"
                              rows={2}
                              value={decision.note}
                              placeholder={decision.status === "justifie" ? "Pourquoi l'écart est fondé (pièce, décision, tolérance)…" : "Ce qui a été corrigé et où…"}
                              onChange={(e) => setDecision({ ...decision, note: e.target.value })}
                            />
                            <div className="flex justify-end gap-1.5">
                              <Button size="sm" variant="ghost" onClick={() => setDecision(null)}>Annuler</Button>
                              <Button
                                size="sm"
                                onClick={() => {
                                  const r = decideFiscalCheck(companyId || "", c.id, exercise, { status: decision.status, note: decision.note });
                                  if (!r.ok) { toast(r.error || "Décision non enregistrée"); return; }
                                  setDecision(null);
                                  toast(decision.status === "justifie" ? "Écart justifié" : "Écart marqué corrigé");
                                }}
                              >Enregistrer</Button>
                            </div>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-slate-500">Les montants attendus viennent des moteurs (`computeTvaFiscal`, chaînage des déficits, liquidation de la liasse), jamais d'une saisie parallèle.</p>
        </Card>
      )}
      {tab === "rules" && (
        <Card className="p-5">
          <SectionHeading title="Regulatory Engine" subtitle="Règles versionnées — source, version, statut. Édition réservée aux administrateurs autorisés." />
          <div className="flex items-start gap-2 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700 mb-4"><ShieldAlert size={14} className="mt-0.5 shrink-0" /> L'IA ne publie jamais seule une règle. Toute règle passe par : SOURCE → EXTRACTION → ANALYSE → STRUCTURATION → TESTS → VALIDATION HUMAINE → PUBLICATION.</div>
          <div className="space-y-3">
            {db.taxRules.map((r) => <RuleRow key={r.id} rule={r} />)}
          </div>
        </Card>
      )}
      {tab === "deadlines" && (
        <div className="space-y-6">
          <Card className="p-5">
            <SectionHeading title="Déclarations générées" />
            {declarations.length === 0 ? (
              <div>
                <p className="text-sm text-slate-500">Aucune déclaration. Générez la TVA depuis l'onglet Calculs.</p>
                {missingFor("fiscalite", db, companyId) ? (
                  <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1 text-xs text-amber-800">
                    <Info size={12} /> {missingFor("fiscalite", db, companyId)!.message}
                  </p>
                ) : null}
              </div>
            ) : (
              <div className="space-y-2">
                {declarations.map((d) => (
                  <div key={d.id} className="rounded-xl border border-slate-100 px-4 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-slate-800">{d.taxCode} · {d.periodLabel}</p>
                        <p className="text-xs text-slate-500">Échéance {formatDate(d.dueDate)} · {fcfa(d.amount)}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        {d.breakdown.length > 0 && (
                          <Button size="sm" variant="ghost" onClick={() => setDetailDeclaration(detailDeclaration === d.id ? null : d.id)}>
                            {detailDeclaration === d.id ? "Masquer" : "Détail"}
                          </Button>
                        )}
                        <StatusBadge status={d.status} />
                      </div>
                    </div>
                    {/* P54 — la déclaration affiche son détail : pour un trimestre,
                        les trois mois qui la composent, et le contrôle de somme. */}
                    {detailDeclaration === d.id && (
                      <div className="mt-2 space-y-1 border-t border-slate-100 pt-2">
                        {d.breakdown.map((b, i) => (
                          <div key={i} className="flex justify-between text-xs">
                            <span className="text-slate-600">{b.label}</span>
                            <span className={`font-semibold tabular-nums ${b.amount === 0 && b.label.startsWith("Contrôle") ? "text-emerald-700" : "text-slate-800"}`}>{fcfa(b.amount)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>
          <Card className="p-5">
            <SectionHeading title="Calendrier fiscal" />
            {deadlines.length === 0 ? <p className="text-sm text-slate-500">Aucune échéance.</p> : (
              <div className="space-y-2">{deadlines.map((d) => (
                <div key={d.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 px-4 py-3">
                  <div><p className="font-semibold text-slate-800">{d.label}</p><p className="text-xs text-slate-500">{d.taxCode} · échéance {formatDate(d.dueDate)}</p></div>
                  <div className="flex items-center gap-2"><StatusBadge status={d.status} /><select aria-label={`Statut de l'échéance ${d.label}`} value={d.status} onChange={(e) => setDeadlineStatus(d.id, e.target.value as DeclarationStatus)} className="h-8 rounded-lg border border-slate-200 px-2 text-xs"><option value="pending">En attente</option><option value="in_progress">En cours</option><option value="ready">Prête</option><option value="submitted">Déposée</option><option value="paid">Payée</option></select></div>
                </div>
              ))}</div>
            )}
          </Card>
        </div>
      )}
      {tab === "tva" && (() => {
        const g = tvaGrid(company.id, tvaEntries);
        const net = g.tvaCollectee - g.tvaRecuperable;
        return (
          <Card className="p-5">
            <SectionHeading title={`Grille de TVA — ${monthName}`} subtitle={`Taux paramétré : ${g.rate}% (à vérifier) · période ${monthName}`} />
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-100 p-4"><p className="text-xs text-slate-500">Base HT estimée</p><p className="text-xl font-bold text-slate-800">{fcfa(g.baseHT)}</p></div>
              <div className="rounded-xl border border-slate-100 p-4"><p className="text-xs text-slate-500">TVA collectée (443)</p><p className="text-xl font-bold text-emerald-700">{fcfa(g.tvaCollectee)}</p></div>
              <div className="rounded-xl border border-slate-100 p-4"><p className="text-xs text-slate-500">TVA récupérable (445)</p><p className="text-xl font-bold text-sky-700">{fcfa(g.tvaRecuperable)}</p></div>
            </div>
            <div className="mt-4 flex items-center justify-between rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 p-5 text-white"><span className="text-sm opacity-90">TVA nette à payer {net >= 0 ? "(à reverser)" : "(crédit à reporter)"}</span><span className="text-2xl font-black">{fcfa(Math.abs(net))}</span></div>
            <div className="mt-4 flex items-start gap-2 rounded-xl bg-sky-50 px-3 py-2 text-xs text-sky-700"><Info size={14} className="mt-0.5 shrink-0" /> Calcul explicable, identique à celui de l'onglet Calculs : TVA nette = TVA collectée (443) − TVA déductible (445) − crédit reporté. La base HT est le chiffre d'affaires comptable (comptes 70), et non la TVA collectée.</div>
            <div className="mt-6">
              <h4 className="font-bold text-slate-800">Ventilation par taux</h4>
              <p className="mb-3 text-xs text-slate-500">18 % · 9 % · exonéré — une facture qui mélange deux taux est <strong>éclatée ligne à ligne</strong> : sa base à 9 % n'est pas déclarée à 18 %.</p>
              <div className="overflow-x-auto">
                <table className="w-full text-sm" aria-label="Calendrier fiscal">
                  <thead>
                    <tr className="border-b border-slate-100 text-left text-xs font-semibold uppercase text-slate-500">
                      <th scope="col" className="px-3 py-2">Taux</th>
                      <th scope="col" className="px-3 py-2 text-right">Base HT</th>
                      <th scope="col" className="px-3 py-2 text-right">TVA comptabilisée</th>
                      <th scope="col" className="px-3 py-2 text-right">TVA théorique</th>
                      <th scope="col" className="px-3 py-2 text-right">Écart</th>
                      <th scope="col" className="px-3 py-2 text-center">Écritures</th>
                    </tr>
                  </thead>
                  <tbody>
                    {vat.bands.map((b) => (
                      <tr key={b.rate} className="border-b border-slate-50">
                        <td className="px-3 py-2.5 font-semibold text-slate-700">{b.label}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{fcfa(b.base)}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-emerald-700">{fcfa(b.vat)}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-slate-500">{fcfa(b.vatTheorique)}</td>
                        <td className={`px-3 py-2.5 text-right tabular-nums ${Math.abs(b.ecart) > 1 ? "font-semibold text-rose-700" : "text-slate-500"}`}>{b.ecart === 0 ? "—" : fcfa(b.ecart)}</td>
                        <td className="px-3 py-2.5 text-center text-xs text-slate-500">{b.entries}{b.inferred > 0 ? ` (dont ${b.inferred} déduit${b.inferred > 1 ? "s" : ""})` : ""}</td>
                      </tr>
                    ))}
                    {vat.bands.length === 0 && (
                      <tr><td colSpan={6} className="px-3 py-4 text-center text-xs text-slate-500">Aucune vente validée sur le dossier.</td></tr>
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-slate-200 font-bold text-slate-800">
                      <td className="px-3 py-2.5">Total</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{fcfa(vat.totals.base)}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{fcfa(vat.totals.collectee)}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{fcfa(vat.totals.theorique)}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{vat.totals.ecart === 0 ? "—" : fcfa(vat.totals.ecart)}</td>
                      <td className="px-3 py-2.5 text-center text-xs">{vat.bands.reduce((n, b) => n + b.entries, 0)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              <div className="mt-4 space-y-2">
                {vat.controls.map((c) => (
                  <div key={c.id} className="flex items-start gap-3 rounded-xl border border-slate-100 px-3 py-2.5">
                    {c.level === "ok" ? <Check size={15} className="mt-0.5 shrink-0 text-emerald-700" /> : <AlertTriangle size={15} className={`mt-0.5 shrink-0 ${c.level === "blocking" ? "text-rose-700" : "text-amber-700"}`} />}
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-800">{c.label}</p>
                      <p className="text-xs text-slate-500">{c.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
              {vat.autoliquidation.count > 0 && (
                <div className="mt-4 rounded-xl border border-slate-200 p-3">
                  <p className="text-sm font-semibold text-slate-800">
                    Autoliquidation — {vat.autoliquidation.count} achat(s) intracommunautaire(s)
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    TVA autoliquidable {fcfa(vat.autoliquidation.montant)} · comptabilisée {fcfa(vat.autoliquidation.booked)}
                    {vat.autoliquidation.missing > 0.5
                      ? ` · reste ${fcfa(vat.autoliquidation.missing)} : la dette (4456) et la déduction (4452) doivent entrer ensemble.`
                      : " · dette et déduction du même montant, net nul sur la trésorerie."}
                  </p>
                  {vat.autoliquidation.incomplete.length > 0 && (
                    <ul className="mt-2 space-y-1.5">
                      {vat.autoliquidation.incomplete.map((l) => (
                        <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="text-slate-600">Écriture {l.number} — {fcfa(l.missing)}</span>
                          <Button
                            variant="outline"
                            onClick={() => {
                              const r = bookAutoliquidation(l.id);
                              if (!r.ok) { toast(r.error); return; }
                              toast(`TVA autoliquidée ${fcfa(r.montant ?? 0)} comptabilisée : 4456 (due) et 4452 (déductible).`);
                            }}
                          >
                            Comptabiliser
                          </Button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
              <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500">
                La TVA déductible ({fcfa(vat.totals.deductible)}, dont {fcfa(vat.totals.deductibleImmo)} d'immobilisations) n'est pas ventilée par taux : elle n'en dépend pas.
                Taux paramétrés dans le moteur réglementaire ; les codes taxe des lignes priment sur toute déduction.
              </p>
            </div>
            <Button className="mt-4 w-full" onClick={() => { const r = generateTvaDeclaration(company.id, periodiciteTva === "trimestrielle" ? { year: Number(exercise), quarter } : { year: Number(exercise), month: tvaMonth }); toast(r.ok ? `Déclaration TVA de ${monthName} générée (voir Échéances & déclarations).` : r.error); }}><FileDown size={15} /> Générer la déclaration TVA pré-remplie — {monthName}</Button>
          </Card>
        );
      })()}
    </Page>
  );
}

function RuleRow({ rule }: { rule: TaxRuleRef }) {
  const db = useDB();
  const [rate, setRate] = useState(String(rule.rate));
  // P179 — les reprises du même code, triées par date : la résolution par date
  // cesse d'être invisible.
  const versions = versionsDuCode(db.taxRules, rule.code);
  const [verified, setVerified] = useState(rule.verified);
  // P177 — la date d'effet se pose ici, là où la règle se lit.
  const [dateEffet, setDateEffet] = useState(rule.effectiveFrom ?? "");
  // P178 — le seuil porté par la règle, vide = « valeur par défaut ».
  const [parametre, setParametre] = useState(String(rule.seuilTvaTrimestrielle ?? rule.reportDeficitAnnees ?? ""));
  return (
    <div className="rounded-xl border border-slate-100 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><p className="font-bold text-slate-800">{rule.code} — {rule.name}</p><p className="text-xs text-slate-500">{rule.source} · v{rule.version}</p></div>
        <Badge tone={rule.verified ? "emerald" : "amber"}>{rule.verified ? <><Check size={11} /> Vérifié</> : "À vérifier"}</Badge>
      </div>
      <p className="mt-1 text-xs text-slate-500">{libelleDateEffet(rule.effectiveFrom)}</p>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <label className="text-xs font-medium text-slate-600">Taux (%) <Input value={rate} onChange={(e) => setRate(e.target.value)} type="number" className="mt-1 h-9 w-24" /></label>
        <label className="text-xs font-medium text-slate-600">En vigueur depuis (AAAA-MM-JJ) <Input aria-label={`Date d'effet de la règle ${rule.code}`} value={dateEffet} onChange={(e) => setDateEffet(e.target.value)} placeholder="2026-07-01" className="mt-1 h-9 w-40" /></label>
        <label className="flex items-center gap-2 pb-2 text-xs font-medium text-slate-600"><input type="checkbox" checked={verified} onChange={(e) => setVerified(e.target.checked)} className="h-4 w-4 rounded" /> Vérifié contre source officielle</label>
        <Button size="sm" onClick={() => {
          // P179 — un seul geste : même date = correction de la version en
          // place ; date nouvelle = nouvelle version, la devancière intacte.
          const date = dateEffet.trim() === "" ? null : dateEffet.trim();
          const r = enregistrerVersionRegle(rule.id, { taux: parseFloat(rate) || 0, dateEffet: date, verifie: verified });
          if (!r.ok) { toastError(r.error!); return; }
          const versions = db.taxRules.filter((x) => x.code === rule.code).length;
          toastSuccess(date === (rule.effectiveFrom ?? null)
            ? "Version corrigée (tracée dans l'audit)."
            : `Nouvelle version enregistrée ${date ? `au ${date}` : "sans date"} — ${versions} versions de ${rule.code}.`);
        }}>Enregistrer</Button>
      </div>
      <p className="mt-2 text-xs text-slate-500">Une déclaration déjà générée n&apos;est pas recalculée — et changer le taux daté crée une version : la précédente reste.</p>
      {/* P179 — les versions du même code, de la plus ancienne à la plus récente. */}
      {versions.length > 1 && (
        <div className="mt-3 rounded-xl bg-slate-50 p-3">
          <p className="text-xs font-medium text-slate-600">Versions de {rule.code} ({versions.length})</p>
          <ul className="mt-1 space-y-0.5 text-xs text-slate-500">
            {versions.map((v) => (
              <li key={v.id} className={v.id === rule.id ? "font-semibold text-slate-700" : undefined}>
                {libelleVersion(v)}{v.id === rule.id ? " · celle-ci" : ""}
              </li>
            ))}
          </ul>
        </div>
      )}
      {/* P178 — le seuil fiscal porté par la règle (27 bis / 27 ter), ou son repli nommé. */}
      {(rule.code === "TVA" || rule.code === "IS") && (
        <div className="mt-3 flex flex-wrap items-end gap-3 rounded-xl bg-slate-50 p-3">
          <label className="text-xs font-medium text-slate-600">
            {rule.code === "TVA" ? "Seuil de trimestrialité (FCFA)" : "Report des déficits (années)"}
            <Input
              aria-label={rule.code === "TVA" ? "Seuil de trimestrialité de la règle TVA" : "Durée de report des déficits de la règle IS"}
              value={parametre}
              onChange={(e) => setParametre(e.target.value)}
              placeholder={rule.code === "TVA" ? String(SEUIL_TVA_DEFAUT) : String(REPORT_DEFICIT_DEFAUT)}
              className="mt-1 h-9 w-40"
            />
          </label>
          <p className="pb-2 text-xs text-slate-500">
            {rule.code === "TVA"
              ? (rule.seuilTvaTrimestrielle === undefined ? `valeur par défaut (${SEUIL_TVA_DEFAUT} FCFA)` : `${rule.seuilTvaTrimestrielle} FCFA (registre)`)
              : (rule.reportDeficitAnnees === undefined ? `valeur par défaut (${REPORT_DEFICIT_DEFAUT} ans)` : `${rule.reportDeficitAnnees} ans (registre)`)}
          </p>
          <Button size="sm" variant="outline" onClick={() => {
            const brut = parametre.trim();
            const r = parametrerRegle(rule.id, rule.code === "TVA" ? "seuilTvaTrimestrielle" : "reportDeficitAnnees", brut === "" ? null : Number(brut));
            if (!r.ok) toastError(r.error!); else toastSuccess("Seuil enregistré (tracé dans l'audit).");
          }}>Enregistrer le seuil</Button>
        </div>
      )}
      {rule.note && <p className="mt-2 text-xs text-slate-500">{rule.note}</p>}
    </div>
  );
}

/**
 * P21 — La catégorie d'entreprise alimente les taux différenciés. Elle se saisit
 * (et s'audite) ; une saisie vide signifie « aucune catégorie déclarée », ce qui
 * est un état explicite et non un oubli silencieux.
 */
function CategoryInput({ companyId, regime, value }: { companyId: string; regime: TaxRegime; value: string }) {
  const [draft, setDraft] = useState(value);
  const commit = () => {
    if (draft.trim() === (value || "")) return;
    const res = setCompanyTaxProfile(companyId, { taxRegime: regime, taxCategory: draft });
    if (!res.ok) { toast(res.error); return; }
    toast("Catégorie déclarée.", "Les règles portant cette catégorie s'appliquent désormais.", "success");
  };
  return (
    <Input aria-label="Taille de l'entreprise"
      className="h-9 w-52"
      value={draft}
      placeholder="PME, grande entreprise…"
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => { if (e.key === "Enter") { e.currentTarget.blur(); } }}
    />
  );
}
