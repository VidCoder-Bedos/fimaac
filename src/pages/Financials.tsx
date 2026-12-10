import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FileBarChart, CheckCircle2, AlertTriangle, ShieldCheck, Download, BarChart3, ListChecks, Circle, XCircle, FileText, Wand2, Printer, Info } from "lucide-react";
import { useDB } from "../lib/store";
import { touchesClavier } from "../lib/clavier";
import { useCompanyScope, Page } from "../components/Layout";
import { Card, Button, Badge, EmptyState, SectionHeading, StatCard, Donut, ProgressBar, Tabs, Field, Input, Select } from "../components/ui";
import { financialSummary, trialBalance, computeRatios } from "../lib/accounting";
import { lignesCollectivesSansTiers, rapprocherBalanceAgee } from "../lib/rapprochementAgee";
import { partitionnerEnCours } from "../lib/encoursParTiers";
import { auxiliaryLedger, agedBalance, echeancier, exportFEC, exportAgedCSV, exportEcheancierCSV } from "../lib/editions";
import { libellesTranches, seuilsTranches, TRANCHES_AGE } from "../lib/ageBalance";
import { resolveCompliance, postRegularisation, fiscalCheckDecisionsFor } from "../lib/actions";
import { seuilInk } from "../lib/palette";
import { fcfa, fcfaCompact, formatDate } from "../lib/format";
import { buildStatements, runChecks } from "../lib/liasse";
import { runCrossChecks } from "../lib/crossCheck";
import { runCabinetFiscalChecks } from "../lib/fiscalCoherence";
import { phraseTaux, tauxTvaDeEntreprise } from "../lib/tauxDossier";
import { exerciceDe, exerciceOuvert } from "../lib/periods";
import { missingFor } from "../lib/emptyStates";
import PrintSheet from "../components/PrintSheet";
import StatementsPrint from "../components/StatementsPrint";
import { buildFec, fecScopeFromFiscalYear, type FecScope } from "../lib/fec";
import { toast } from "../lib/toast";
import { useFiltreUrl, useOngletUrl } from "../lib/useOngletUrl";
import { texteur, type Cle } from "../lib/i18n";
import { presentationRatioEtats, presentationManqueEtats } from "../lib/texteEtats";
import { presentationControleFec } from "../lib/texteFec";
import { presentationControleCroise } from "../lib/texteControlesCroises";

function downloadCSV(name: string, rows: (string | number)[][]) {
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url);
}
const CAT_LABELS: Record<string, Cle> = { accounting: "conformiteCentre.accounting", tax: "conformiteCentre.tax", social: "conformiteCentre.social", legal: "conformiteCentre.legal", documents: "conformiteCentre.documents", deadlines: "conformiteCentre.deadlines" };

/** P82 — les onglets vivent dans l'URL : `?onglet=` (liste validante). */
const ONGLETS_ETATS: string[] = ["result", "bilan", "regul", "closing"];
const ONGLETS_ETATS_DEFAUT = "result";

/** P82 — les onglets vivent dans l'URL : `?onglet=` (liste validante). */
const ONGLETS_RAPPORTS: string[] = ["apercu", "aux", "aged", "eche", "fec"];
const ONGLETS_RAPPORTS_DEFAUT = "apercu";

export function Financials() {
  const db = useDB();
  const langue = db.preferences.langue;
  const tr = texteur(langue);
  const { id: companyId } = useCompanyScope();
  const [tab, choisirOnglet] = useOngletUrl(ONGLETS_ETATS, ONGLETS_ETATS_DEFAUT);
  const [printing, setPrinting] = useState(false);
  const [reg, setReg] = useState<{ type: "CCA" | "PCA" | "CAP" | "PAR"; account: string; amount: string; label: string; date: string }>({ type: "CCA", account: "62", amount: "", label: "", date: new Date().toISOString().slice(0, 10) });
  const company = db.companies.find((c) => c.id === companyId);
  if (!company) return <Page><EmptyState icon={<FileBarChart />} title={tr("etats.select")} /></Page>;
  const sum = financialSummary(db.entries.filter((e) => e.companyId === companyId));
  // P60 — les comptes annuels ne sont pas muets : ils nomment le premier
  // prérequis manquant (mêmes six étapes que le parcours d'amorçage).
  const manqueEtats = db.entries.some((e) => e.companyId === companyId) ? null : missingFor("etats", db, companyId);
  // P1 — le bilan affiché et le document imprimé sortent de la MÊME source que
  // la page Liasse (`buildStatements`, mapping unique P0-1).
  const stmt = buildStatements(trialBalance(db.entries.filter((e) => e.companyId === companyId), db.accounts));
  const checks = runChecks(stmt);
  const closingSteps = [
    { label: tr("etats.journaux"), ok: true as const }, { label: tr("etats.periodes"), ok: true as const },
    { label: tr("etats.rapprochements"), ok: db.bankTransactions.some((t) => t.companyId === companyId && !t.reconciled) ? "warn" as const : true as const },
    { label: tr("etats.immobilisations"), ok: true as const }, { label: tr("etats.inventaire"), ok: "warn" as const },
    { label: tr("etats.creances"), ok: true as const }, { label: tr("etats.dettes"), ok: true as const },
    { label: tr("etats.regul"), ok: "warn" as const }, { label: tr("etats.provisions"), ok: "warn" as const },
    { label: tr("etats.fiscal"), ok: true as const }, { label: tr("etats.balance"), ok: true as const },
    { label: tr("etats.etats"), ok: "warn" as const }, { label: tr("etats.final"), ok: false as const },
  ];
  return (
    <Page>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div><h2 className="text-xl font-black tracking-tight text-slate-900">{tr("etats.titre", { nom: company.tradeName || company.name })}</h2><p className="text-sm text-slate-500">{tr("etats.sousTitre")}</p></div>
        <Button variant="outline" onClick={() => setPrinting(true)}><Printer size={15} /> {tr("etats.imprimer")}</Button>
      </div>
      <div className="mb-6"><Tabs active={tab} onChange={choisirOnglet} tabs={[{ id: "result", label: tr("liassePrint.compteResultat") }, { id: "bilan", label: tr("etats.bilan") }, { id: "regul", label: tr("etats.regul") }, { id: "closing", label: tr("etats.cloture") }]} /></div>
      {manqueEtats && (
        <p className="mb-4 flex flex-wrap items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
          <Info size={13} className="shrink-0" /> {presentationManqueEtats(manqueEtats, langue).message}
          <a href={manqueEtats.href} className="font-semibold text-amber-900 underline underline-offset-2">{presentationManqueEtats(manqueEtats, langue).cta}</a>
        </p>
      )}
      {tab === "result" && (
        <Card className="p-6"><SectionHeading title={tr("etats.resultat")} subtitle={tr("etats.exercice", { annee: new Date().getFullYear() })} />
          <div className="space-y-1.5 max-w-2xl"><Row label={tr("etats.produits")} value={fcfa(sum.produits, langue)} tone="credit" /><Row label={tr("etats.charges")} value={fcfa(sum.charges, langue)} tone="debit" /><div className="my-2 border-t-2 border-dashed border-slate-200" /><Row label={tr("liassePrint.resultatTotal")} value={fcfa(sum.resultat, langue)} tone={sum.resultat >= 0 ? "credit" : "debit"} bold /></div>
          <div className="mt-4 flex items-start gap-2 rounded-xl bg-sky-50 px-3 py-2 text-xs text-sky-700"><FileText size={14} className="mt-0.5 shrink-0" /> {tr("etats.trace")}</div>
          <div className="mt-4"><p className="mb-2 text-xs font-bold uppercase text-slate-500">{tr("etats.ratios")}</p><div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{computeRatios(sum).map((r) => { const ratio = presentationRatioEtats(r, langue); return (<div key={r.key} className="rounded-xl border border-slate-100 p-3"><div className="flex items-center justify-between"><span className="text-xs text-slate-500">{ratio.label}</span><Badge tone={r.tone}>{ratio.value}</Badge></div><p className="mt-0.5 text-[10px] text-slate-500">{ratio.desc}</p></div>); })}</div></div>
        </Card>
      )}
      {tab === "bilan" && (() => {
        const b = stmt.bilan;
        const ecart = b.actifTotal - b.passifTotal;
        return (
          <div className="space-y-4">
            <div className={`flex flex-wrap items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium ${ecart === 0 ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
              {ecart === 0 ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
              {ecart === 0
                ? tr("etats.equilibre", { montant: fcfa(b.actifTotal, langue) })
                : tr("etats.desequilibre", { montant: fcfa(ecart, langue) })}
              <span className="opacity-70">· {stmt.nonMappes.length === 0 ? tr("etats.comptesOk") : tr("etats.comptesNon", { nombre: stmt.nonMappes.length })}</span>
            </div>
            <div className="grid gap-6 lg:grid-cols-2">
              <Card className="p-6"><h3 className="mb-4 font-bold text-slate-800">{tr("etats.actif")}</h3><div className="space-y-1.5">
                <Row label={tr("liassePrint.immoBrut")} value={fcfa(b.immoBrut, langue)} tone="debit" />
                <Row label={tr("liassePrint.amort")} value={fcfa(-b.amort, langue)} tone="credit" />
                <Row label={tr("liassePrint.immoNet")} value={fcfa(b.immoNet, langue)} tone="debit" />
                <Row label={tr("etats.stocks")} value={fcfa(b.stocks, langue)} tone="debit" />
                <Row label={tr("liassePrint.creancesClients")} value={fcfa(b.creancesClients, langue)} tone="debit" />
                <Row label={tr("liassePrint.creancesEtat")} value={fcfa(b.creancesEtat, langue)} tone="debit" />
                <Row label={tr("liassePrint.creancesSociales")} value={fcfa(b.creancesFiscalesSociales, langue)} tone="debit" />
                <Row label={tr("liassePrint.deprecTiers")} value={fcfa(-b.deprecTiers, langue)} tone="credit" />
                <Row label={tr("liassePrint.tresorerie")} value={fcfa(b.tresorerie, langue)} tone="debit" />
                <div className="my-2 border-t-2 border-dashed border-slate-200" />
                <Row label={tr("liassePrint.totalActif")} value={fcfa(b.actifTotal, langue)} tone="debit" bold />
              </div></Card>
              <Card className="p-6"><h3 className="mb-4 font-bold text-slate-800">{tr("etats.passif")}</h3><div className="space-y-1.5">
                <Row label={tr("statementsPrint.capitaux")} value={fcfa(b.capitauxHorsReport, langue)} tone="credit" />
                <Row label={tr("liassePrint.report")} value={fcfa(b.reportANouveau, langue)} tone="credit" />
                <Row label={tr("liassePrint.resultat")} value={fcfa(b.resultat, langue)} tone={b.resultat >= 0 ? "credit" : "debit"} />
                <Row label={tr("liassePrint.dettesFin")} value={fcfa(b.dettesFin, langue)} tone="credit" />
                <Row label={tr("liassePrint.dettesFourn")} value={fcfa(b.dettesFourn, langue)} tone="credit" />
                <Row label={tr("liassePrint.dettesSociales")} value={fcfa(b.dettesFiscalesSociales, langue)} tone="credit" />
                <Row label={tr("liassePrint.autresDettes")} value={fcfa(b.autresDettes, langue)} tone="credit" />
                <Row label={tr("liassePrint.tresoPassif")} value={fcfa(b.tresoPassif, langue)} tone="credit" />
                <div className="my-2 border-t-2 border-dashed border-slate-200" />
                <Row label={tr("liassePrint.totalPassif")} value={fcfa(b.passifTotal, langue)} tone="credit" bold />
              </div></Card>
            </div>
          </div>
        );
      })()}
      {tab === "closing" && (<Card className="p-6"><SectionHeading title={tr("etats.cloture")} subtitle={tr("etats.suivi")} /><div className="space-y-2">{closingSteps.map((s, i) => (<div key={i} className="flex items-center gap-3 rounded-xl border border-slate-100 px-4 py-3">{s.ok === true ? <Circle size={16} className="text-emerald-700" fill="currentColor" /> : s.ok === "warn" ? <AlertTriangle size={16} className="text-amber-700" /> : <XCircle size={16} className="text-rose-700" />}<span className="flex-1 text-sm font-medium text-slate-700">{i + 1}. {s.label}</span><Badge tone={s.ok === true ? "emerald" : s.ok === "warn" ? "amber" : "rose"}>{s.ok === true ? tr("etats.reussi") : s.ok === "warn" ? tr("etats.alerte") : tr("etats.bloquant")}</Badge></div>))}</div></Card>)}
      {tab === "regul" && (<Card className="p-6"><SectionHeading title={tr("etats.regulTitre")} subtitle={tr("etats.regulSousTitre")} /><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"><Field label={tr("etats.type")}><Select value={reg.type} onChange={(e) => { const t = e.target.value as "CCA" | "PCA" | "CAP" | "PAR"; setReg({ ...reg, type: t, account: t === "CCA" || t === "CAP" ? "62" : "706" }); }}><option value="CCA">{tr("etats.cca")}</option><option value="PCA">{tr("etats.pca")}</option><option value="CAP">{tr("etats.cap")}</option><option value="PAR">{tr("etats.par")}</option></Select></Field><Field label={tr("etats.compte")}><Select value={reg.account} onChange={(e) => setReg({ ...reg, account: e.target.value })}>{(reg.type === "CCA" || reg.type === "CAP" ? db.accounts.filter((a) => a.postable && a.classNumber === 6) : db.accounts.filter((a) => a.postable && a.classNumber === 7)).map((a) => <option key={a.code} value={a.code}>{a.code} · {a.label}</option>)}</Select></Field><Field label={tr("etats.montant")} required><Input value={reg.amount} onChange={(e) => setReg({ ...reg, amount: e.target.value })} inputMode="numeric" /></Field><Field label={tr("etats.libelle")}><Input value={reg.label} onChange={(e) => setReg({ ...reg, label: e.target.value })} /></Field><Field label={tr("etats.date")}><Input type="date" value={reg.date} onChange={(e) => setReg({ ...reg, date: e.target.value })} /></Field></div><Button className="mt-4" onClick={() => { const r = postRegularisation(company.id, { type: reg.type, account: reg.account, amount: parseInt(reg.amount || "0", 10), label: reg.label, date: reg.date }); if (!r.ok) { toast(r.error); return; } toast(tr("etats.genere")); setReg({ ...reg, amount: "", label: "" }); }}><Wand2 size={15} /> {tr("etats.generer")}</Button></Card>)}
      <PrintSheet open={printing} onClose={() => setPrinting(false)}>
        <StatementsPrint langue={db.preferences.langue} company={company} stmt={stmt} checks={checks.filter((c) => c.status !== "ok").map((c) => ({ ok: false, label: c.title }))} />
      </PrintSheet>
    </Page>
  );
}
function Mini({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl bg-slate-50 px-4 py-3"><p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p><p className="mt-1 font-black tabular-nums text-slate-800">{value}</p></div>;
}
function Row({ label, value, tone, bold }: { label: string; value: string; tone: "debit" | "credit"; bold?: boolean }) {
  return <div className="flex items-center justify-between rounded-lg px-3 py-2 text-sm"><span className={bold ? "font-black text-slate-900" : "text-slate-600"}>{label}</span><span className={`tabular-nums ${bold ? "text-lg font-black" : "font-semibold"} ${tone === "credit" ? "text-emerald-700" : "text-slate-800"}`}>{value}</span></div>;
}

export function Reports() {
  const db = useDB();
  const langue = db.preferences.langue;
  const tr = texteur(langue);
  const { id: companyId } = useCompanyScope();
  const company = db.companies.find((c) => c.id === companyId);
  const [tab, choisirOnglet] = useOngletUrl(ONGLETS_RAPPORTS, ONGLETS_RAPPORTS_DEFAUT);
  // P13 — un FEC se dépose par exercice. L'export couvrait tout l'historique.
  const [fecYear, setFecYear] = useState<string>("");
  if (!company) return <Page><EmptyState icon={<BarChart3 />} title={tr("etats.select")} /></Page>;
  const entries = db.entries.filter((e) => e.companyId === companyId);
  const sum = financialSummary(entries);
  const tb = trialBalance(entries, db.accounts);
  const tiers = db.tiers.filter((t) => t.companyId === companyId);
  const aux = auxiliaryLedger(entries, db.journals, tiers);
  // P143 — la grille de vieillissement se règle et vit dans `?tranches=` :
  // trois grilles réelles, jamais un champ libre.
  const [tranchesId, choisirTranches] = useFiltreUrl("tranches", TRANCHES_AGE.map((t) => t.id), "30-60-90");
  const seuils = seuilsTranches(tranchesId);
  const libellesTranchesAffiches = libellesTranches(seuils, langue);
  const aged = agedBalance(entries, tiers, new Date(), seuils);
  const eche = echeancier(entries, tiers);
  // P135 — la balance âgée dit si elle tombe juste, et sinon pourquoi.
  const soldeCollectifs = trialBalance(entries, db.accounts)
    .filter((r) => r.code.startsWith("40") || r.code.startsWith("41"))
    .reduce((t, r) => t + r.soldeDebit - r.soldeCredit, 0);
  const verdictAge = rapprocherBalanceAgee(
    aged.reduce((t, r) => t + r.total, 0),
    soldeCollectifs,
    lignesCollectivesSansTiers(entries),
    langue,
  );
  // P140 — et si l'écart a un nom : la fiche qui le porte, avec sa cause.
  const partition = partitionnerEnCours(entries, tiers, aged.map((r) => ({ id: r.tier.id, total: r.total })), undefined, langue);
  const companyYears = db.fiscalYears.filter((fy) => fy.companyId === companyId);
  const activeYear = companyYears.find((fy) => fy.label === fecYear) || companyYears[0];
  const fecScope: FecScope | null = activeYear ? fecScopeFromFiscalYear(activeYear) : null;
  // P62 — le FEC lit les dates de validation et de lettrage dans l'audit.
  const fecAudit = db.auditLogs.filter((l) => l.organizationId === company.organizationId);
  const fec = buildFec(entries, db.journals, db.accounts, tiers, fecScope, fecAudit);
  const aPayer = eche.filter((e) => e.type === "supplier");
  const aRecevoir = eche.filter((e) => e.type === "customer");
  const exportBalance = () => downloadCSV(`balance_${company.name}.csv`, [["Compte", "Libellé", "Débit", "Crédit", "Solde D", "Solde C"], ...tb.map((r) => [r.code, r.label, r.debit, r.credit, r.soldeDebit, r.soldeCredit])]);
  const exportAux = () => downloadCSV(`auxiliaire_${company.name}.csv`, [["Code", "Tiers", "Type", "Débit", "Crédit", "Solde"], ...aux.map((a) => [a.tier.code, a.tier.name, a.tier.type, a.totalDebit, a.totalCredit, a.solde])]);
  return (
    <Page>
      <div className="mb-5"><h2 className="text-xl font-black tracking-tight text-slate-900">{tr("editions.titre", { nom: company.tradeName || company.name })}</h2><p className="text-sm text-slate-500">{tr("editions.sousTitre")}</p></div>
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4"><StatCard title={tr("editions.produits")} value={fcfaCompact(sum.produits, langue)} tone="emerald" /><StatCard title={tr("editions.charges")} value={fcfaCompact(sum.charges, langue)} tone="amber" /><StatCard title={tr("editions.resultat")} value={fcfaCompact(sum.resultat, langue)} tone="indigo" /><StatCard title={tr("editions.tresorerie")} value={fcfaCompact(sum.tresorerie, langue)} tone="sky" /></div>
      <div className="mb-6"><Tabs active={tab} onChange={choisirOnglet} tabs={[{ id: "apercu", label: tr("editions.apercu") }, { id: "aux", label: tr("editions.aux") }, { id: "aged", label: tr("editions.age") }, { id: "eche", label: tr("editions.eche") }, { id: "fec", label: tr("editions.fec") }]} /></div>
      {tab === "apercu" && (<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[{ t: tr("editions.balance"), d: tr("editions.tousComptes"), icon: <BarChart3 />, act: exportBalance }, { t: tr("editions.aux"), d: tr("editions.nombreTiers", { nombre: tiers.length }), icon: <FileText />, act: exportAux }, { t: tr("liassePrint.compteResultat"), d: tr("editions.resultatMontant", { montant: fcfaCompact(sum.resultat, langue) }), icon: <FileBarChart />, act: () => choisirOnglet("aux") }, { t: tr("editions.fec"), d: tr("editions.fichierEcritures"), icon: <ListChecks />, act: () => choisirOnglet("fec") }].map((r) => (<Card key={r.t} hover className="cursor-pointer p-5" onClick={r.act} {...touchesClavier(r.act)}><div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">{r.icon}</div><p className="font-bold text-slate-800">{r.t}</p><p className="mt-1 text-xs text-slate-500">{r.d}</p><div className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600"><Download size={13} /> {tr("editions.exporter")}</div></Card>))}</div>)}
      {tab === "aux" && (<Card className="p-5"><SectionHeading title={tr("editions.aux")} action={<Button size="sm" variant="outline" onClick={exportAux}><Download size={14} /> CSV</Button>} />{aux.length === 0 ? <EmptyState icon={<FileText />} title={tr("editions.aucunTiers")} /> : (<div className="overflow-x-auto"><table className="w-full text-sm" aria-label={tr("editions.auxAria")}><thead><tr className="border-b border-slate-100 text-left text-xs font-semibold uppercase text-slate-500"><th scope="col" className="px-3 py-2">Code</th><th scope="col" className="px-3 py-2">{tr("editions.tiers")}</th><th scope="col" className="px-3 py-2">Type</th><th scope="col" className="px-3 py-2 text-right">{tr("editions.debit")}</th><th scope="col" className="px-3 py-2 text-right">{tr("editions.credit")}</th><th scope="col" className="px-3 py-2 text-right">{tr("editions.solde")}</th></tr></thead><tbody>{aux.map((a) => (<tr key={a.tier.id} className="border-b border-slate-50"><td className="px-3 py-2.5 font-mono">{a.tier.code}</td><td className="px-3 py-2.5 font-medium text-slate-800">{a.tier.name}</td><td className="px-3 py-2.5"><Badge tone={a.tier.type === "customer" ? "indigo" : "sky"}>{a.tier.type === "customer" ? "Client" : tr("editions.fournisseur")}</Badge></td><td className="px-3 py-2.5 text-right tabular-nums">{fcfa(a.totalDebit, langue)}</td><td className="px-3 py-2.5 text-right tabular-nums">{fcfa(a.totalCredit, langue)}</td><td className="px-3 py-2.5 text-right font-semibold tabular-nums text-indigo-600">{fcfa(a.solde, langue)}</td></tr>))}</tbody></table></div>)}</Card>)}
      {tab === "aged" && (<Card className="p-5"><SectionHeading title={tr("editions.age")} subtitle={tr("agee.sousTitre")} action={<div className="flex flex-wrap items-center gap-2"><Select aria-label={tr("agee.tranches")} className="w-auto" value={tranchesId} onChange={(e) => choisirTranches(e.target.value)}>{TRANCHES_AGE.map((t) => <option key={t.id} value={t.id}>{String(t.id) === "30-60-90" ? tr("agee.choix30") : String(t.id) === "15-30-45" ? tr("agee.choix15") : String(t.id) === "45-90-180" ? tr("agee.choix45") : t.label}</option>)}</Select><Button size="sm" variant="outline" onClick={() => exportAgedCSV(aged, `balance_agee_${company.name}_${tranchesId}.csv`, seuils)}><Download size={14} /> CSV</Button></div>} />{aged.length === 0 ? <EmptyState icon={<BarChart3 />} title={tr("agee.aucun")} /> : (<div className="overflow-x-auto"><table className="w-full text-sm" aria-label={tr("agee.table")}><thead><tr className="border-b border-slate-100 text-left text-xs font-semibold uppercase text-slate-500"><th scope="col" className="px-3 py-2">{tr("editions.tiers")}</th>{libellesTranchesAffiches.map((l) => <th scope="col" key={l} className="px-3 py-2 text-right">{l}</th>)}<th scope="col" className="px-3 py-2 text-right">Total</th></tr></thead><tbody>{aged.map((r) => (<tr key={r.tier.id} className="border-b border-slate-50"><td className="px-3 py-2.5"><p className="font-medium text-slate-800">{r.tier.name}</p><p className="text-xs text-slate-500">{r.tier.type === "customer" ? "Client" : tr("editions.fournisseur")}</p></td>{r.tranches.map((montant, i) => <td key={i} className={`px-3 py-2.5 text-right tabular-nums ${i === 4 ? "text-rose-700" : i === 0 ? "text-slate-600" : ""}`}>{fcfa(montant, langue)}</td>)}<td className="px-3 py-2.5 text-right font-bold tabular-nums text-slate-800">{fcfa(r.total, langue)}</td></tr>))}</tbody></table></div>)}<p className={`mt-4 flex items-start gap-2 rounded-xl px-3 py-2 text-xs font-medium ${verdictAge.ok ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>
          {verdictAge.ok ? <CheckCircle2 size={14} className="mt-0.5 shrink-0" /> : <AlertTriangle size={14} className="mt-0.5 shrink-0" />}
          <span><span className="font-semibold">{verdictAge.titre}</span> — {verdictAge.description}</span>
        </p>
        {!verdictAge.ok && (
          <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/60 px-3 py-2 text-xs text-amber-900">
            {partition.parTiers.length === 0 ? (
              <p>{tr("agee.aucuneFiche")}</p>
            ) : (
              <>
                <p className="mb-1 font-semibold">
                  {tr("agee.fiches", { nombre: partition.parTiers.length, pluriel: partition.parTiers.length > 1 ? "s" : "" })}
                </p>
                <ul className="space-y-1">
                  {partition.parTiers.slice(0, 3).map((f) => (
                    <li key={f.id}>
                      <span className="font-mono font-semibold">{f.code}</span> {f.name} — {fcfa(f.ecart, langue)}
                      {f.motifs.length > 0 ? <> · {f.motifs.join(" ")}</> : <> · {tr("agee.aucuneCause")}</>}
                    </li>
                  ))}
                  {partition.parTiers.length > 3 ? <li>{tr("agee.autres", { nombre: partition.parTiers.length - 3 })}</li> : null}
                </ul>
              </>
            )}
            {(partition.sansTiers !== 0 || partition.tiersInconnus !== 0) && (
              <p className="mt-1 text-amber-800">
                {tr("agee.horsFiches", { sansTiers: fcfa(partition.sansTiers, langue), inconnus: fcfa(partition.tiersInconnus, langue) })}
              </p>
            )}
          </div>
        )}
      </Card>)}
      {tab === "eche" && (<div className="space-y-6"><Card className="p-5"><SectionHeading title={tr("editions.payer")} subtitle={tr("editions.factures", { nombre: aPayer.length })} action={<Button size="sm" variant="outline" onClick={() => exportEcheancierCSV(aPayer, `echeancier_payer_${company.name}.csv`)}><Download size={14} /> CSV</Button>} />{aPayer.length === 0 ? <EmptyState icon={<ListChecks />} title={tr("editions.rienPayer")} /> : (<div className="overflow-x-auto"><table className="w-full text-sm" aria-label={tr("editions.echeFourn")}><thead><tr className="border-b border-slate-100 text-left text-xs font-semibold uppercase text-slate-500"><th scope="col" className="px-3 py-2">{tr("editions.tiers")}</th><th scope="col" className="px-3 py-2">{tr("editions.piece")}</th><th scope="col" className="px-3 py-2">{tr("editions.echeance")}</th><th scope="col" className="px-3 py-2 text-right">{tr("editions.montant")}</th><th scope="col" className="px-3 py-2">{tr("editions.statut")}</th></tr></thead><tbody>{aPayer.map((e, i) => (<tr key={i} className="border-b border-slate-50"><td className="px-3 py-2.5 text-slate-700">{e.tier}</td><td className="px-3 py-2.5 font-mono text-xs text-slate-500">{e.number}</td><td className="px-3 py-2.5 text-slate-500">{formatDate(e.due)}</td><td className="px-3 py-2.5 text-right font-semibold tabular-nums text-rose-700">{fcfa(e.amount, langue)}</td><td className="px-3 py-2.5">{e.overdue ? <Badge tone="rose">{tr("editions.retard")}</Badge> : <Badge tone="amber">{tr("editions.jours", { nombre: e.days })}</Badge>}</td></tr>))}</tbody></table></div>)}</Card><Card className="p-5"><SectionHeading title={tr("editions.recevoir")} subtitle={tr("editions.factures", { nombre: aRecevoir.length })} action={<Button size="sm" variant="outline" onClick={() => exportEcheancierCSV(aRecevoir, `echeancier_recevoir_${company.name}.csv`)}><Download size={14} /> CSV</Button>} />{aRecevoir.length === 0 ? <EmptyState icon={<ListChecks />} title={tr("editions.rienRecevoir")} /> : (<div className="overflow-x-auto"><table className="w-full text-sm" aria-label={tr("editions.echeClients")}><thead><tr className="border-b border-slate-100 text-left text-xs font-semibold uppercase text-slate-500"><th scope="col" className="px-3 py-2">{tr("editions.tiers")}</th><th scope="col" className="px-3 py-2">{tr("editions.piece")}</th><th scope="col" className="px-3 py-2">{tr("editions.echeance")}</th><th scope="col" className="px-3 py-2 text-right">{tr("editions.montant")}</th><th scope="col" className="px-3 py-2">{tr("editions.statut")}</th></tr></thead><tbody>{aRecevoir.map((e, i) => (<tr key={i} className="border-b border-slate-50"><td className="px-3 py-2.5 text-slate-700">{e.tier}</td><td className="px-3 py-2.5 font-mono text-xs text-slate-500">{e.number}</td><td className="px-3 py-2.5 text-slate-500">{formatDate(e.due)}</td><td className="px-3 py-2.5 text-right font-semibold tabular-nums text-emerald-700">{fcfa(e.amount, langue)}</td><td className="px-3 py-2.5">{e.overdue ? <Badge tone="rose">{tr("editions.retard")}</Badge> : <Badge tone="amber">{tr("editions.jours", { nombre: e.days })}</Badge>}</td></tr>))}</tbody></table></div>)}</Card></div>)}
      {tab === "fec" && (
        <div className="space-y-6">
          <Card className="p-5">
            <SectionHeading
              title={tr("fecEcran.titre")}
              subtitle={fecScope
                ? tr("fecEcran.perimetre", { exercice: fecScope.label, debut: formatDate(fecScope.startDate), fin: formatDate(fecScope.endDate) })
                : tr("fecEcran.pasExercice")}
              action={
                <div className="flex items-center gap-2">
                  {companyYears.length > 0 && (
                    <Select
                      className="w-44"
                      aria-label={tr("fecEcran.exerciceAria")}
                      value={activeYear?.label || ""}
                      onChange={(e) => setFecYear(e.target.value)}
                    >
                      {companyYears.map((fy) => <option key={fy.id} value={fy.label}>{fy.label}{fy.status === "closed" ? tr("fecEcran.cloture") : ""}</option>)}
                    </Select>
                  )}
                  <Button size="sm" onClick={() => exportFEC(entries, db.journals, db.accounts, company.name, tiers, fecScope, fecAudit)}><Download size={14} /> {tr("fecEcran.generer")}</Button>
                </div>
              }
            />
            <div className="grid gap-3 sm:grid-cols-4">
              <Mini label={tr("fecEcran.validees")} value={String(fec.entryCount)} />
              <Mini label={tr("fecEcran.exportees")} value={String(fec.lineCount)} />
              <Mini label={tr("fecEcran.exclues")} value={String(fec.excludedCount)} />
              <Mini label={tr("fecEcran.sommes")} value={`${fcfa(fec.totals.debit, langue)} / ${fcfa(fec.totals.credit, langue)}`} />
            </div>
            <div className="mt-4 overflow-x-auto rounded-xl bg-slate-50 p-4 font-mono text-[11px] leading-relaxed text-slate-500">
              {fec.header.join("|")}
            </div>
            <div className="mt-4 space-y-2">
              {fec.controls.map((c) => { const texte = presentationControleFec(c, langue); return (
                <div key={c.id} className="flex items-start gap-3 rounded-xl border border-slate-100 px-3 py-2.5">
                  {c.level === "ok" ? <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-700" /> : <AlertTriangle size={16} className={`mt-0.5 shrink-0 ${c.level === "blocking" ? "text-rose-700" : "text-amber-700"}`} />}
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-800">{texte.label}</p>
                    <p className="text-xs text-slate-500">{texte.detail}</p>
                  </div>
                </div>
              ); })}
            </div>
            {fec.blockingCount > 0 && (
              <p className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
                {tr("fecEcran.bloquant", { nombre: fec.blockingCount })}
              </p>
            )}
          </Card>
          <Card className="p-5">
            <SectionHeading title={tr("fecEcran.apercu")} subtitle={tr("fecEcran.tronque")} />
            {fec.rows.length === 0 ? <EmptyState icon={<ListChecks />} title={tr("fecEcran.aucune")} /> : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs" aria-label={tr("fecEcran.table")}>
                  <thead><tr className="border-b border-slate-100 text-left font-semibold uppercase text-slate-500">{[tr("fecEcran.journal"), tr("fecEcran.numero"), tr("fecEcran.date"), tr("fecEcran.compte"), tr("fecEcran.tiers"), tr("fecEcran.libelle"), tr("fecEcran.debit"), tr("fecEcran.credit"), tr("fecEcran.validation")].map((h) => <th scope="col" key={h} className="whitespace-nowrap px-2 py-2">{h}</th>)}</tr></thead>
                  <tbody>{fec.rows.slice(0, 12).map((r, i) => (
                    <tr key={i} className="border-b border-slate-50">
                      <td className="px-2 py-2 font-mono">{r[0]}</td>
                      <td className="px-2 py-2 font-mono">{r[2]}</td>
                      <td className="px-2 py-2 font-mono">{r[3]}</td>
                      <td className="px-2 py-2 font-mono">{r[4]}</td>
                      <td className="px-2 py-2">{r[6] || "—"}</td>
                      <td className="max-w-[220px] truncate px-2 py-2 text-slate-600">{r[10]}</td>
                      <td className="px-2 py-2 text-right tabular-nums">{r[11] === "0.00" ? "" : r[11]}</td>
                      <td className="px-2 py-2 text-right tabular-nums">{r[12] === "0.00" ? "" : r[12]}</td>
                      <td className="px-2 py-2 font-mono">{r[15]}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}
    </Page>
  );
}

export function Compliance() {
  const db = useDB();
  const langue = db.preferences.langue;
  const tr = texteur(langue);
  const categorie = (code: string) => Object.prototype.hasOwnProperty.call(CAT_LABELS, code) ? tr(CAT_LABELS[code]) : code;
  const { id: companyId, set: setScope } = useCompanyScope();
  const navigate = useNavigate();
  const company = db.companies.find((c) => c.id === companyId);
  const issues = db.complianceIssues.filter((i) => (!companyId || i.companyId === companyId) && !i.resolved);
  // P2 — les contrôles croisés existaient et n'étaient affichés nulle part.
  const cross = company
    ? runCrossChecks({
        entries: db.entries.filter((e) => e.companyId === company.id),
        employees: db.employees.filter((e) => e.companyId === company.id),
        bankTransactions: db.bankTransactions.filter((t) => t.companyId === company.id),
        fixedAssets: db.fixedAssets.filter((f) => f.companyId === company.id),
      })
    : null;
  // P51 — vue cabinet : chaque dossier contrôlé par la même fonction que son écran.
  // P56 — sur **son** exercice ouvert, pas sur l'année civile du jour : un
  // dossier clos en 2025 ne se contrôle pas sur 2026.
  const exerciceDuDossier = (companyIdDossier: string) => exerciceOuvert(db.fiscalYears, companyIdDossier);
  const cabinet = runCabinetFiscalChecks(db.companies.map((c) => {
    const exercice = exerciceDuDossier(c.id);
    const bornesExercice = exerciceDe(db.fiscalYears, c.id, exercice);
    // P182 — le taux du dossier : son régime, son exercice, ses bornes.
    const taux = tauxTvaDeEntreprise(db.taxRules, c, exercice, bornesExercice?.endDate);
    return {
      company: { id: c.id, name: c.tradeName || c.name, tvaPeriodicity: c.tvaPeriodicity },
      entries: db.entries.filter((e) => e.companyId === c.id),
      accounts: db.accounts,
      declarations: db.taxDeclarations.filter((d) => d.companyId === c.id),
      taxAdjustments: db.taxAdjustments.filter((a) => a.companyId === c.id),
      tvaRate: taux.taux,
      tvaRateLibelle: phraseTaux(taux),
      // P181 — la vue cabinet lit la même fenêtre de report que le dossier.
      taxRules: db.taxRules,
      exercise: exercice,
      // P58 — et sur ses dates : un exercice décalé n'est pas une année civile.
      bornes: bornesExercice ? { startDate: bornesExercice.startDate, endDate: bornesExercice.endDate } : undefined,
      // P52 — une décision prise dans le dossier se voit aussi côté cabinet.
      decisions: fiscalCheckDecisionsFor(db.fiscalCheckDecisions, c.id, exercice),
    };
  }));
  if (!company) return <Page><EmptyState icon={<ShieldCheck />} title={tr("etats.select")} /></Page>;
  const score = Math.max(20, 100 - issues.reduce((s, i) => s + (i.severity === "critical" ? 15 : i.severity === "warning" ? 7 : 3), 0));
  const cats = ["accounting", "tax", "social", "legal", "documents", "deadlines"];
  return (
    <Page>
      <div className="mb-5"><h2 className="text-xl font-black tracking-tight text-slate-900">{tr("conformiteCentre.titre")}</h2><p className="text-sm text-slate-500">{company.tradeName || company.name}</p></div>
      <div className="grid gap-6 lg:grid-cols-3"><Card className="flex flex-col items-center justify-center p-6"><h3 className="mb-4 self-start font-bold text-slate-700">{tr("conformiteCentre.score")}</h3><Donut value={score} size={150} color={seuilInk(score)} sublabel={tr("conformiteCentre.conformite")} /></Card><Card className="p-6 lg:col-span-2"><SectionHeading title={tr("conformiteCentre.categories")} /><div className="grid gap-4 sm:grid-cols-2">{cats.map((c) => { const ci = issues.filter((i) => i.category === c); const s = Math.max(20, 100 - ci.length * 15); return <div key={c}><div className="mb-1 flex justify-between text-sm"><span className="text-slate-600">{categorie(c)}</span><span className="font-semibold text-slate-800">{s}%</span></div><ProgressBar value={s} tone={s >= 80 ? "emerald" : s >= 60 ? "amber" : "rose"} /></div>; })}</div></Card></div>
      {langue === "en" && <p className="mt-4 text-xs text-slate-500">{tr("conformiteCentre.sourceNotice")}</p>}
      <Card className="mt-6 p-5">
        <SectionHeading title={tr("conformiteCentre.anomalies")} />
        {issues.length === 0 ? (
          <EmptyState icon={<CheckCircle2 />} title={tr("conformiteCentre.aucune")} />
        ) : (
          <div className="space-y-3">
            {issues.map((i) => (
              <div key={i.id} className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-100 p-4">
                <div className="flex items-start gap-3">
                  <Badge tone={i.severity === "critical" ? "rose" : i.severity === "warning" ? "amber" : "sky"}>{categorie(i.category)}</Badge>
                  <div><p className="font-semibold text-slate-800">{i.title}</p><p className="text-xs text-slate-500">{i.recommendation}</p></div>
                </div>
                <Button size="sm" variant="outline" onClick={() => resolveCompliance(i.id)}><CheckCircle2 size={14} /> {tr("conformiteCentre.resoudre")}</Button>
              </div>
            ))}
          </div>
        )}
      </Card>

      {cabinet.length > 0 && (
        <Card className="mt-6 p-5">
          <SectionHeading
            title={tr("conformiteCentre.cabinet")}
            subtitle={tr("conformiteCentre.cabinetSous", { critiques: cabinet.filter((d) => d.summary.criticals > 0).length, total: cabinet.length })}
            action={<Badge tone={cabinet[0].summary.status === "critical" ? "rose" : cabinet[0].summary.status === "warning" ? "amber" : "emerald"}>
              {cabinet[0].summary.status === "critical" ? tr("conformiteCentre.ecartsCritiques") : cabinet[0].summary.status === "warning" ? tr("conformiteCentre.examiner") : tr("conformiteCentre.aucunEcart")}
            </Badge>}
          />
          <p className="mb-3 text-xs text-slate-500">
            {tr("conformiteCentre.cabinetNote")}
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm" aria-label={tr("conformiteCentre.cabinet")}>
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs font-semibold uppercase text-slate-500">
                  <th scope="col" className="px-3 py-2">{tr("conformiteCentre.dossier")}</th>
                  <th scope="col" className="px-3 py-2">{tr("conformiteCentre.exercice")}</th>
                  <th scope="col" className="px-3 py-2 text-right">{tr("conformiteCentre.critiques")}</th>
                  <th scope="col" className="px-3 py-2 text-right">{tr("conformiteCentre.avertissements")}</th>
                  <th scope="col" className="px-3 py-2 text-right">{tr("conformiteCentre.conformes")}</th>
                  <th scope="col" className="px-3 py-2 text-right">{tr("conformiteCentre.traites")}</th>
                  <th scope="col" className="px-3 py-2">{tr("conformiteCentre.statut")}</th>
                  <th scope="col" className="px-3 py-2">{tr("conformiteCentre.points")}</th>
                </tr>
              </thead>
              <tbody>
                {cabinet.map((d) => {
                  const tone = d.summary.status === "critical" ? "rose" : d.summary.status === "warning" ? "amber" : "emerald";
                  const label = d.summary.status === "critical" ? tr("conformiteCentre.ecart") : d.summary.status === "warning" ? tr("conformiteCentre.verifier") : tr("conformiteCentre.conforme");
                  return (
                    <tr key={d.companyId} className="border-b border-slate-50 align-top">
                      <td className="px-3 py-2.5 font-medium text-slate-800">
                        {/* P56 — la ligne ouvre le dossier sur ses contrôles fiscaux. */}
                        <button
                          className="text-left text-indigo-700 underline-offset-2 hover:underline"
                          onClick={() => { setScope(d.companyId); navigate("/app/fiscalite?onglet=controles"); }}
                        >
                          {d.companyName}
                        </button>
                        {d.companyId === company.id ? <span className="ml-2 text-xs text-slate-500">{tr("conformiteCentre.dossierOuvert")}</span> : null}
                      </td>
                      <td className="px-3 py-2.5 tabular-nums text-slate-600">{exerciceDuDossier(d.companyId)}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{d.summary.criticals}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{d.summary.warnings}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{d.summary.ok}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{d.summary.traites > 0 ? d.summary.traites : "—"}</td>
                      <td className="px-3 py-2.5"><Badge tone={tone as never}>{label}</Badge></td>
                      <td className="px-3 py-2.5 text-xs text-slate-600">
                        {d.points.length === 0 ? tr("conformiteCentre.aucun") : d.points.slice(0, 2).map((p) => p.label).join(" · ") + (d.points.length > 2 ? ` · +${d.points.length - 2}` : "")}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      {cross && (
        <Card className="mt-6 p-5">
          <SectionHeading
            title={tr("conformiteCentre.croises")}
            subtitle={tr("conformiteCentre.croisesSous", { ok: cross.okCount, info: cross.infoCount, avertissement: cross.warningCount, critique: cross.criticalCount })}
            action={<Badge tone={cross.overallStatus === "critical" ? "rose" : cross.overallStatus === "warning" ? "amber" : "emerald"}>
              {cross.overallStatus === "critical" ? tr("conformiteCentre.ecartsCritiques") : cross.overallStatus === "warning" ? tr("conformiteCentre.ecartsExaminer") : tr("conformiteCentre.coherent")}
            </Badge>}
          />
          <div className="mb-3 flex items-start gap-2 rounded-xl bg-sky-50 px-3 py-2 text-xs text-sky-700">
            <FileText size={14} className="mt-0.5 shrink-0" />
            {tr("conformiteCentre.croisesNote")}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm" aria-label={tr("conformiteCentre.croises")}>
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs font-semibold uppercase text-slate-500">
                  <th scope="col" className="px-3 py-2">Module</th>
                  <th scope="col" className="px-3 py-2 text-right">Source A</th>
                  <th scope="col" className="px-3 py-2 text-right">Source B</th>
                  <th scope="col" className="px-3 py-2 text-right">{tr("conformiteCentre.ecart")}</th>
                  <th scope="col" className="px-3 py-2">{tr("conformiteCentre.constat")}</th>
                </tr>
              </thead>
              <tbody>
                {cross.checks.map((c, i) => { const texte = presentationControleCroise(c, langue); return (
                  <tr key={i} className="border-b border-slate-50 align-top">
                    <td className="px-3 py-2.5 font-medium text-slate-800">{texte.moduleName}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{fcfa(c.valueA, langue)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{fcfa(c.valueB, langue)}</td>
                    <td className={`px-3 py-2.5 text-right font-semibold tabular-nums ${Math.abs(c.ecart) < 1 ? "text-slate-500" : c.level === "critical" ? "text-rose-700" : "text-amber-700"}`}>{fcfa(c.ecart, langue)}</td>
                    <td className="max-w-[380px] px-3 py-2.5 text-xs text-slate-500">
                      <Badge tone={c.level === "critical" ? "rose" : c.level === "warning" ? "amber" : c.level === "info" ? "sky" : "emerald"}>
                        {c.level === "critical" ? tr("conformiteCentre.critique") : c.level === "warning" ? tr("conformiteCentre.avertissement") : c.level === "info" ? "Info" : tr("conformiteCentre.conforme")}
                      </Badge>
                      <span className="ml-2">{texte.detail}</span>
                    </td>
                  </tr>
                ); })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </Page>
  );
}
