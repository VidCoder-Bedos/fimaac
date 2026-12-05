import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Search, BookOpen, FileText, ListTree, Scale, Trash2, Check, X, Eye, RotateCcw, AlertTriangle, Download, Link2, Wand2, Users, ArrowLeftRight, Lock, Unlock, Paperclip, Pencil, Upload, Info } from "lucide-react";
import { useDB } from "../lib/store";
import { controlerClotureExercice } from "../lib/clotureExercice";
import { useCompanyScope, Page } from "../components/Layout";
import { Card, Button, Badge, StatusBadge, GroupedTabs, type TabGroupe, Modal, Field, Input, Select, Textarea, EmptyState, SectionHeading, ProgressBar } from "../components/ui";
import { entryTotals, trialBalance, classTotals, accountSituation } from "../lib/accounting";
import { PAYS, PAYS_DEFAUT, paysDe, paysDossierDe, paysLabel, regimeTvaLabel, regimeTvaTiers, tiersEtranger } from "../lib/pays";
import { ensureFiscalYear, addJournal, importEntries, setEntryStatus, counterEntry, letterLines, unletterLines, unletterMontant, autoLetter, addThirdParty, updateThirdParty, deleteThirdParty, deleteThirdParties, guidedSettlement, closePeriod, reopenPeriod, closeFiscalYear, reopenFiscalYear, assignThirdPartyToAccount, assignThirdPartyToLine, corrigerTiersLigne, detacherTiersLigne, reparerTiersDuCompte, reparerGroupeTiers, setExigerTiers } from "../lib/actions";
import { fcfa, formatDate, parseFcfa } from "../lib/format";
import { CLASS_LABELS } from "../lib/chartOfAccounts";
import { JOURNAL_TYPE_LABELS } from "../lib/journals";
import { missingThirdPartyLines, groupMissingTiers, tiersForAccount, tiersEligibles, describeAssignment, lignesIncoherentes, type LigneIncoherente } from "../lib/thirdParties";
import type { Account, Journal, JournalEntry, JournalEntryLine, ThirdParty, AccountingPeriod, DBState } from "../lib/types";
import { auditNumbering } from "../lib/entryNumbering";
import { auditFiscalYearPlacement } from "../lib/periods";
import { parseEntriesDelimited, parseEntriesGrid } from "../lib/entryImport";
import { readWorkbookGrid } from "../lib/xlsxGrid";
import { missingFor } from "../lib/emptyStates";
import { sortRows, compareCodes, type SortState } from "../lib/tableSort";
import { SortableTh } from "../components/SortableTh";
import { classeDuCompte, compteSurligne, filtrerBalance, totauxBalance, videBalance } from "../lib/balanceAdressee";
import { compteParDefaut, videGrandLivre } from "../lib/grandLivreAdresse";
import { csvGrandLivre, mouvementsDuCompte, sensSolde, soldeGrandLivre } from "../lib/grandLivreOrdre";
import { csvBalance, resumeSelectionBalance } from "../lib/selectionBalance";
import {
  basculerEcriture,
  csvGrandLivreCoches,
  etatEcriture,
  libelleBoutonEcriture,
  lignesDeLEcriture,
  phraseSelectionGrandLivre,
  resumeSelectionGrandLivre,
} from "../lib/selectionGrandLivre";
import { csvTiers, resumeSelectionTiers } from "../lib/selectionTiers";
import { csvComptes, resumeSelectionComptes } from "../lib/selectionComptes";
import { TEXTE_MAX } from "../lib/filtresUrl";
import { mouvementsDansFenetre, resumerFenetre } from "../lib/grandLivrePeriode";
import { gesteTableau, prochainIndex } from "../lib/navigationTableau";
import { comptesAffiches } from "../lib/planComptableVisible";
import AccountInquiry from "../components/AccountInquiry";
import { EntryEditor } from "../components/EntryEditor";
import { Can } from "../components/Can";
import { hasPermission } from "../lib/permissions";
import { useAuth } from "../lib/auth";
import { EntryAttachments, AttachmentCount, DocumentViewer } from "../components/DocumentViewer";
import type { DocumentItem } from "../lib/types";
import { toast, toastError, toastSuccess } from "../lib/toast";
import { useFiltreUrl, useIntention, useLienEcran, useOngletUrl, useRechercheUrl } from "../lib/useOngletUrl";
import { basculer, basculerPage, etatPage, phraseResultat, resumeSelection, retirerDeLaSelection, selectionnables, traiterEnLot } from "../lib/selection";
import { basculerGroupe, basculerTousLesGroupes, cleGroupe, groupesSelectionnes, reparerLaSelection, resumeGroupes, tiersCommuns, type GroupeFautif } from "../lib/reparationGroupee";
import { usePublierSelection } from "../lib/usePublierSelection";
import { montantLettre, repartirLettrage } from "../lib/lettragePartiel";
import { phraseResteDuCode, resteDuCode } from "../lib/lettrageReste";
import { historiqueParCode, phraseCodeRepris, phraseEvenement, reprisesDuCode } from "../lib/historiqueLettrage";
import { politiqueTiersDe, libelleOrigine } from "../lib/politiqueTiers";

/** P77 — les onglets vivent aussi dans l'URL : `#/accounting?onglet=balance`. */
const GROUPES_ONGLETS: TabGroupe[] = [
  { id: "referentiel", label: "Référentiel", tabs: [
    { id: "chart", label: "Plan comptable", icon: <ListTree size={15} /> },
    { id: "journals", label: "Journaux", icon: <BookOpen size={15} /> },
    { id: "tiers", label: "Tiers", icon: <Users size={15} /> },
  ] },
  { id: "saisie", label: "Saisie & contrôle", tabs: [
    { id: "entries", label: "Écritures", icon: <FileText size={15} /> },
    { id: "lettrage", label: "Lettrage", icon: <Link2 size={15} /> },
    { id: "cloture", label: "Clôture", icon: <Lock size={15} /> },
  ] },
  { id: "etats", label: "États", tabs: [
    { id: "ledger", label: "Grand livre", icon: <ListTree size={15} /> },
    { id: "balance", label: "Balance", icon: <Scale size={15} /> },
  ] },
];
const ONGLETS_IDS = GROUPES_ONGLETS.flatMap((g) => g.tabs.map((t) => t.id));
const ONGLET_DEFAUT = "chart";

export default function Accounting() {
  const db = useDB();
  const { id: companyId } = useCompanyScope();
  // P77 — l'onglet actif est dans l'URL : un rechargement le retrouve, un lien
  // le partage. Les identifiants restent ceux de P68.
  const [tab, choisirOnglet] = useOngletUrl(ONGLETS_IDS, ONGLET_DEFAUT);
  /** Écriture en cours d'édition (null = création). */
  const [editing, setEditing] = useState<JournalEntry | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [inquiry, setInquiry] = useState<{ code: string; tierId?: string } | null>(null);
  const [guidedOpen, setGuidedOpen] = useState(false);
  /** Écriture dont on gère les pièces jointes. */
  const [attachEntry, setAttachEntry] = useState<JournalEntry | null>(null);
  /** Pièce affichée dans la visionneuse. */
  const [viewerDoc, setViewerDoc] = useState<DocumentItem | null>(null);
  /**
   * P95 — la palette peut demander la saisie : `?nouvelle=1` ouvre l'éditeur
   * (le même que le bouton « Nouvelle écriture »), puis le paramètre est
   * consommé — recharger la page ne rouvre pas une saisie vide.
   */
  const { user } = useAuth();
  useIntention(
    "nouvelle",
    () => { setEditing(null); setEditorOpen(true); },
    hasPermission(user?.role, "accounting.create"),
  );

  const company = db.companies.find((c) => c.id === companyId);
  const postable = useMemo(() => db.accounts.filter((a) => a.postable).sort((a, b) => a.code.localeCompare(b.code)), [db.accounts]);
  // P115 — de la balance au grand livre : un seul lien, une seule écriture
  // d'URL (`?onglet=grand-livre&compte=401`), et le Retour revient à la balance.
  const ouvrirGrandLivre = useLienEcran(
    ONGLETS_IDS,
    ONGLET_DEFAUT,
    "compte",
    useMemo(() => postable.map((a) => a.code), [postable]),
    "",
  );
  // P131 — le retour : le grand livre revient à **sa** balance, sur la classe du
  // compte. `useLienEcran` n'écrit que la classe — `compte=401` est déjà dans
  // l'adresse et y reste, ce qui permet à la balance de surligner la ligne.
  const retourBalance = useLienEcran(
    ONGLETS_IDS,
    ONGLET_DEFAUT,
    "classe",
    ["", "1", "2", "3", "4", "5", "6", "7", "8", "9"],
    "",
  );
  const journals = db.journals.filter((j) => j.companyId === companyId);
  const entries = db.entries.filter((e) => e.companyId === companyId).sort((a, b) => +new Date(b.date) - +new Date(a.date));

  if (!company) {
    return <Page><EmptyState icon={<BookOpen />} title="Aucune entreprise sélectionnée" description="Sélectionnez une entreprise dans la barre supérieure." /></Page>;
  }

  return (
    <Page>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black tracking-tight text-slate-900">Comptabilité — {company.tradeName || company.name}</h2>
          <p className="text-sm text-slate-500">Référentiel SYSCOHADA révisé · Double partie · FCFA</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm"><Download size={15} /> Exporter</Button>
          <Button variant="outline" size="sm" onClick={() => setGuidedOpen(true)}><ArrowLeftRight size={15} /> Saisie guidée</Button>
          <Can permission="accounting.create">
            <Button size="sm" onClick={() => setEditorOpen(true)}><Plus size={15} /> Nouvelle écriture</Button>
          </Can>
        </div>
      </div>
      <div className="mb-6">
        {/* P68 — huit onglets ne se lisaient pas : trois groupes, mêmes identifiants. */}
        <GroupedTabs
          active={tab}
          onChange={choisirOnglet}
          groups={GROUPES_ONGLETS}
        />
      </div>
      {tab === "chart" && <ChartView accounts={db.accounts} onOpen={(c: string) => setInquiry({ code: c })} />}
      {tab === "tiers" && <TiersView companyId={company.id} paysDossier={paysDossierDe(company)} tiers={db.tiers.filter((t) => t.companyId === company.id)} entries={entries} journals={journals} onOpen={(code: string, tierId?: string) => setInquiry({ code, tierId })} />}
      {tab === "journals" && <JournalsView journals={journals} companyId={company.id} />}
      {tab === "entries" && (
        <div className="space-y-4">
        <NumberingCard entries={entries} journals={journals} />
        <PlacementCard entries={entries} fiscalYears={db.fiscalYears} periods={db.periods} />
        <EntriesView
          entries={entries}
          companyId={company.id}
          accounts={db.accounts}
          documents={db.documents.filter((d) => d.companyId === company.id)}
          onEdit={(e) => { setEditing(e); setEditorOpen(true); }}
          onAttachments={(e) => setAttachEntry(e)}
          onViewDoc={(d) => setViewerDoc(d)}
        />
        </div>
      )}
      {tab === "ledger" && (
        <LedgerView
          entries={entries}
          accounts={postable}
          onRetour={(code: string) => retourBalance("balance", classeDuCompte(code))}
          onOuvrirEcriture={(entryId: string) => {
            const e = entries.find((x) => x.id === entryId);
            if (e) { setEditing(e); setEditorOpen(true); }
          }}
        />
      )}
      {tab === "balance" && <BalanceView entries={entries} accounts={db.accounts} onOpen={(c: string) => setInquiry({ code: c })} onVoirGrandLivre={(code: string) => ouvrirGrandLivre("ledger", code)} />}
      {tab === "lettrage" && <LettrageView entries={entries} companyId={company.id} />}
      {tab === "cloture" && <ClosingView companyId={company.id} years={db.fiscalYears.filter((f) => f.companyId === company.id)} periods={db.periods.filter((p) => p.companyId === company.id)} entries={entries} />}
      <EntryEditor
        open={editorOpen}
        entry={editing}
        onClose={() => { setEditorOpen(false); setEditing(null); }}
        companyId={company.id}
        journals={journals}
        accounts={postable}
        tiers={db.tiers.filter((t) => t.companyId === company.id)}
      />
      <EntryAttachments entry={attachEntry} onClose={() => setAttachEntry(null)} />
      <AnimatePresence>{viewerDoc && <DocumentViewer doc={viewerDoc} onClose={() => setViewerDoc(null)} />}</AnimatePresence>
      <AccountInquiry open={!!inquiry} onClose={() => setInquiry(null)} accountCode={inquiry?.code} tierId={inquiry?.tierId} entries={entries} accounts={db.accounts} journals={journals} tiers={db.tiers.filter((t) => t.companyId === company.id)} companyName={company.name} />
      <GuidedSettlement open={guidedOpen} onClose={() => setGuidedOpen(false)} companyId={company.id} journals={journals} tiers={db.tiers.filter((t) => t.companyId === company.id)} />
    </Page>
  );
}

/* ---------------- Chart of accounts ---------------- */
function PlacementCard({ entries, fiscalYears, periods }: { entries: JournalEntry[]; fiscalYears: DBState["fiscalYears"]; periods: DBState["periods"] }) {
  const audit = useMemo(() => auditFiscalYearPlacement(entries, fiscalYears, periods), [entries, fiscalYears, periods]);
  if (audit.checked === 0) return null;
  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {audit.ok ? <Check size={16} className="text-emerald-700" /> : <AlertTriangle size={16} className="text-rose-700" />}
          <p className="text-sm font-bold text-slate-800">Rattachement à l'exercice</p>
          <Badge tone={audit.ok ? "emerald" : "rose"}>{audit.ok ? "Toutes les écritures sont dans leur exercice" : `${audit.anomalies.length} anomalie(s)`}</Badge>
        </div>
        <p className="text-xs text-slate-500">
          {audit.wrongFiscalYear} hors exercice · {audit.wrongPeriod} hors période · {audit.unassigned} non rattachée(s)
        </p>
      </div>
      <p className="mt-2 text-[11px] text-slate-500">
        Une écriture doit être rattachée à l'exercice et à la période qui contiennent sa date. Les écarts sont listés, jamais déplacés d'office : déplacer une écriture est un acte comptable.
      </p>
      {!audit.ok && (
        <div className="mt-2 space-y-1 text-xs text-rose-700">
          {audit.anomalies.slice(0, 5).map((a) => <p key={a.entryId}>{a.number} du {a.date} — {a.reason}</p>)}
        </div>
      )}
    </Card>
  );
}

function NumberingCard({ entries, journals }: { entries: JournalEntry[]; journals: Journal[] }) {
  const audit = useMemo(() => auditNumbering(entries, journals), [entries, journals]);
  const gapCount = audit.gaps.reduce((n, g) => n + g.missing.length, 0);
  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {audit.ok ? <Check size={16} className="text-emerald-700" /> : <AlertTriangle size={16} className="text-rose-700" />}
          <p className="text-sm font-bold text-slate-800">Numérotation des pièces</p>
          <Badge tone={audit.ok ? "emerald" : "rose"}>{audit.ok ? "Aucun doublon" : `${audit.duplicates.length} doublon(s)`}</Badge>
          {audit.malformed.length > 0 && <Badge tone="amber">{audit.malformed.length} illisible(s)</Badge>}
        </div>
        <p className="text-xs text-slate-500">
          {audit.checked} écriture(s) · {audit.counters.length} série(s) · {gapCount} trou(s) d'import
        </p>
      </div>
      <p className="mt-2 text-[11px] text-slate-500">
        Le prochain numéro reprend après le plus grand numéro existant de chaque journal, jamais après le nombre d'écritures : un numéro supprimé n'est plus recyclé.
      </p>
      {!audit.ok && (
        <div className="mt-2 space-y-1 text-xs text-rose-700">
          {audit.duplicates.slice(0, 3).map((d) => <p key={d.number}>Doublon {d.number} × {d.count}</p>)}
          {audit.malformed.slice(0, 3).map((m) => <p key={m}>Numéro illisible : {m}</p>)}
        </div>
      )}
    </Card>
  );
}

function ChartView({ accounts, onOpen }: { accounts: Account[]; onOpen?: (code: string) => void }) {
  // P141 — la recherche vit dans `?q=` : recharger ne la perd pas, et un lien
  // vers « les comptes 401 » se colle dans un courriel.
  const [q, setQ] = useRechercheUrl("q");
  const [openClass, setOpenClass] = useState<number | null>(1);
  const filtered = accounts.filter((a) => !q || a.code.includes(q) || a.label.toLowerCase().includes(q.toLowerCase()));
  const byClass = (c: number) => filtered.filter((a) => a.classNumber === c).sort((a, b) => a.code.localeCompare(b.code));
  // P126 — le parcours au clavier suit l'ordre **affiché** (classes ouvertes ou
  // toutes si une recherche est active), jamais les lignes repliées.
  const visibles = comptesAffiches(accounts, q ? null : openClass, q);
  const rang = new Map(visibles.map((a, i) => [a.code, i]));
  const [ligneFocus, setLigneFocus] = useState(0);
  const lignesRef = useRef<(HTMLTableRowElement | null)[]>([]);
  const parcourir = (e: React.KeyboardEvent<HTMLTableRowElement>, compte: Account) => {
    const geste = gesteTableau(e.key, e.target === e.currentTarget);
    if (geste === "laisser") return;
    const index = rang.get(compte.code) ?? -1;
    if (index < 0) return;
    e.preventDefault();
    if (geste === "ouvrir") {
      if (compte.postable && onOpen) onOpen(compte.code);
      return;
    }
    const suivant = prochainIndex(index, e.key, visibles.length);
    if (suivant < 0) return;
    setLigneFocus(suivant);
    lignesRef.current[suivant]?.focus();
  };
  const focusCourant = Math.min(ligneFocus, visibles.length - 1);
  /**
   * P142 — la sélection du plan comptable. Elle porte sur les comptes
   * **affichés** (`comptesAffiches`) : replier une classe ne coche rien et ne
   * décoche rien, mais l'export n'emporte que ce qui est visible (règle P123).
   */
  const [sel, setSel] = useState<Set<string>>(() => new Set());
  const codesAffiches = visibles.map((a) => a.code);
  const etatEntete = etatPage(sel, codesAffiches);
  const lignesExport = visibles.map((a) => ({
    code: a.code,
    label: a.label,
    classe: a.classNumber,
    sens: (a.normalBalance === "debit" ? "Débit" : "Crédit") as "Débit" | "Crédit",
    imputable: a.postable,
  }));
  const resumeSel = resumeSelectionComptes(sel, lignesExport, codesAffiches);
  // P147 — la palette apprend qu'une sélection existe, et de quoi elle est faite.
  usePublierSelection(codesAffiches.filter((c) => sel.has(c)), "comptes");
  const enteteSelRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (enteteSelRef.current) enteteSelRef.current.indeterminate = etatEntete === "partielle";
  }, [etatEntete]);
  useEffect(() => {
    if (sel.size === 0) return;
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") setSel(new Set()); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [sel.size]);
  const exporterSelection = () => {
    const lignes = lignesExport.filter((l) => sel.has(l.code));
    telechargerCsv(`plan_comptable_${lignes.length}_compte${lignes.length > 1 ? "s" : ""}.csv`, csvComptes(lignes));
  };
  return (
    <Card className="p-5">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative flex-1 max-w-xs">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <Input aria-label="Rechercher un compte" className="pl-9" placeholder="Rechercher un compte…" maxLength={TEXTE_MAX} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <label className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700">
          <input
            ref={enteteSelRef}
            type="checkbox"
            aria-label="Sélectionner tous les comptes affichés"
            checked={etatEntete === "toutes"}
            disabled={codesAffiches.length === 0}
            onChange={() => setSel(basculerPage(sel, codesAffiches))}
            className="h-4 w-4 rounded border-slate-300"
          />
          Comptes affichés
        </label>
        <Badge tone="indigo">{accounts.length} comptes</Badge>
      </div>
      {resumeSel.total > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-3 rounded-xl border border-indigo-200 bg-indigo-50/60 px-3 py-2 text-xs text-indigo-800">
          <span className="font-semibold">
            {resumeSel.total} compte{resumeSel.total > 1 ? "s" : ""} coché{resumeSel.total > 1 ? "s" : ""}
            {resumeSel.affiches !== resumeSel.total ? ` · ${resumeSel.affiches} affiché(s) seulement` : ""}
          </span>
          <span>{resumeSel.imputables} imputable{resumeSel.imputables > 1 ? "s" : ""} · {resumeSel.titres} titre{resumeSel.titres > 1 ? "s" : ""}</span>
          {resumeSel.classes.length > 0 && <span>classe{resumeSel.classes.length > 1 ? "s" : ""} {resumeSel.classes.join(", ")}</span>}
          <span className="ml-auto flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => setSel(new Set())}>Effacer</Button>
            <Button size="sm" onClick={exporterSelection} disabled={resumeSel.affiches === 0}>
              <Download size={14} /> Exporter la sélection
            </Button>
          </span>
        </div>
      )}
      <div className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-700 mb-4">
        <AlertTriangle size={14} className="mt-0.5 shrink-0" /> Plan comptable SYSCOHADA révisé (OHADA) — version de travail. À valider/compléter contre les textes officiels AUDCIF.
      </div>
      <div className="space-y-2">
        {[1, 2, 3, 4, 5, 6, 7, 8].map((c) => {
          const list = byClass(c);
          if (list.length === 0) return null;
          const isOpen = openClass === c || !!q;
          return (
            <div key={c} className="overflow-hidden rounded-xl border border-slate-100">
              <button onClick={() => setOpenClass(isOpen ? null : c)} className="flex w-full items-center justify-between bg-slate-50 px-4 py-3 text-left hover:bg-slate-100">
                <span className="flex items-center gap-3"><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 text-xs font-bold text-white">{c}</span><span className="font-bold text-slate-800">{CLASS_LABELS[c]}</span></span>
                <Badge tone="slate">{list.length}</Badge>
              </button>
              {isOpen && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} className="overflow-hidden">
                  <table className="w-full text-sm" aria-label={`Comptes de la classe ${c} — parcourez avec les flèches, ouvrez avec Entrée`}>
                    <thead><tr><th scope="col" className="sr-only">Sélection</th><th scope="col" className="sr-only">Compte</th><th scope="col" className="sr-only">Libellé</th><th scope="col" className="sr-only">Sens normal</th><th scope="col" className="sr-only">Imputable</th></tr></thead>
                    <tbody>
                      {list.map((a) => (
                        <tr key={a.code} ref={(el) => { const i = rang.get(a.code); if (i !== undefined) lignesRef.current[i] = el; }} tabIndex={(rang.get(a.code) ?? -1) === focusCourant ? 0 : -1} onFocus={() => { const i = rang.get(a.code); if (i !== undefined) setLigneFocus(i); }} onKeyDown={(e) => parcourir(e, a)} className={`border-t border-slate-50 ${a.postable ? "cursor-pointer hover:bg-indigo-50/40" : ""} focus:bg-indigo-50/60 focus:outline-none ${sel.has(a.code) ? "bg-indigo-50/30" : ""}`} onDoubleClick={a.postable && onOpen ? () => onOpen(a.code) : undefined} title={a.postable ? "Flèches pour parcourir, Entrée (ou double-clic) pour consulter le compte" : ""}>
                          <td className="w-10 px-2 py-2"><input type="checkbox" aria-label={`Sélectionner le compte ${a.code}`} checked={sel.has(a.code)} onChange={() => setSel(basculer(sel, a.code))} onClick={(e) => e.stopPropagation()} className="h-4 w-4 rounded border-slate-300" /></td>
                          <td className="w-24 px-4 py-2 font-mono font-semibold text-slate-700">{a.code}</td>
                          <td className="px-4 py-2 text-slate-700">{a.label}</td>
                          <td className="w-28 px-4 py-2 text-right"><Badge tone={a.normalBalance === "debit" ? "sky" : "emerald"}>{a.normalBalance === "debit" ? "Débit" : "Crédit"}</Badge></td>
                          <td className="w-28 px-4 py-2 text-right">{a.postable ? <Badge tone="indigo">Imputable</Badge> : <span className="text-xs text-slate-500">titre</span>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </motion.div>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

/* ---------------- Journals ---------------- */
function JournalsView({ journals, companyId }: { journals: Journal[]; companyId: string }) {
  const db = useDB();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ code: "", name: "", type: "misc" });
  // Types alignés sur journals.ts (18 types)
  const types: Record<string, string> = JOURNAL_TYPE_LABELS;
  const save = () => { if (form.code && form.name) { addJournal(companyId, form.code.toUpperCase(), form.name, form.type as Journal["type"]); setForm({ code: "", name: "", type: "misc" }); setOpen(false); } };
  return (
    <Card className="p-5">
      <SectionHeading title="Journaux" subtitle="Journaux comptables de l'entreprise" action={<Button size="sm" onClick={() => setOpen(true)}><Plus size={15} /> Journal</Button>} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {journals.map((j) => {
          const count = db.entries.filter((e) => e.journalId === j.id).length;
          return (
            <Card key={j.id} hover className="p-4">
              <div className="flex items-center justify-between"><Badge tone="indigo">{j.code}</Badge><span className="text-xs text-slate-500">{count} écriture(s)</span></div>
              <p className="mt-2 font-bold text-slate-800">{j.name}</p>
              <p className="text-xs text-slate-500">{types[j.type]}</p>
            </Card>
          );
        })}
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title="Nouveau journal">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Code" required><Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="VTE" /></Field>
            <Field label="Type"><Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>{Object.entries(types).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
          </div>
          <Field label="Libellé" required><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Journal des ventes" /></Field>
          <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setOpen(false)}>Annuler</Button><Button onClick={save}>Créer</Button></div>
        </div>
      </Modal>
    </Card>
  );
}

/* ---------------- Entries ---------------- */
/** Les statuts filtrables du journal ; `all` n'est pas écrit dans l'URL. */
const FILTRES_JOURNAL = ["all", "draft", "in_review", "validated", "rejected"];

function EntriesView({ entries, accounts, documents, companyId, onEdit, onAttachments, onViewDoc }: {
  entries: JournalEntry[];
  companyId: string;
  accounts: Account[];
  documents: DocumentItem[];
  onEdit: (e: JournalEntry) => void;
  onAttachments: (e: JournalEntry) => void;
  onViewDoc: (d: DocumentItem) => void;
}) {
  const db = useDB();
  // P104 — le filtre de statut est une adresse (`?statut=draft`) : il survit au
  // rechargement et se partage, comme l'onglet (P77) et le dossier de pièces (P103).
  const [filter, setFilter] = useFiltreUrl("statut", FILTRES_JOURNAL, "all");
  const [expanded, setExpanded] = useState<string | null>(null);
  // P41/P42 — import en lot : fichier ou collage, PRÉVISUALISATION avant écriture,
  // puis rapport. Rien n'entre dans le dossier sans avoir été annoncé.
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [importGrid, setImportGrid] = useState<unknown[][] | null>(null);
  const [importSource, setImportSource] = useState("");
  const [preview, setPreview] = useState<ReturnType<typeof parseEntriesGrid> | null>(null);
  const [report, setReport] = useState<{ ok: boolean; imported: number; refused: number; issues: { row: number; level: string; message: string }[]; error?: string } | null>(null);
  const scopedJournals = db.journals.filter((j) => j.companyId === companyId);
  const parseOptions = { accounts, journals: scopedJournals };
  const analyse = (grid: unknown[][] | null, text: string) => {
    const res = grid ? parseEntriesGrid(grid, parseOptions) : parseEntriesDelimited(text, parseOptions);
    setPreview(res);
    setReport(null);
    return res;
  };
  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setReport(null);
    setImportText("");
    setImportGrid(null);
    setPreview(null);
    setImportSource(file.name);
    const lower = file.name.toLowerCase();
    if (lower.endsWith(".csv") || lower.endsWith(".txt") || lower.endsWith(".tsv")) {
      const text = await file.text();
      setImportText(text);
      analyse(null, text);
      return;
    }
    const wb = await readWorkbookGrid(file);
    if (!wb.ok) { toastError(wb.error ?? "Classeur illisible."); return; }
    setImportGrid(wb.grid);
    analyse(wb.grid, "");
  };
  const resetImport = () => { setImportText(""); setImportGrid(null); setImportSource(""); setPreview(null); setReport(null); };
  const runImport = () => {
    if (!importGrid && !importText.trim()) return;
    const r = importEntries(companyId, importGrid ?? importText);
    setReport(r);
    if (r.ok) toast(`${r.imported} pièce(s) importée(s) en brouillon${r.refused ? `, ${r.refused} refusée(s)` : ""}.`);
    else toastError(r.error ?? "Import refusé.");
  };
  const filtered = entries.filter((e) => filter === "all" || e.status === filter);
  // P30 — tri au clavier, état annoncé (`aria-sort`), ordre d'origine restaurable.
  const [sort, setSort] = useState<SortState>(null);
  const sorted = sortRows(filtered, sort, (e, key) => {
    switch (key) {
      case "number": return e.number;
      case "date": return e.date;
      case "label": return e.label;
      case "amount": return entryTotals(e.lines).debit;
      case "status": return e.status;
      default: return "";
    }
  });
  /**
   * P96 — la sélection de lignes. Elle porte sur les écritures **affichées** :
   * filtrer ou trier ne sélectionne rien à la place de l'utilisateur, et une
   * ligne sortie de la vue n'est jamais traitée à l'aveugle.
   */
  const [sel, setSel] = useState<Set<string>>(() => new Set());
  const idsAffiches = sorted.map((e) => e.id);
  const etatCaseEntete = etatPage(sel, idsAffiches);
  const resume = resumeSelection(sel, sorted.map((e) => ({ id: e.id, status: e.status, debit: entryTotals(e.lines).debit })), idsAffiches);
  const enteteRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    // La case d'en-tête dit « partielle » quand une partie seulement est cochée.
    if (enteteRef.current) enteteRef.current.indeterminate = etatCaseEntete === "partielle";
  }, [etatCaseEntete]);
  useEffect(() => {
    // P96 — Échap efface la sélection, comme il ferme les surfaces de la P94.
    if (sel.size === 0) return;
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") setSel(new Set()); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [sel.size]);

  /**
   * Action en lot : le même moteur que le bouton de ligne (`setEntryStatus`),
   * donc les mêmes refus (période close, politique tiers) — et des refus nommés.
   */
  const traiterSelection = (cible: "validated" | "rejected") => {
    const ids = selectionnables(sel, idsAffiches);
    if (ids.length === 0) return;
    const { traitees, refus } = traiterEnLot(ids, (id) => setEntryStatus(id, cible));
    const nommer = (id: string) => sorted.find((e) => e.id === id)?.number ?? id;
    setSel(retirerDeLaSelection(sel, traitees));
    const phrase = phraseResultat(cible === "validated" ? "validée(s)" : "rejetée(s)", traitees.length, refus, nommer);
    if (refus.length === 0) toastSuccess(phrase);
    else toastError(phrase);
  };

  /**
   * P97 — la sélection est **publiée** pour la palette, mais seulement ce que
   * l'écran affiche, et seulement tant qu'il est à l'écran : en sortant, il
   * l'efface (une sélection fantôme ne se valide pas depuis une autre page).
   */
  usePublierSelection(selectionnables(sel, idsAffiches), "ecritures");

  const journalName = (id: string) => db.journals.find((j) => j.id === id)?.code || "—";
  /** Pièces jointes d'une écriture (résolues depuis les métadonnées). */
  const docsOf = (e: JournalEntry) =>
    e.attachmentDocIds.map((id) => documents.find((d) => d.id === id)).filter((d): d is DocumentItem => Boolean(d));

  return (
    <Card className="p-5">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {FILTRES_JOURNAL.map((s) => (
          <button key={s} onClick={() => setFilter(s)} className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${filter === s ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-600"}`}>{s === "all" ? "Toutes" : s === "draft" ? "Brouillons" : s === "validated" ? "Validées" : s === "rejected" ? "Rejetées" : "En revue"}</button>
        ))}
        <Button size="sm" variant="outline" className="ml-auto" onClick={() => { resetImport(); setImportOpen(true); }}><Upload size={14} /> Importer</Button>
      </div>
      <Modal open={importOpen} onClose={() => setImportOpen(false)} title="Importer des écritures" size="lg">
        <p className="mb-3 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">
          Un fichier <b>.csv</b>, <b>.txt</b> ou <b>.xlsx</b> (première feuille), ou un collage. Une ligne = une ligne d'écriture ;
          colonnes : <b>Date</b> · <b>Pièce</b> · <b>Journal</b> · <b>Compte</b> · <b>Libellé</b> · <b>Débit</b> · <b>Crédit</b>.
          Les pièces déséquilibrées, hors exercice ou portant un compte inconnu sont <b>refusées et expliquées</b> ; les pièces acceptées arrivent en <b>brouillon</b>.
        </p>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
            <Upload size={14} /> Choisir un fichier
            <input type="file" accept=".csv,.txt,.tsv,.xlsx" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} />
          </label>
          {importSource && <Badge tone="indigo">{importSource}{importGrid ? ` · ${importGrid.length} lignes` : ""}</Badge>}
          <Button size="sm" variant="outline" disabled={!importText.trim()} onClick={() => { setImportGrid(null); analyse(null, importText); }}>Analyser le collage</Button>
        </div>
        <Textarea aria-label="Écritures à importer" rows={6} value={importText} onChange={(e) => { setImportText(e.target.value); setImportGrid(null); setPreview(null); setReport(null); }} placeholder={"Date;Pièce;Journal;Compte;Libellé;Débit;Crédit\n05/01/2026;IMP-001;VTE;4111;Facture client;1180000;\n05/01/2026;IMP-001;VTE;7061;Prestation;;1000000\n05/01/2026;IMP-001;VTE;4431;TVA 18 %;;180000"} />
        {preview && (
          <div className="mt-3 rounded-xl border border-slate-100 p-3">
            <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Prévisualisation — rien n'est encore écrit</p>
            {preview.entries.length === 0 ? (
              <p className="text-xs text-rose-700">Aucune pièce importable.</p>
            ) : (
              <div className="max-h-40 overflow-y-auto">
                <table className="w-full text-xs" aria-label="Aperçu des écritures importées">
                  <thead><tr className="text-left text-slate-500"><th scope="col" className="py-1">Pièce</th><th scope="col" className="py-1">Date</th><th scope="col" className="py-1">Journal</th><th scope="col" className="py-1 text-right">Lignes</th><th scope="col" className="py-1 text-right">Débit</th><th scope="col" className="py-1 text-right">Crédit</th><th scope="col" className="py-1 text-right">Écart</th></tr></thead>
                  <tbody>{preview.entries.map((e) => {
                    const d = e.lines.reduce((s, l) => s + l.debit, 0);
                    const c = e.lines.reduce((s, l) => s + l.credit, 0);
                    return <tr key={`${e.date}-${e.piece}`} className="border-t border-slate-50"><td className="py-1 font-mono">{e.piece}</td><td className="py-1">{e.date}</td><td className="py-1">{e.journal || "—"}</td><td className="py-1 text-right tabular-nums">{e.lines.length}</td><td className="py-1 text-right tabular-nums">{fcfa(d)}</td><td className="py-1 text-right tabular-nums">{fcfa(c)}</td><td className={`py-1 text-right tabular-nums ${d === c ? "text-emerald-700" : "text-rose-700"}`}>{fcfa(d - c)}</td></tr>;
                  })}</tbody>
                </table>
              </div>
            )}
            <p className="mt-2 text-xs text-slate-600">{preview.entries.length} pièce(s) prête(s) · total débit {fcfa(preview.totals.debit)} · total crédit {fcfa(preview.totals.credit)} · {preview.issues.filter((i) => i.level === "error").length} erreur(s), {preview.issues.filter((i) => i.level === "warning").length} avertissement(s)</p>
            {preview.issues.length > 0 && <ul className="mt-1 max-h-28 list-disc overflow-y-auto pl-4 text-xs">{preview.issues.slice(0, 10).map((i, k) => <li key={k} className={i.level === "warning" ? "text-amber-800" : "text-rose-700"}>ligne {i.row > 0 ? i.row : "—"} : {i.message}</li>)}</ul>}
          </div>
        )}
        {report && (
          <div className={`mt-3 rounded-xl px-3 py-2 text-xs ${report.ok ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-700"}`}>
            <p className="font-semibold">{report.ok ? `${report.imported} pièce(s) importée(s) en brouillon` : report.error}{report.ok && report.refused > 0 ? ` · ${report.refused} refusée(s)` : ""}</p>
            {report.issues.length > 0 && <ul className="mt-1 list-disc pl-4">{report.issues.slice(0, 8).map((i, k) => <li key={k} className={i.level === "warning" ? "text-amber-800" : ""}>ligne {i.row > 0 ? i.row : "—"} : {i.message}</li>)}</ul>}
          </div>
        )}
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setImportOpen(false)}>Fermer</Button>
          <Button onClick={runImport} disabled={!preview?.ok || !preview.entries.length}>Importer {preview?.entries.length ?? 0} pièce(s)</Button>
        </div>
      </Modal>
      {resume.total > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-3 rounded-xl border border-indigo-100 bg-indigo-50/50 px-3 py-2" aria-live="polite">
          <p className="text-sm font-semibold text-indigo-900">
            {resume.total} écriture{resume.total > 1 ? "s" : ""} sélectionnée{resume.total > 1 ? "s" : ""} · {fcfa(resume.debit)}
          </p>
          <p className="text-xs text-indigo-700">
            {resume.brouillons} brouillon(s) · {resume.validees} validée(s) · {resume.rejetees} rejetée(s)
            {resume.autres > 0 ? ` · ${resume.autres} autre(s)` : ""}
          </p>
          <div className="ml-auto flex items-center gap-2">
            <Can permission="accounting.validate">
              <Button size="sm" onClick={() => traiterSelection("validated")} disabled={resume.brouillons === 0}><Check size={14} /> Valider</Button>
            </Can>
            <Can permission="accounting.validate">
              <Button size="sm" variant="outline" onClick={() => traiterSelection("rejected")} disabled={resume.brouillons === 0}><X size={14} /> Rejeter</Button>
            </Can>
            <Button size="sm" variant="ghost" onClick={() => setSel(new Set())}>Tout désélectionner</Button>
          </div>
        </div>
      )}
      {filtered.length === 0 ? <EmptyState
        icon={<FileText />}
        title="Aucune écriture"
        description="Créez votre première écriture comptable."
        next={missingFor("ecritures", db, companyId) ?? undefined}
      /> : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm" aria-label="Journal — écritures affichées">
            <thead><tr className="border-b border-slate-100 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <th scope="col" className="px-3 py-2">
                <input
                  ref={enteteRef}
                  type="checkbox"
                  aria-label={`Sélectionner les ${idsAffiches.length} écritures affichées`}
                  checked={etatCaseEntete === "toutes"}
                  onChange={() => setSel(basculerPage(sel, idsAffiches))}
                  className="h-4 w-4 rounded"
                />
              </th>
              <SortableTh label="N°" sortKey="number" state={sort} onToggle={setSort} />
              <SortableTh label="Date" sortKey="date" state={sort} onToggle={setSort} />
              <th scope="col" className="px-3 py-2">Jnl</th>
              <SortableTh label="Libellé" sortKey="label" state={sort} onToggle={setSort} />
              <SortableTh label="Montant" sortKey="amount" state={sort} onToggle={setSort} align="right" />
              <th scope="col" className="px-3 py-2">Pièces</th>
              <SortableTh label="Statut" sortKey="status" state={sort} onToggle={setSort} />
              <th scope="col" className="px-3 py-2 text-right">Actions</th>
            </tr></thead>
            <tbody>
              {sorted.map((e) => {
                const t = entryTotals(e.lines);
                const isExp = expanded === e.id;
                return (
                  <Fragment key={e.id}>
                    <tr className="border-b border-slate-50 hover:bg-slate-50/60">
                      <td className="px-3 py-2.5">
                        <input
                          type="checkbox"
                          aria-label={`Sélectionner l'écriture ${e.number}`}
                          checked={sel.has(e.id)}
                          onChange={() => setSel(basculer(sel, e.id))}
                          className="h-4 w-4 rounded"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        {/* P94 — le détail s'ouvre par un bouton (Entrée, Espace), pas
                            seulement par trois zones cliquables muettes. */}
                        <button
                          onClick={() => setExpanded(isExp ? null : e.id)}
                          aria-expanded={isExp}
                          className="cursor-pointer rounded font-mono font-semibold text-slate-700 ring-indigo-500 focus-visible:outline-none focus-visible:ring-2"
                        >
                          {e.number}
                        </button>
                      </td>
                      <td className="px-3 py-2.5 text-slate-500">{formatDate(e.date)}</td>
                      <td className="px-3 py-2.5"><Badge tone="slate">{journalName(e.journalId)}</Badge></td>
                      <td className="px-3 py-2.5 text-slate-700">{e.label}</td>
                      <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-slate-800">{fcfa(t.debit)}</td>
                      <td className="px-3 py-2.5">
                        <AttachmentCount count={docsOf(e).length} onClick={() => onAttachments(e)} />
                      </td>
                      <td className="px-3 py-2.5"><StatusBadge status={e.status} /></td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center justify-end gap-1">
                          <button onClick={() => setExpanded(isExp ? null : e.id)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700" title="Détails"><Eye size={15} /></button>
                          <button onClick={() => onAttachments(e)} title="Pièces jointes" className="rounded-lg p-1.5 text-indigo-600 hover:bg-indigo-50"><Paperclip size={15} /></button>
                          <button onClick={() => onEdit(e)} title="Modifier l'écriture" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600"><Pencil size={15} /></button>
                          {/* M2 — actions sensibles réservées aux rôles autorisés */}
                          {e.status === "draft" && <Can permission="accounting.validate"><button onClick={() => { const r = setEntryStatus(e.id, "validated"); if (!r.ok) toastError(r.error!); }} title="Valider" className="rounded-lg p-1.5 text-emerald-700 hover:bg-emerald-50"><Check size={15} /></button></Can>}
                          {e.status === "draft" && <Can permission="accounting.validate"><button onClick={() => { const r = setEntryStatus(e.id, "rejected"); if (!r.ok) toastError(r.error!); }} title="Rejeter" className="rounded-lg p-1.5 text-rose-700 hover:bg-rose-50"><X size={15} /></button></Can>}
                          {e.status === "validated" && <Can permission="accounting.validate"><button onClick={() => { const r = counterEntry(e.id); if (r.ok) toastSuccess(`Contrepassation de ${e.number} créée.`); else toastError(r.error!); }} title="Contrepasser" className="rounded-lg p-1.5 text-amber-700 hover:bg-amber-50"><RotateCcw size={15} /></button></Can>}
                        </div>
                      </td>
                    </tr>
                    {isExp && (
                      <tr className="bg-slate-50/40">
                        <td colSpan={9} className="px-3 py-3">
                          {docsOf(e).length > 0 && (
                            <div className="mb-3 rounded-lg border border-indigo-100 bg-indigo-50/40 p-3">
                              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-indigo-600">Pièces jointes ({docsOf(e).length})</p>
                              <div className="flex flex-wrap gap-2">
                                {docsOf(e).map((d) => (
                                  <button key={d.id} onClick={() => onViewDoc(d)} className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-50">
                                    <Paperclip size={12} /> {d.name.slice(0, 30)}
                                    {d.extraction?.readable === false && <span className="text-rose-700">· illisible</span>}
                                    {d.extraction?.readable && <span className="text-emerald-700">· lu</span>}
                                  </button>
                                ))}
                              </div>
                              <button onClick={() => onAttachments(e)} className="mt-2 text-xs font-semibold text-indigo-600 hover:text-indigo-700">
                                Gérer les pièces jointes →
                              </button>
                            </div>
                          )}
                          <div className="overflow-hidden rounded-lg border border-slate-100 bg-white">
                            <table className="w-full text-xs" aria-label="Écritures à contre-passer">
                              <thead><tr className="bg-slate-50 text-slate-500"><th scope="col" className="px-3 py-1.5 text-left">Compte</th><th scope="col" className="px-3 py-1.5 text-left">Libellé</th><th scope="col" className="px-3 py-1.5 text-right">Débit</th><th scope="col" className="px-3 py-1.5 text-right">Crédit</th></tr></thead>
                              <tbody>
                                {e.lines.map((l) => {
                                  const acc = accounts.find((a) => a.code === l.accountId);
                                  return <tr key={l.id} className="border-t border-slate-50"><td className="px-3 py-1.5 font-mono text-slate-600">{l.accountId}</td><td className="px-3 py-1.5 text-slate-600">{l.label} <span className="text-slate-500">· {acc?.label}</span></td><td className="px-3 py-1.5 text-right tabular-nums">{l.debit ? fcfa(l.debit) : "—"}</td><td className="px-3 py-1.5 text-right tabular-nums">{l.credit ? fcfa(l.credit) : "—"}</td></tr>;
                                })}
                                <tr className="border-t-2 border-slate-200 font-bold text-slate-800"><td className="px-3 py-1.5" colSpan={2}>Totaux</td><td className="px-3 py-1.5 text-right tabular-nums">{fcfa(t.debit)}</td><td className="px-3 py-1.5 text-right tabular-nums">{fcfa(t.credit)}</td></tr>
                              </tbody>
                            </table>
                          </div>
                          <p className={`mt-2 text-xs font-semibold ${t.balanced ? "text-emerald-700" : "text-rose-700"}`}>{t.balanced ? "✓ Écriture équilibrée (débit = crédit)" : `✗ Déséquilibrée : écart ${fcfa(Math.abs(t.diff))}`}</p>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

/* ---------------- Clôture des périodes ---------------- */
function ClosingView({ companyId, years, periods, entries }: { companyId: string; years: DBState["fiscalYears"]; periods: AccountingPeriod[]; entries: JournalEntry[] }) {
  const sorted = [...periods].sort((a, b) => a.year - b.year || a.month - b.month);
  // P28 — le dossier s'arrêtait au dernier exercice créé : au 1er janvier suivant,
  // aucune saisie n'était plus possible et rien ne permettait d'ouvrir l'exercice.
  const lastYear = years.reduce((max, y) => Math.max(max, Number(y.startDate.slice(0, 4)) || 0), 0);
  const nextYear = years.length === 0 ? new Date().getFullYear() : lastYear + 1;
  const nextMissing = !years.some((y) => y.startDate.startsWith(String(nextYear)));
  return (
    <Card className="p-5">
      <SectionHeading title="Clôture des périodes" subtitle="Workflow Sage : clôturer un mois bloque la saisie jusqu'à réouverture." />
      {nextMissing && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-indigo-50 px-3 py-2 text-xs text-indigo-800">
          <span>L'exercice {nextYear} n'est pas ouvert : aucune écriture datée de {nextYear} ne pourra être enregistrée, et l'onglet Clôture restera vide pour cette année.</span>
          <Button size="sm" onClick={() => {
            const r = ensureFiscalYear(companyId, nextYear);
            if (!r.ok) toast(r.error);
            else toast(`Exercice ${nextYear} ouvert`, "12 périodes créées, saisie possible dès maintenant.", "success");
          }}>Ouvrir l'exercice {nextYear}</Button>
        </div>
      )}
      <div className="mb-4 flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-700"><AlertTriangle size={14} className="mt-0.5 shrink-0" /> Une période clôturée interdit toute saisie ou validation sur ce mois.</div>
      <ExerciceCloture years={years} periods={periods} entries={entries} />
      <div className="overflow-x-auto"><table className="w-full text-sm" aria-label="Périodes comptables de l'exercice">
        <thead><tr className="border-b border-slate-100 text-left text-xs font-semibold uppercase text-slate-500"><th scope="col" className="px-3 py-2">Période</th><th scope="col" className="px-3 py-2 text-right">Écritures</th><th scope="col" className="px-3 py-2">Statut</th><th scope="col" className="px-3 py-2 text-right">Action</th></tr></thead>
        <tbody>{sorted.map((p) => { const cnt = entries.filter((e) => e.periodId === p.id).length; return (
          <tr key={p.id} className="border-b border-slate-50"><td className="px-3 py-2.5 font-medium text-slate-800">{p.label}</td><td className="px-3 py-2.5 text-right tabular-nums text-slate-500">{cnt}</td>
            <td className="px-3 py-2.5">{p.status === "closed" ? <Badge tone="rose"><Lock size={11} /> Clôturée</Badge> : <Badge tone="emerald"><Unlock size={11} /> Ouverte</Badge>}</td>
            <td className="px-3 py-2.5 text-right">{p.status === "closed" ? <Button size="sm" variant="outline" onClick={() => reopenPeriod(p.id)}>Réouvrir</Button> : <Button size="sm" onClick={() => { const r = closePeriod(p.id); if (r.ok) toastSuccess(`${p.label} clôturée.`); else toastError(r.error!); }}>Clôturer</Button>}</td></tr>
        ); })}</tbody>
      </table></div>
    </Card>
  );
}

/* ---------------- Clôture de l'exercice (P65) ---------------- */
function ExerciceCloture({ years, periods, entries }: { years: DBState["fiscalYears"]; periods: AccountingPeriod[]; entries: JournalEntry[] }) {
  const db = useDB();
  if (years.length === 0) return null;
  return (
    <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-4">
      <SectionHeading title="Clôture de l'exercice" subtitle="Douze périodes closes ne valent pas un exercice clos : ici on se prononce sur le dossier." />
      <div className="space-y-3">
        {[...years].sort((a, b) => a.startDate.localeCompare(b.startDate)).reverse().map((fy) => {
          const controle = controlerClotureExercice({ exercice: fy, periodes: periods, entries, declarations: db.taxDeclarations });
          return (
            <div key={fy.id} className="rounded-xl border border-slate-100 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-slate-800">Exercice {fy.label}</span>
                  <span className="text-xs text-slate-500">{formatDate(fy.startDate)} → {formatDate(fy.endDate)}</span>
                  {fy.status === "closed" ? <Badge tone="rose"><Lock size={11} /> Clos</Badge> : <Badge tone="emerald"><Unlock size={11} /> Ouvert</Badge>}
                </div>
                {fy.status === "closed" ? (
                  <Button size="sm" variant="outline" onClick={() => {
                    const r = reopenFiscalYear(fy.id);
                    if (r.ok) toastSuccess(`Exercice ${fy.label} rouvert.`, "Les périodes conservent leur statut : réouvrez celles à corriger.");
                    else toastError(r.error!);
                  }}>Réouvrir l'exercice</Button>
                ) : (
                  <Button size="sm" disabled={!controle.ok} onClick={() => {
                    const r = closeFiscalYear(fy.id);
                    if (!r.ok) { toastError(r.error!); return; }
                    toastSuccess(`Exercice ${fy.label} clos.`, r.avertissements?.length ? r.avertissements.join(" ") : `${controle.ecritures} écriture(s), ${controle.periodesOuvertes.length + 0} période(s) ouverte(s).`);
                  }}>Clôturer l'exercice</Button>
                )}
              </div>
              {fy.status !== "closed" && controle.blocages.length > 0 && (
                <ul className="mt-2 space-y-1">
                  {controle.blocages.map((b, i) => (
                    <li key={i} className="flex items-start gap-2 text-xs text-rose-700"><AlertTriangle size={13} className="mt-0.5 shrink-0" /> <span>{b}</span></li>
                  ))}
                </ul>
              )}
              {controle.avertissements.length > 0 && (
                <ul className="mt-2 space-y-1">
                  {controle.avertissements.map((a, i) => (
                    <li key={i} className="flex items-start gap-2 text-xs text-amber-700"><Info size={13} className="mt-0.5 shrink-0" /> <span>{a}</span></li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------- Saisie guidée de règlement ---------------- */
function GuidedSettlement({ open, onClose, companyId, journals, tiers }: { open: boolean; onClose: () => void; companyId: string; journals: Journal[]; tiers: ThirdParty[] }) {
  const [kind, setKind] = useState<"receipt" | "payment">("payment");
  const [form, setForm] = useState({ tierId: "", amount: "", date: new Date().toISOString().slice(0, 10), journalId: "", reference: "" });
  const bankJournals = journals.filter((j) => j.type === "bank" || j.type === "cash");
  useEffect(() => { if (open) setForm((f) => ({ ...f, journalId: bankJournals[0]?.id || "", tierId: "", amount: "", reference: "" })); /* eslint-disable-next-line */ }, [open]);
  const tierList = tiers.filter((t) => (kind === "receipt" ? t.type === "customer" : t.type === "supplier"));
  const submit = () => {
    const res = guidedSettlement(companyId, { kind, tierId: form.tierId, amount: parseFcfa(form.amount), date: form.date, journalId: form.journalId, reference: form.reference });
    if (!res.ok) { toast(res.error); return; }
    onClose();
  };
  return (
    <Modal open={open} onClose={onClose} title="Saisie guidée de règlement">
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
          {([["payment", "Règlement fournisseur"], ["receipt", "Encaissement client"]] as const).map(([k, l]) => (
            <button key={k} onClick={() => setKind(k)} className={`relative rounded-lg py-2 text-sm font-semibold ${kind === k ? "text-indigo-700" : "text-slate-500"}`}>{kind === k && <motion.span layoutId="gs-tab" className="absolute inset-0 rounded-lg bg-white shadow-sm" />}<span className="relative z-10">{l}</span></button>
          ))}
        </div>
        <Field label="Tiers"><Select value={form.tierId} onChange={(e) => setForm({ ...form, tierId: e.target.value })}><option value="">—</option>{tierList.map((t) => <option key={t.id} value={t.id}>{t.code} · {t.name}</option>)}</Select></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Montant (FCFA)" required><Input value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} inputMode="numeric" /></Field>
          <Field label="Date"><Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Journal (banque/caisse)"><Select value={form.journalId} onChange={(e) => setForm({ ...form, journalId: e.target.value })}>{bankJournals.map((j) => <option key={j.id} value={j.id}>{j.code} · {j.name}</option>)}</Select></Field>
          <Field label="Référence"><Input value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} placeholder="CHQ-001" /></Field>
        </div>
        <div className="rounded-xl bg-indigo-50 px-3 py-2 text-xs text-indigo-700">Comptabilisation : {kind === "receipt" ? "Débit 521 Banque / Crédit 411 Client" : "Débit 401 Fournisseur / Crédit 521 Banque"} + lettrage automatique du tiers.</div>
        <div className="flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Annuler</Button><Button onClick={submit}>Comptabiliser & lettrer</Button></div>
      </div>
    </Modal>
  );
}

/* ---------------- Lettrage ---------------- */
function LettrageView({ entries, companyId }: { entries: JournalEntry[]; companyId: string }) {
  const db = useDB();
  // P183 — le code ouvert en historique (un seul à la fois), et les historiques
  // calculés une fois pour tous les codes affichés.
  const [historique, setHistorique] = useState<string | null>(null);
  const historiques = useMemo(() => historiqueParCode(db.auditLogs), [db.auditLogs]);
  const evenements = (code: string) => historiques.get(code) ?? [];
  const [acc, setAcc] = useState("4111");
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [letter, setLetter] = useState("");
  const rows: { entry: JournalEntry; line: JournalEntryLine }[] = [];
  for (const e of entries) { if (e.status !== "validated") continue; for (const l of e.lines) if (l.accountId === acc) rows.push({ entry: e, line: l }); }
  const unlettered = rows.filter((r) => !r.line.letter);
  const lettered = rows.filter((r) => r.line.letter);
  const letterGroups = [...new Set(lettered.map((r) => r.line.letter))];
  const k = (entryId: string, lineId: string) => `${entryId}|${lineId}`;
  const toggle = (key: string) => setSel((p) => { const n = new Set(p); if (n.has(key)) n.delete(key); else n.add(key); return n; });
  const selRows = unlettered.filter((r) => sel.has(k(r.entry.id, r.line.id)));
  const selDebit = selRows.reduce((s, r) => s + r.line.debit, 0);
  const selCredit = selRows.reduce((s, r) => s + r.line.credit, 0);
  const ecart = selDebit - selCredit;
  /**
   * P150 — le lettrage partiel se **déclare**. Tant que la case n'est pas
   * cochée, l'écart doit être nul (règle de la P96) ; cochée, le côté le plus
   * petit part en entier et l'autre du plus ancien au plus récent, et le reste
   * est annoncé avant le clic.
   */
  const [partiel, setPartiel] = useState(false);
  const repartition = partiel ? repartirLettrage(selRows.map((r) => ({ ref: r.line.id, date: r.entry.date, montant: r.line.debit - r.line.credit }))) : null;
  const peutLettrer = sel.size >= 2 && letter !== "" && (ecart === 0 || (partiel && (repartition?.allocations.length ?? 0) > 0));
  const doLetter = () => {
    // Le montant déclaré ne vaut que pour un lettrage partiel : à écart nul, la
    // ligne est lettrée en entier, comme avant.
    const montants = new Map((repartition?.allocations ?? []).map((a) => [a.ref, a.lettre]));
    const targets = [...sel].map((x) => {
      const [entryId, lineId] = x.split("|");
      return { entryId, lineId, montant: partiel ? montants.get(lineId) : undefined };
    });
    const r = letterLines(targets, letter.toUpperCase() || "A");
    if (!r.ok) { toastError(r.error!); return; }
    setSel(new Set()); setLetter(""); setPartiel(false);
  };
  /**
   * P176 — le délettrage demande son **motif** : le geste retire un état
   * comptable, il doit dire pourquoi. La fenêtre porte le code concerné et le
   * nombre de lignes qu'il emporte.
   */
  const [delettrage, setDelettrage] = useState<{ code: string; motif: string } | null>(null);
  // P186 — retirer un montant d'un lettrage, sans emporter tout le code.
  // P191 — le montant proposé est celui que la ligne porte, et la borne est dite.
  const [retraitPartiel, setRetraitPartiel] = useState<{ entryId: string; lineId: string; code: string; montant: string; motif: string; lettre: number } | null>(null);
  const doRetraitPartiel = () => {
    if (!retraitPartiel) return;
    const r = unletterMontant(retraitPartiel.entryId, retraitPartiel.lineId, Number(retraitPartiel.montant.replace(",", ".")), retraitPartiel.motif);
    if (!r.ok) { toastError(r.error!); return; }
    toastSuccess("Montant retiré du lettrage (tracé dans l'audit).");
    setRetraitPartiel(null);
  };
  const unletter = (code: string, motif: string) => {
    const targets = lettered.filter((r) => r.line.letter === code).map((r) => ({ entryId: r.entry.id, lineId: r.line.id }));
    const r = unletterLines(targets, motif);
    if (!r.ok) toastError(r.error!);
    else setDelettrage(null);
  };
  const solde = unlettered.reduce((s, r) => s + r.line.debit - r.line.credit, 0);
  return (
    <Card className="p-5">
      <SectionHeading title="Lettrage des comptes de tiers" subtitle="Apparier débit et crédit (clients 411 / fournisseurs 401) — l'écart de lettrage doit être nul." action={<Button size="sm" variant="outline" onClick={() => {
            const r = autoLetter(companyId, acc);
            const ecartees = r.ignores ? ` ${r.ignores} ligne(s) de période clôturée écartée(s).` : "";
            toast(r.lettered ? `${r.lettered} ligne(s) lettrée(s) automatiquement.${ecartees}` : `Aucun appariement trouvé.${ecartees}`, r.lettered ? "success" : "warning");
          }}><Wand2 size={14} /> Lettrage auto</Button>} />
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <Field label="Compte de tiers"><Select value={acc} onChange={(e) => { setAcc(e.target.value); setSel(new Set()); }} className="w-56"><option value="4111">4111 — Clients</option><option value="4011">4011 — Fournisseurs</option></Select></Field>
        <div className="rounded-xl bg-slate-50 px-4 py-2 text-sm"><span className="text-slate-500">Solde non lettré : </span><span className={`font-bold tabular-nums ${solde === 0 ? "text-emerald-700" : "text-rose-700"}`}>{fcfa(solde)}</span></div>
      </div>
      {unlettered.length === 0 ? <EmptyState icon={<Link2 />} title="Tout est lettré sur ce compte 🎉" /> : (
        <div className="overflow-x-auto"><table className="w-full text-sm" aria-label="Lignes lettrables du compte">
          <thead><tr className="border-b border-slate-100 text-left text-xs font-semibold uppercase text-slate-500"><th scope="col" className="px-2 py-2 w-8"></th><th scope="col" className="px-2 py-2">Date</th><th scope="col" className="px-2 py-2">N°</th><th scope="col" className="px-2 py-2">Libellé</th><th scope="col" className="px-2 py-2 text-right">Débit</th><th scope="col" className="px-2 py-2 text-right">Crédit</th></tr></thead>
          <tbody>{unlettered.map((r) => (
            <tr key={r.line.id} className={`border-b border-slate-50 ${sel.has(k(r.entry.id, r.line.id)) ? "bg-indigo-50/50" : ""}`}>
              <td className="px-2 py-2"><input aria-label={`Sélectionner la ligne ${r.entry.number}`} type="checkbox" checked={sel.has(k(r.entry.id, r.line.id))} onChange={() => toggle(k(r.entry.id, r.line.id))} className="h-4 w-4 rounded" /></td>
              <td className="px-2 py-2 text-slate-500">{formatDate(r.entry.date)}</td>
              <td className="px-2 py-2 font-mono text-slate-600">{r.entry.number}</td>
              <td className="px-2 py-2 text-slate-700">{r.line.label}</td>
              <td className="px-2 py-2 text-right tabular-nums">{r.line.debit ? fcfa(r.line.debit) : "—"}</td>
              <td className="px-2 py-2 text-right tabular-nums">{r.line.credit ? fcfa(r.line.credit) : "—"}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-slate-50 p-3">
        <Input aria-label="Code de lettrage" value={letter} onChange={(e) => setLetter(e.target.value)} placeholder="Code (ex. A)" className="h-9 w-32" />
        <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
          <input type="checkbox" aria-label="Lettrer partiellement (le reste reste ouvert)" checked={partiel} onChange={(e) => setPartiel(e.target.checked)} className="h-4 w-4 rounded border-slate-300" />
          Lettrage partiel
        </label>
        <Button size="sm" onClick={doLetter} disabled={!peutLettrer} title={ecart === 0 ? "Les deux côtés s'équilibrent" : partiel ? "Lettrage partiel : le reste restera ouvert" : "L'écart doit être nul, ou cocher « Lettrage partiel »"}><Link2 size={14} /> Lettrer ({sel.size})</Button>
        <div className="ml-auto flex items-center gap-4 text-sm">
          <span className="text-slate-500">Débit sel. : <b className="tabular-nums text-slate-800">{fcfa(selDebit)}</b></span>
          <span className="text-slate-500">Crédit sel. : <b className="tabular-nums text-slate-800">{fcfa(selCredit)}</b></span>
          <span className={`font-bold tabular-nums ${ecart === 0 ? "text-emerald-700" : "text-rose-700"}`}>Écart : {fcfa(ecart)}</span>
        </div>
      </div>
      {partiel && repartition && repartition.allocations.length > 0 && (
        <p className="mt-2 flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
          <AlertTriangle size={14} className="mt-0.5 shrink-0" />
          <span>
            Lettrage partiel : {repartition.allocations.length} ligne(s) lettrée(s), reste ouvert {fcfa(repartition.reste)} (le côté le plus petit part en entier, l'autre du plus ancien au plus récent).
          </span>
        </p>
      )}
      {letterGroups.length > 0 && (
        <div className="mt-6">
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Lignes lettrées ({letterGroups.length})</p>
          <div className="space-y-2">{letterGroups.map((code) => {
            const g = lettered.filter((r) => r.line.letter === code);
            const gd = g.reduce((s, r) => s + r.line.debit, 0);
            const gc = g.reduce((s, r) => s + r.line.credit, 0);
            return (
              <div key={code} className="rounded-xl border border-slate-100 px-4 py-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2"><Badge tone="emerald">{code}</Badge><span className="text-xs text-slate-500">{g.length} ligne(s) · D {fcfa(gd)} / C {fcfa(gc)}</span>{/* P191 — un code partiel dit ses trois nombres : lettré, total, reste. */}
                  {phraseResteDuCode(resteDuCode(g.map((r) => r.line))) && <Badge tone="amber">{phraseResteDuCode(resteDuCode(g.map((r) => r.line)))}</Badge>}{reprisesDuCode(db.auditLogs, String(code || "")) > 1 && <Badge tone="sky">code repris</Badge>}</div>
                  <div className="flex items-center gap-3">
                    <button onClick={() => setHistorique((h) => (h === code ? null : String(code || "")))} className="text-xs font-semibold text-indigo-700 hover:text-indigo-800" aria-expanded={historique === code}>Historique</button>
                    <button onClick={() => setDelettrage({ code: code || "", motif: "" })} className="text-xs font-semibold text-rose-700 hover:text-rose-700">Délettrer</button>
                  </div>
                </div>
                {/* P186 — les lignes du code, et le retrait d'un montant. */}
                <ul className="mt-2 space-y-0.5 text-xs text-slate-600">
                  {g.map((r) => {
                    const lettre = montantLettre(r.line);
                    const total = Math.abs((r.line.debit || 0) - (r.line.credit || 0));
                    return (
                      <li key={r.line.id} className="flex flex-wrap items-center gap-2">
                        <span className="tabular-nums">{formatDate(r.entry.date)} · {r.entry.number} · {r.line.label}</span>
                        <span className="tabular-nums text-slate-500">{fcfa(lettre)} lettrés{lettre < total ? ` sur ${fcfa(total)}` : ""}</span>
                        <button
                          onClick={() => setRetraitPartiel({ entryId: r.entry.id, lineId: r.line.id, code: String(code || ""), montant: String(montantLettre(r.line)), motif: "", lettre: montantLettre(r.line) })}
                          className="font-semibold text-rose-700 hover:text-rose-800"
                          aria-label={`Retirer un montant du lettrage de la ligne ${r.entry.number}`}
                        >Retirer un montant</button>
                      </li>
                    );
                  })}
                </ul>
                {/* P183 — le passé du code, là où on le délettre. */}
                {historique === String(code || "") && (
                  <div className="mt-2 border-t border-slate-100 pt-2">
                    {phraseCodeRepris(db.auditLogs, String(code || "")) && <p className="mb-1 text-xs text-sky-700">{phraseCodeRepris(db.auditLogs, String(code || ""))}</p>}
                    {evenements(String(code || "")).length === 0 ? (
                      <p className="text-xs text-slate-500">Aucune trace pour ce code : lettré avant que le journal ne le nomme.</p>
                    ) : (
                      <ul className="space-y-0.5 text-xs text-slate-600">
                        {evenements(String(code || "")).map((ev, i) => (
                          <li key={i} className={ev.geste === "delettrage" ? "text-rose-700" : undefined}>{phraseEvenement(ev)}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            );
          })}</div>
        </div>
      )}
      <Modal open={delettrage !== null} onClose={() => setDelettrage(null)} title="Délettrer — motif requis">
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Le code <b>{delettrage?.code}</b> emporte {lettered.filter((r) => r.line.letter === delettrage?.code).length} ligne(s).
            Le délettrage les rend ouvertes : dites pourquoi, le journal l&apos;enregistrera.
          </p>
          <Field label="Motif du délettrage" required hint="Trois caractères au moins — le journal d'audit le cite.">
            <Input
              aria-label="Motif du délettrage"
              value={delettrage?.motif ?? ""}
              onChange={(e) => setDelettrage((d) => (d ? { ...d, motif: e.target.value } : d))}
              placeholder="ex. code de lettrage erroné"
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDelettrage(null)}>Annuler</Button>
            <Button variant="danger" onClick={() => delettrage && unletter(delettrage.code, delettrage.motif)}>Délettrer</Button>
          </div>
        </div>
      </Modal>
      {/* P186 — retirer un montant : le reste du lettrage tient. */}
      <Modal open={retraitPartiel !== null} onClose={() => setRetraitPartiel(null)} title="Retirer un montant du lettrage">
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Sur le code <b>{retraitPartiel?.code}</b>, seul le montant saisi est retiré : ce qui reste demeure lettré, et le motif part au journal.
          </p>
          <Field label="Montant à retirer" required hint={`En FCFA — au plus ${fcfa(retraitPartiel?.lettre ?? 0)}, c'est ce que cette ligne porte.`}>
            <Input
              aria-label="Montant à retirer du lettrage"
              value={retraitPartiel?.montant ?? ""}
              onChange={(e) => setRetraitPartiel((r) => (r ? { ...r, montant: e.target.value } : r))}
              placeholder="ex. 20000"
            />
          </Field>
          <Field label="Motif du retrait" required hint="Trois caractères au moins — le journal d'audit le cite.">
            <Input
              aria-label="Motif du retrait partiel"
              value={retraitPartiel?.motif ?? ""}
              onChange={(e) => setRetraitPartiel((r) => (r ? { ...r, motif: e.target.value } : r))}
              placeholder="ex. règlement ramené à 40 000"
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRetraitPartiel(null)}>Annuler</Button>
            <Button variant="danger" onClick={doRetraitPartiel}>Retirer le montant</Button>
          </div>
        </div>
      </Modal>

    </Card>
  );
}

/* ---------------- Tiers ---------------- */
function TiersView({ companyId, paysDossier, tiers, entries, journals, onOpen }: { companyId: string; paysDossier: string; tiers: ThirdParty[]; entries: JournalEntry[]; journals: { id: string; code: string }[]; onOpen: (code: string, tierId?: string) => void }) {
  // P141 — même règle que le plan comptable : la recherche est une adresse.
  const [q, setQ] = useRechercheUrl("q");
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const blank: { code: string; collective: string; type: "customer" | "supplier"; name: string; city: string; nif: string; contact: string; phone: string; country: string; paymentTerms: string; creditLimit: string } = { code: "", collective: "411", type: "customer", name: "", city: "Lomé", nif: "", contact: "", phone: "", country: PAYS_DEFAUT, paymentTerms: "30 jours", creditLimit: "" };
  const [form, setForm] = useState<typeof blank>(blank);
  const list = tiers.filter((t) => !q || t.name.toLowerCase().includes(q.toLowerCase()) || t.code.toLowerCase().includes(q.toLowerCase()));
  // P125 — le plan des tiers se parcourt comme la balance : une seule ligne
  // tabulable, les flèches la déplacent, Entrée fait ce que fait « Consulter ».
  const [ligneFocus, setLigneFocus] = useState(0);
  const lignesTiersRef = useRef<(HTMLTableRowElement | null)[]>([]);
  const parcourirTiers = (e: React.KeyboardEvent<HTMLTableRowElement>, index: number) => {
    const geste = gesteTableau(e.key, e.target === e.currentTarget);
    if (geste === "laisser") return;
    e.preventDefault();
    if (geste === "ouvrir") {
      onOpen(list[index].collective, list[index].id);
      return;
    }
    const suivant = prochainIndex(index, e.key, list.length);
    if (suivant < 0) return;
    setLigneFocus(suivant);
    lignesTiersRef.current[suivant]?.focus();
  };
  /**
   * P139 — la sélection du plan des tiers : mêmes règles que la balance
   * (P96/P123) — elle porte sur les fiches **affichées**, filtrer ne coche rien,
   * et la barre dit ce qui est hors vue.
   */
  const [sel, setSel] = useState<Set<string>>(() => new Set());
  const idsAffiches = list.map((t) => t.id);
  const etatEntete = etatPage(sel, idsAffiches);
  // P147 — nature « tiers ».
  usePublierSelection(idsAffiches.filter((id) => sel.has(id)), "tiers");
  const lignesExport = list.map((t) => ({
    id: t.id,
    code: t.code,
    name: t.name,
    type: t.type,
    collective: t.collective,
    nif: t.nif || "",
    pays: paysLabel(paysDe(t, paysDossier)),
    paymentTerms: t.paymentTerms || "",
    creditLimit: t.creditLimit || 0,
    solde: accountSituation(entries, t.collective, journals, t.id).solde,
  }));
  const resumeSel = resumeSelectionTiers(sel, lignesExport, idsAffiches);
  const enteteSelRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (enteteSelRef.current) enteteSelRef.current.indeterminate = etatEntete === "partielle";
  }, [etatEntete]);
  useEffect(() => {
    if (sel.size === 0) return;
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") setSel(new Set()); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [sel.size]);
  const exporterSelection = () => {
    const lignes = lignesExport.filter((l) => sel.has(l.id));
    telechargerCsv(`tiers_${lignes.length}_fiche${lignes.length > 1 ? "s" : ""}.csv`, csvTiers(lignes));
  };
  /** Supprimer en lot : chaque refus est nommé (écritures qui portent la fiche). */
  const supprimerSelection = () => {
    const ids = selectionnables(sel, idsAffiches);
    if (ids.length === 0) return;
    const { supprimes, retires, refus } = deleteThirdParties(ids);
    setSel(retirerDeLaSelection(sel, retires));
    if (refus.length === 0) toastSuccess(`${supprimes} fiche(s) supprimée(s).`);
    else {
      const liste = refus.slice(0, 3).map((r) => `${r.code} (${r.name}) : ${r.motif}`).join(" · ");
      toastError(`${supprimes} fiche(s) supprimée(s) ; ${refus.length} refusée(s) — ${liste}${refus.length > 3 ? " …" : ""}`);
    }
  };
  /** Suppression unitaire : le refus de l'action est affiché, jamais avalé. */
  const supprimerFiche = (t: ThirdParty) => {
    const r = deleteThirdParty(t.id);
    if (r.ok) toastSuccess(`Fiche ${t.code} supprimée.`);
    else toastError(r.error ?? "Suppression impossible.");
  };
  const openNew = () => { setEditId(null); setForm({ ...blank, code: "CLI" + String(tiers.length + 1).padStart(3, "0") }); setOpen(true); };
  const openEdit = (t: ThirdParty) => { setEditId(t.id); setForm({ code: t.code, collective: t.collective, type: t.type, name: t.name, city: t.city || "", nif: t.nif || "", contact: t.contact || "", phone: t.phone || "", country: paysDe(t), paymentTerms: t.paymentTerms || "", creditLimit: t.creditLimit ? String(t.creditLimit) : "" }); setOpen(true); };
  const save = () => { const payload = { ...form, creditLimit: parseInt(form.creditLimit || "0", 10) }; if (editId) updateThirdParty(editId, payload); else addThirdParty(companyId, payload); setOpen(false); };
  return (
    <div className="space-y-6">
    <PolitiqueTiersCard companyId={companyId} />
    <IncoherencesTiersView companyId={companyId} entries={entries} tiers={tiers} />
    <MissingTiersView companyId={companyId} entries={entries} tiers={tiers} />
    <Card className="p-5">
      <SectionHeading title="Plan des tiers" subtitle="Clients (411) et fournisseurs (401) — fiches auxiliaires rattachées aux comptes collectifs" action={<Button size="sm" onClick={openNew}><Plus size={15} /> Nouveau tiers</Button>} />
      <div className="mb-4 max-w-xs"><div className="relative"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" /><Input aria-label="Rechercher un tiers" className="pl-9" placeholder="Rechercher un tiers…" maxLength={TEXTE_MAX} value={q} onChange={(e) => setQ(e.target.value)} /></div></div>
      {list.length === 0 ? <EmptyState icon={<Users />} title="Aucun tiers" description="Créez une fiche client ou fournisseur." /> : (
        <>
        {resumeSel.total > 0 && (
          <div className="mb-3 flex flex-wrap items-center gap-3 rounded-xl border border-indigo-200 bg-indigo-50/60 px-3 py-2 text-xs text-indigo-800">
            <span className="font-semibold">
              {resumeSel.total} fiche{resumeSel.total > 1 ? "s" : ""} cochée{resumeSel.total > 1 ? "s" : ""}
              {resumeSel.affiches !== resumeSel.total ? ` · ${resumeSel.affiches} affichée(s) seulement` : ""}
            </span>
            <span>
              {resumeSel.clients} client{resumeSel.clients > 1 ? "s" : ""} · {resumeSel.fournisseurs} fournisseur{resumeSel.fournisseurs > 1 ? "s" : ""}
            </span>
            <span className="tabular-nums">solde {fcfa(resumeSel.solde)}</span>
            <span className="ml-auto flex items-center gap-2">
              <Button size="sm" variant="outline" onClick={() => setSel(new Set())}>Effacer</Button>
              <Button size="sm" variant="outline" onClick={exporterSelection} disabled={resumeSel.affiches === 0}>
                <Download size={14} /> Exporter la sélection
              </Button>
              <Button size="sm" variant="outline" onClick={supprimerSelection} disabled={resumeSel.affiches === 0}>
                <Trash2 size={14} /> Supprimer la sélection
              </Button>
            </span>
          </div>
        )}
        <div className="overflow-x-auto"><table className="w-full text-sm" aria-label="Plan des tiers — parcourez les lignes avec les flèches, ouvrez la fiche avec Entrée">
          <thead><tr className="border-b border-slate-100 text-left text-xs font-semibold uppercase text-slate-500"><th scope="col" className="w-8 px-2 py-2"><input ref={enteteSelRef} type="checkbox" aria-label="Sélectionner tous les tiers affichés" checked={etatEntete === "toutes"} onChange={() => setSel(basculerPage(sel, idsAffiches))} className="h-4 w-4 rounded border-slate-300" /></th><th scope="col" className="px-3 py-2">Code</th><th scope="col" className="px-3 py-2">Nom</th><th scope="col" className="px-3 py-2">Type</th><th scope="col" className="px-3 py-2">NIF</th><th scope="col" className="px-3 py-2 text-right">Débit</th><th scope="col" className="px-3 py-2 text-right">Crédit</th><th scope="col" className="px-3 py-2 text-right">Solde</th><th scope="col" className="px-3 py-2 text-right">Actions</th></tr></thead>
          <tbody>{list.map((t, index) => { const s = accountSituation(entries, t.collective, journals, t.id); return (
            <tr key={t.id} ref={(el) => { lignesTiersRef.current[index] = el; }} tabIndex={index === Math.min(ligneFocus, list.length - 1) ? 0 : -1} onFocus={() => setLigneFocus(index)} onKeyDown={(e) => parcourirTiers(e, index)} title="Flèches pour parcourir, Entrée pour consulter la fiche" className={`border-b border-slate-50 hover:bg-indigo-50/40 focus:bg-indigo-50/60 focus:outline-none ${sel.has(t.id) ? "bg-indigo-50/30" : ""}`}>
              <td className="px-2 py-2.5"><input type="checkbox" aria-label={`Sélectionner le tiers ${t.name}`} checked={sel.has(t.id)} onChange={() => setSel(basculer(sel, t.id))} onClick={(e) => e.stopPropagation()} className="h-4 w-4 rounded border-slate-300" /></td>
              <td className="px-3 py-2.5 font-mono font-semibold text-slate-700">{t.code}</td>
              <td className="px-3 py-2.5"><p className="font-semibold text-slate-800">{t.name}</p><p className="text-xs text-slate-500">{t.city}{t.contact ? ` · ${t.contact}` : ""}</p></td>
              <td className="px-3 py-2.5"><Badge tone={t.type === "customer" ? "indigo" : "sky"}>{t.type === "customer" ? "Client" : "Fournisseur"} · {t.collective}</Badge></td>
              <td className="px-3 py-2.5 text-slate-500"><span>{t.nif || "—"}</span>{tiersEtranger(t, paysDossier) && <span className="ml-1"><Badge tone="amber">{paysLabel(paysDe(t, paysDossier))}</Badge></span>}</td>
              <td className="px-3 py-2.5 text-right tabular-nums">{fcfa(s.totalDebit)}</td>
              <td className="px-3 py-2.5 text-right tabular-nums">{fcfa(s.totalCredit)}</td>
              <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-indigo-600">{fcfa(s.solde)}</td>
              <td className="px-3 py-2.5"><div className="flex items-center justify-end gap-1"><Button size="sm" variant="outline" onClick={() => onOpen(t.collective, t.id)}>Consulter</Button><button onClick={() => openEdit(t)} aria-label={`Modifier le tiers ${t.name}`} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"><Eye size={15} /></button><button onClick={() => supprimerFiche(t)} aria-label={`Supprimer le tiers ${t.name}`} className="rounded-lg p-1.5 text-slate-500 hover:text-rose-700"><Trash2 size={15} /></button></div></td>
            </tr>
          ); })}</tbody>
        </table></div>
        </>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title={editId ? "Modifier la fiche tiers" : "Nouvelle fiche tiers"} size="lg">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Type"><Select value={form.type} onChange={(e) => { const type = e.target.value as "customer" | "supplier"; setForm({ ...form, type, collective: type === "customer" ? "411" : "401" }); }}><option value="customer">Client (411)</option><option value="supplier">Fournisseur (401)</option></Select></Field>
          <Field label="Code auxiliaire"><Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} /></Field>
          <Field label="Nom / Raison sociale" required><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label="Ville"><Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></Field>
          <Field label="NIF"><Input value={form.nif} onChange={(e) => setForm({ ...form, nif: e.target.value })} /></Field>
          <Field label="Contact"><Input value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} /></Field>
          <Field label="Téléphone"><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
          <Field label="Pays d'établissement" hint="Décide du régime de TVA : national, UEMOA (autoliquidation) ou import.">
            <Select value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })}>
              {PAYS.map((p) => <option key={p.code} value={p.code}>{p.label} ({p.code}) · {p.zone}</option>)}
            </Select>
          </Field>
          <Field label="Conditions de règlement"><Input value={form.paymentTerms} onChange={(e) => setForm({ ...form, paymentTerms: e.target.value })} /></Field>
          <Field label="Plafond crédit (FCFA)"><Input value={form.creditLimit} onChange={(e) => setForm({ ...form, creditLimit: e.target.value })} inputMode="numeric" /></Field>
        </div>
        <p className={`mt-4 rounded-xl px-3 py-2 text-xs font-medium ${regimeTvaTiers({ country: form.country }, paysDossier) === "national" ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>
          {paysLabel(form.country)} — {regimeTvaLabel(regimeTvaTiers({ country: form.country }, paysDossier))}
        </p>
        <div className="mt-5 flex justify-end gap-2"><Button variant="outline" onClick={() => setOpen(false)}>Annuler</Button><Button onClick={save}>{editId ? "Enregistrer" : "Créer"}</Button></div>
      </Modal>
    </Card>
    </div>
  );
}

/* ---------------- Ledger ---------------- */
function LedgerView({ entries, accounts, onRetour, onOuvrirEcriture }: { entries: JournalEntry[]; accounts: Account[]; onRetour?: (code: string) => void; onOuvrirEcriture?: (entryId: string) => void }) {
  // P114 — le compte vit dans l'adresse (`?compte=401`) : le grand livre d'un
  // compte est un lien qu'on envoie. À l'arrivée, on ouvre sur le premier compte
  // **mouvementé** (et non sur `accounts[0]`, souvent vide).
  const mouvementes = new Set<string>();
  for (const e of entries) {
    if (e.status !== "validated") continue;
    for (const l of e.lines) mouvementes.add(l.accountId);
  }
  const codes = accounts.map((a) => a.code);
  const defaut = compteParDefaut(codes, mouvementes);
  const [acc, choisirCompte] = useFiltreUrl("compte", codes, defaut);
  // P128 — l'ordre est celui du journal (date puis numéro), et chaque ligne
  // porte le solde du compte après elle : c'est ce qui fait un grand livre.
  const tous = acc ? mouvementsDuCompte(entries, acc) : [];
  /**
   * P145 — la fenêtre de dates vit dans l'adresse (`?du=2026-03-01&au=2026-03-31`) :
   * le grand livre d'un mois est un lien. Sans fenêtre, c'est tout l'historique.
   */
  const [du, setDu] = useRechercheUrl("du", 10);
  const [au, setAu] = useRechercheUrl("au", 10);
  const periode = mouvementsDansFenetre(tous, du, au);
  const lines = periode.lignes;
  const resumePeriode = resumerFenetre(du, au, periode);
  const totalD = lines.reduce((s, l) => s + l.debit, 0);
  const totalC = lines.reduce((s, l) => s + l.credit, 0);
  const soldeFin = soldeGrandLivre(lines);
  const sens = sensSolde(soldeFin);
  const vide = videGrandLivre(acc, lines.length, codes.length);
  /**
   * P144 — le grand livre se parcourt comme la balance (P124) : une seule ligne
   * dans l'ordre de tabulation, les flèches la déplacent, Entrée ouvre
   * l'écriture qui porte le mouvement. L'ordre, lui, reste celui du journal :
   * trier ferait mentir le solde courant (règle de la P128).
   */
  const [ligneFocus, setLigneFocus] = useState(0);
  const lignesRef = useRef<(HTMLTableRowElement | null)[]>([]);
  const parcourir = (e: React.KeyboardEvent<HTMLTableRowElement>, index: number) => {
    const geste = gesteTableau(e.key, e.target === e.currentTarget);
    if (geste === "laisser") return;
    e.preventDefault();
    if (geste === "ouvrir") {
      if (onOuvrirEcriture) onOuvrirEcriture(lines[index].entryId);
      return;
    }
    const suivant = prochainIndex(index, e.key, lines.length);
    if (suivant < 0) return;
    setLigneFocus(suivant);
    lignesRef.current[suivant]?.focus();
  };
  const focusCourant = Math.min(ligneFocus, lines.length - 1);
  /**
   * P146 — le grand livre se coche, mais **sa sélection ne filtre rien** : les
   * totaux, le solde final et l'export du compte restent ceux du compte entier.
   * Ce qu'on emporte, c'est une liste de lignes avec leur numéro d'écriture —
   * sans colonne de solde, parce que trois lignes au milieu d'un compte n'ont
   * pas de solde qui veuille dire quelque chose.
   */
  const [sel, setSel] = useState<Set<string>>(() => new Set());
  const idsAffiches = lines.map((l) => l.id);
  const etatEntete = etatPage(sel, idsAffiches);
  const resumeSel = resumeSelectionGrandLivre(sel, lines, idsAffiches);
  // P147 — nature « lignes » : une ligne de grand livre n'a pas d'état à changer.
  usePublierSelection(idsAffiches.filter((id) => sel.has(id)), "lignes");
  const enteteSelRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (enteteSelRef.current) enteteSelRef.current.indeterminate = etatEntete === "partielle";
  }, [etatEntete]);
  useEffect(() => {
    // Échap efface la sélection, comme partout ailleurs depuis la P96.
    if (sel.size === 0) return;
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") setSel(new Set()); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [sel.size]);
  const exporterSelection = () => {
    const choisies = lines.filter((l) => sel.has(l.id));
    if (choisies.length === 0) return;
    telechargerCsv(`grand_livre_${acc || "aucun"}_selection_${choisies.length}_ligne${choisies.length > 1 ? "s" : ""}.csv`, csvGrandLivreCoches(choisies));
  };
  // P129 — l'export emporte ce que l'écran montre : l'ordre du journal et le
  // solde courant, sans les recalculer autrement.
  const exporter = () => {
    telechargerCsv(`grand_livre_${acc || "aucun"}_${lines.length}_mouvement${lines.length > 1 ? "s" : ""}${du || au ? `_${du || "debut"}_${au || "fin"}` : ""}.csv`, csvGrandLivre(lines));
  };
  return (
    <Card className="p-5">
      <SectionHeading
        title="Grand livre"
        subtitle={acc ? `Mouvements du compte ${acc} — ordre du journal, solde courant ; l'export porte le solde d'ouverture et les totaux ; écritures validées, adresse ?compte=${acc}` : "Mouvements par compte (écritures validées)"}
        action={<div className="flex flex-wrap items-center gap-2"><Input type="date" aria-label="Grand livre à partir du" className="w-40" value={du} onChange={(e) => setDu(e.target.value)} /><Input type="date" aria-label="Grand livre jusqu'au" className="w-40" value={au} onChange={(e) => setAu(e.target.value)} /><Select aria-label="Compte du grand livre" value={acc} onChange={(e) => choisirCompte(e.target.value)} className="w-64"><option value="">— Sélectionner —</option>{accounts.map((a) => <option key={a.code} value={a.code}>{a.code} · {a.label}</option>)}</Select><Button size="sm" variant="outline" onClick={exporter} disabled={lines.length === 0} title={lines.length === 0 ? "Aucun mouvement à exporter" : `Exporter les ${lines.length} mouvements du compte ${acc}, avec le solde d'ouverture et les totaux`}>Exporter</Button>{onRetour && acc && <Button size="sm" variant="outline" onClick={() => onRetour(acc)} title={`Voir le compte ${acc} dans la balance de la classe ${classeDuCompte(acc)}`}>Voir dans la balance</Button>}</div>}
      />
      {resumePeriode && (
        <p className="mb-3 flex items-start gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">
          <Info size={14} className="mt-0.5 shrink-0" />
          <span>
            {resumePeriode}
            {(du || au) && <button type="button" onClick={() => { setDu(""); setAu(""); }} className="ml-2 font-medium text-indigo-600 underline underline-offset-2">retirer la période</button>}
          </span>
        </p>
      )}
      {resumeSel.total > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-3 rounded-xl border border-indigo-200 bg-indigo-50/60 px-3 py-2 text-xs text-indigo-800">
          <span className="font-semibold">{phraseSelectionGrandLivre(resumeSel)}</span>
          <span className="tabular-nums">Débit {fcfa(resumeSel.debit)} · Crédit {fcfa(resumeSel.credit)}</span>
          {resumeSel.du && <span>{formatDate(resumeSel.du)}{resumeSel.au && resumeSel.au !== resumeSel.du ? ` → ${formatDate(resumeSel.au)}` : ""}</span>}
          <span className="text-indigo-700">sans solde : une sélection n'est pas un relevé</span>
          <span className="ml-auto flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => setSel(new Set())}>Effacer</Button>
            <Button size="sm" onClick={exporterSelection} disabled={resumeSel.affiches === 0} title="Exporter les lignes cochées avec leur numéro d'écriture, sans solde">
              <Download size={14} /> Exporter la sélection
            </Button>
          </span>
        </div>
      )}
      {lines.length === 0 ? (
        <EmptyState icon={<ListTree />} title={vide?.titre ?? "Aucun mouvement"} description={vide?.description} />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm" aria-label={`Grand livre du compte ${acc} — parcourez les lignes avec les flèches, ouvrez l'écriture avec Entrée`}>
            <thead><tr className="border-b border-slate-100 text-left text-xs font-semibold uppercase text-slate-500"><th scope="col" className="w-8 px-2 py-2"><input ref={enteteSelRef} type="checkbox" aria-label="Sélectionner toutes les lignes affichées du grand livre" checked={etatEntete === "toutes"} disabled={lines.length === 0} onChange={() => setSel(basculerPage(sel, idsAffiches))} className="h-4 w-4 rounded border-slate-300" /></th><th scope="col" className="px-3 py-2">Date</th><th scope="col" className="px-3 py-2">N°</th><th scope="col" className="px-3 py-2">Libellé</th><th scope="col" className="px-3 py-2 text-right">Débit</th><th scope="col" className="px-3 py-2 text-right">Crédit</th><th scope="col" className="px-3 py-2">Lettrage</th><th scope="col" className="px-3 py-2 text-right">Solde</th></tr></thead>
            <tbody>
              {lines.map((l, index) => <tr key={l.id} ref={(el) => { lignesRef.current[index] = el; }} tabIndex={index === focusCourant ? 0 : -1} onFocus={() => setLigneFocus(index)} onKeyDown={(e) => parcourir(e, index)} title={onOuvrirEcriture ? "Flèches pour parcourir, Entrée pour ouvrir l'écriture" : "Flèches pour parcourir"} className={`border-b border-slate-50 focus:bg-indigo-50/60 focus:outline-none ${sel.has(l.id) ? "bg-indigo-50/30" : ""}`}><td className="px-2 py-2"><input type="checkbox" aria-label={`Sélectionner la ligne ${l.numero} du ${l.date}`} checked={sel.has(l.id)} onChange={() => setSel(basculer(sel, l.id))} onClick={(e) => e.stopPropagation()} className="h-4 w-4 rounded border-slate-300" /></td><td className="px-3 py-2 whitespace-nowrap text-slate-500">{formatDate(l.date)}</td><td className="px-3 py-2 font-mono text-xs text-slate-500"><span className="inline-flex items-center gap-1.5">{l.numero}{(() => {
                  // P159 — une écriture de plusieurs lignes se coche d'un clic.
                  const idsEcriture = lignesDeLEcriture(lines, l.entryId);
                  if (idsEcriture.length < 2) return null;
                  const etat = etatEcriture(sel, idsEcriture);
                  return (
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); setSel(basculerEcriture(sel, idsEcriture)); }}
                      aria-label={libelleBoutonEcriture(sel, idsEcriture)}
                      title={libelleBoutonEcriture(sel, idsEcriture)}
                      className={`inline-flex h-5 min-w-5 items-center justify-center rounded border px-1 text-[10px] font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${etat === "toutes" ? "border-indigo-300 bg-indigo-100 text-indigo-700" : etat === "partielle" ? "border-amber-300 bg-amber-50 text-amber-700" : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50"}`}
                    >
                      {etat === "toutes" ? "✓" : etat === "partielle" ? "±" : "+"}
                    </button>
                  );
                })()}</span></td><td className="px-3 py-2 text-slate-700">{l.label}</td><td className="px-3 py-2 text-right tabular-nums">{l.debit ? fcfa(l.debit) : "—"}</td><td className="px-3 py-2 text-right tabular-nums">{l.credit ? fcfa(l.credit) : "—"}</td>
                <td className="px-3 py-2">
                  {l.lettre ? (
                    <span className="inline-flex items-center gap-1.5">
                      <Badge tone={l.lettrePartielle === null ? "emerald" : "amber"}>{l.lettre}</Badge>
                      {l.lettrePartielle !== null && (
                        <span className="text-[11px] text-amber-700 tabular-nums" title="Lettrage partiel : seule cette part est réglée">
                          {fcfa(l.lettrePartielle)} / {fcfa(Math.abs(l.debit - l.credit))}
                        </span>
                      )}
                    </span>
                  ) : <span className="text-slate-500">—</span>}
                </td>
                <td className="px-3 py-2 text-right font-semibold tabular-nums text-slate-700">{fcfa(Math.abs(l.solde))} {l.solde === 0 ? "" : l.solde > 0 ? "D" : "C"}</td></tr>)}
              <tr className="border-t-2 font-bold text-slate-800"><td className="px-3 py-2" colSpan={5}>Totaux ({lines.length} mouvement{lines.length > 1 ? "s" : ""})</td><td className="px-3 py-2 text-right tabular-nums">{fcfa(totalD)}</td><td className="px-3 py-2 text-right tabular-nums">{fcfa(totalC)}</td><td className="px-3 py-2 text-xs font-normal text-slate-500">{lines.filter((l) => l.lettre).length} lettrée(s)</td><td className="px-3 py-2 text-right tabular-nums">{fcfa(Math.abs(soldeFin))} {sens === "nul" ? "—" : sens === "debiteur" ? "D" : "C"}</td></tr>
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

/** P123 — écrit un CSV dans le navigateur (même convention que les autres exports). */
function telechargerCsv(nom: string, contenu: string) {
  const blob = new Blob(["\uFEFF" + contenu], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nom;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/* ---------------- Balance ---------------- */
function BalanceView({ entries, accounts, onOpen, onVoirGrandLivre }: { entries: JournalEntry[]; accounts: Account[]; onOpen?: (code: string) => void; onVoirGrandLivre?: (code: string) => void }) {
  const rows = trialBalance(entries, accounts);
  const classes = classTotals(entries, accounts);
  // P113 — la classe affichée vit dans l'adresse (`?classe=4`) : « la balance de
  // la classe 4 » s'envoie à un collègue au lieu de se refaire à la main. Les
  // cartes de classe du haut ne sont plus décoratives : ce sont les filtres.
  const [classe, choisirClasse] = useFiltreUrl("classe", ["1", "2", "3", "4", "5", "6", "7", "8", "9"], "");
  // P131 — un compte reçu d'un lien (`?compte=401`, posé par le grand livre) est
  // surligné s'il est visible ; sinon il ne l'est pas, et l'écran ne prétend rien.
  const [compteRecu] = useFiltreUrl("compte", rows.map((r) => r.code), "");
  const affichees = filtrerBalance(rows, classe);
  // P33 — la balance se trie, et ses codes se comparent comme des codes :
  // « 401 » avant « 4011 » avant « 601 », pas l'inverse.
  const [sort, setSort] = useState<SortState>(null);
  const ordered = sortRows(affichees, sort, (r, key) => {
    switch (key) {
      case "code": return r.code;
      case "label": return r.label;
      case "debit": return r.debit;
      case "credit": return r.credit;
      case "soldeDebit": return r.soldeDebit;
      case "soldeCredit": return r.soldeCredit;
      default: return "";
    }
  }, { code: compareCodes });
  // P113 — les totaux sont ceux des lignes **affichées**, pas de la balance
  // entière : un total filtré doit dire sur quoi il porte.
  const totaux = totauxBalance(affichees);
  const equilibre = totaux.debit === totaux.credit;
  /**
   * P123 — la sélection de comptes. Elle porte sur les lignes **affichées** :
   * filtrer ne coche rien (P96), et la barre dit combien de comptes cochés sont
   * sortis de la vue plutôt que de les emporter en silence.
   */
  const [sel, setSel] = useState<Set<string>>(() => new Set());
  const codesAffiches = ordered.map((r) => r.code);
  const surligne = compteSurligne(compteRecu, codesAffiches);
  const etatEntete = etatPage(sel, codesAffiches);
  const resumeSel = resumeSelectionBalance(sel, ordered, codesAffiches);
  // P147 — nature « comptes » : la palette nomme la sélection et n'offre que de l'effacer.
  usePublierSelection(codesAffiches.filter((c) => sel.has(c)), "comptes");
  const enteteSelRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (enteteSelRef.current) enteteSelRef.current.indeterminate = etatEntete === "partielle";
  }, [etatEntete]);
  useEffect(() => {
    if (sel.size === 0) return;
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") setSel(new Set()); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [sel.size]);
  /**
   * P124 — le parcours au clavier : une seule ligne dans l'ordre de tabulation,
   * les flèches la déplacent, Entrée ouvre la fiche du compte (comme le
   * double-clic). Le focus est suivi par son index dans les lignes affichées.
   */
  const [ligneFocus, setLigneFocus] = useState(0);
  const lignesRef = useRef<(HTMLTableRowElement | null)[]>([]);
  const deplacerFocus = (e: React.KeyboardEvent<HTMLTableRowElement>, index: number) => {
    // P125 — `target === currentTarget` : la ligne ne prend la main que si c'est
    // elle qui a le focus. Entrée sur la case à cocher coche, et n'ouvre pas.
    const geste = gesteTableau(e.key, e.target === e.currentTarget);
    if (geste === "laisser") return;
    e.preventDefault();
    if (geste === "ouvrir") {
      if (onOpen) onOpen(ordered[index].code);
      return;
    }
    const suivant = prochainIndex(index, e.key, ordered.length);
    if (suivant < 0) return;
    setLigneFocus(suivant);
    lignesRef.current[suivant]?.focus();
  };
  const exporterSelection = () => {
    const lignes = ordered.filter((r) => sel.has(r.code));
    telechargerCsv(`balance_${lignes.length}_compte${lignes.length > 1 ? "s" : ""}.csv`, csvBalance(lignes));
  };
  const vide = videBalance(rows.length, affichees.length, classe);
  const retour = () => choisirClasse("");
  return (
    <div className="space-y-6">
      <Card className="p-5">
        <SectionHeading title="Balance générale" subtitle="Récapitulatif des comptes (écritures validées) — une classe se filtre et s'adresse" />
        {surligne ? <p className="mb-3 rounded-xl bg-indigo-50 px-3 py-2 text-xs font-medium text-indigo-800">Compte {surligne} reçu du grand livre : sa ligne est surlignée.</p> : null}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <button
            type="button"
            aria-pressed={!classe}
            onClick={retour}
            className={`rounded-xl border p-3 text-left transition ${!classe ? "border-indigo-300 bg-indigo-50/60" : "border-slate-100 hover:border-slate-200"}`}
          >
            <p className="text-xs text-slate-500">Toutes les classes</p>
            <p className="font-bold text-slate-800">{rows.length} compte{rows.length > 1 ? "s" : ""}</p>
          </button>
          {classes.map((c) => {
            const active = classe === String(c.classe);
            return (
              <button
                key={c.classe}
                type="button"
                aria-pressed={active}
                onClick={() => (active ? retour() : choisirClasse(String(c.classe)))}
                className={`rounded-xl border p-3 text-left transition ${active ? "border-indigo-300 bg-indigo-50/60" : "border-slate-100 hover:border-slate-200"}`}
              >
                <p className="text-xs text-slate-500">Classe {c.classe}</p>
                <p className="font-bold text-slate-800">{fcfa(Math.abs(c.solde))}</p>
              </button>
            );
          })}
        </div>
        {classe && (
          <p className="mt-3 text-xs text-slate-500">
            Comptes affichés : classe {classe} · {affichees.length} sur {rows.length} ·{" "}
            <button type="button" onClick={retour} className="font-medium text-indigo-600 underline underline-offset-2">retirer le filtre</button>
          </p>
        )}
      </Card>
      <Card className="p-5">
        {resumeSel.total > 0 && (
          <div className="mb-3 flex flex-wrap items-center gap-3 rounded-xl border border-indigo-200 bg-indigo-50/60 px-3 py-2 text-xs text-indigo-800">
            <span className="font-semibold">
              {resumeSel.total} compte{resumeSel.total > 1 ? "s" : ""} coché{resumeSel.total > 1 ? "s" : ""}
              {resumeSel.affiches !== resumeSel.total ? ` · ${resumeSel.affiches} affiché(s) seulement` : ""}
            </span>
            <span className="tabular-nums">débit {fcfa(resumeSel.debit)} · crédit {fcfa(resumeSel.credit)}</span>
            <span className="ml-auto flex items-center gap-2">
              <Button size="sm" variant="outline" onClick={() => setSel(new Set())}>Effacer</Button>
              <Button size="sm" onClick={exporterSelection} disabled={resumeSel.affiches === 0}>
                <Download size={14} /> Exporter la sélection
              </Button>
            </span>
          </div>
        )}
        {affichees.length === 0 ? (
          vide ? (
            <EmptyState
              icon={<Scale />}
              title={vide.titre}
              description={vide.description}
              action={<Button variant="secondary" size="sm" onClick={retour}>Retirer le filtre</Button>}
            />
          ) : (
            <EmptyState icon={<Scale />} title="Aucune donnée" description="Aucune écriture validée sur cet exercice : la balance se remplit à la validation des pièces." />
          )
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm" aria-label="Balance générale — parcourez les lignes avec les flèches, ouvrez avec Entrée">
              <thead><tr className="border-b border-slate-100 text-left text-xs font-semibold uppercase text-slate-500">
                <th scope="col" className="w-8 px-2 py-2">
                  <input
                    ref={enteteSelRef}
                    type="checkbox"
                    aria-label="Sélectionner tous les comptes affichés"
                    checked={etatEntete === "toutes"}
                    onChange={() => setSel(basculerPage(sel, codesAffiches))}
                    className="h-4 w-4 rounded border-slate-300"
                  />
                </th>
                <SortableTh label="Compte" sortKey="code" state={sort} onToggle={setSort} />
                <SortableTh label="Libellé" sortKey="label" state={sort} onToggle={setSort} />
                <SortableTh label="Débit" sortKey="debit" state={sort} onToggle={setSort} align="right" />
                <SortableTh label="Crédit" sortKey="credit" state={sort} onToggle={setSort} align="right" />
                <SortableTh label="Solde D" sortKey="soldeDebit" state={sort} onToggle={setSort} align="right" />
                <SortableTh label="Solde C" sortKey="soldeCredit" state={sort} onToggle={setSort} align="right" />
              </tr></thead>
              <tbody>
                {ordered.map((r, index) => <tr key={r.code} aria-current={surligne === r.code ? "true" : undefined} ref={(el) => { lignesRef.current[index] = el; }} tabIndex={index === Math.min(ligneFocus, ordered.length - 1) ? 0 : -1} onFocus={() => setLigneFocus(index)} onKeyDown={(e) => deplacerFocus(e, index)} className={`cursor-pointer border-b border-slate-50 hover:bg-indigo-50/40 focus:bg-indigo-50/60 focus:outline-none ${sel.has(r.code) ? "bg-indigo-50/30" : ""} ${surligne === r.code ? "ring-2 ring-inset ring-indigo-400" : ""}`} onDoubleClick={onOpen ? () => onOpen(r.code) : undefined} title="Double-clic (ou Entrée) pour consulter le compte"><td className="px-2 py-2"><input type="checkbox" aria-label={`Sélectionner le compte ${r.code}`} checked={sel.has(r.code)} onChange={() => setSel(basculer(sel, r.code))} onClick={(e) => e.stopPropagation()} className="h-4 w-4 rounded border-slate-300" /></td><td className="px-3 py-2 font-mono font-semibold">{r.code}</td><td className="px-3 py-2 text-slate-600"><span className="inline-flex items-center gap-1.5">{onVoirGrandLivre && <button type="button" aria-label={`Grand livre du compte ${r.code}`} title="Voir le grand livre de ce compte" onClick={(e) => { e.stopPropagation(); onVoirGrandLivre(r.code); }} className="rounded p-0.5 text-slate-500 hover:bg-indigo-50 hover:text-indigo-700"><BookOpen size={13} /></button>}{r.label}</span></td><td className="px-3 py-2 text-right tabular-nums">{r.debit ? fcfa(r.debit) : "—"}</td><td className="px-3 py-2 text-right tabular-nums">{r.credit ? fcfa(r.credit) : "—"}</td><td className="px-3 py-2 text-right tabular-nums">{r.soldeDebit ? fcfa(r.soldeDebit) : "—"}</td><td className="px-3 py-2 text-right tabular-nums">{r.soldeCredit ? fcfa(r.soldeCredit) : "—"}</td></tr>)}
                <tr className="border-t-2 border-slate-200 font-bold text-slate-800"><td className="px-2 py-2" /><td className="px-3 py-2" colSpan={2}>TOTAUX{classe ? ` — CLASSE ${classe}` : ""}</td><td className="px-3 py-2 text-right tabular-nums">{fcfa(totaux.debit)}</td><td className="px-3 py-2 text-right tabular-nums">{fcfa(totaux.credit)}</td><td className="px-3 py-2 text-right tabular-nums">{fcfa(totaux.soldeDebit)}</td><td className="px-3 py-2 text-right tabular-nums">{fcfa(totaux.soldeCredit)}</td></tr>
              </tbody>
            </table>
          </div>
        )}
        <div className={`mt-4 flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium ${equilibre ? "bg-emerald-50 text-emerald-700" : classe ? "bg-slate-50 text-slate-600" : "bg-red-50 text-red-700"}`}>
          {equilibre ? <Check size={14} /> : <AlertTriangle size={14} />}
          {classe
            ? `Comptes affichés (classe ${classe}) — débit ${fcfa(totaux.debit)}, crédit ${fcfa(totaux.credit)}${equilibre ? "" : " : une classe seule ne s'équilibre pas"}`
            : equilibre ? `Balance équilibrée : ${fcfa(totaux.debit)}` : "Balance déséquilibrée"}
        </div>
        <div className="mt-3"><p className="mb-1 text-xs font-medium text-slate-500">Contrôle d'équilibre{classe ? " (comptes affichés)" : ""}</p><ProgressBar value={totaux.debit && totaux.credit ? (1 - Math.abs(totaux.debit - totaux.credit) / Math.max(totaux.debit, totaux.credit)) * 100 : 0} tone="emerald" /></div>
      </Card>
    </div>
  );
}


/**
 * P79 — La politique de tiers du dossier ; P84 — elle peut venir du cabinet.
 *
 * La P75 signalait sans bloquer (juste pour les écritures anciennes). Un dossier
 * peut vouloir davantage : « pas de validation sans auxiliaire ». Depuis la P84,
 * un cabinet règle la politique **une fois** pour ses dossiers ; un dossier peut
 * toujours la surcharger, et l'écran dit d'où vient la règle — sinon on ne sait
 * pas si décocher ici change quelque chose.
 */
function PolitiqueTiersCard({ companyId }: { companyId: string }) {
  const db = useDB();
  const societe = db.companies.find((c) => c.id === companyId);
  const organisation = db.organizations.find((o) => o.id === societe?.organizationId);
  const politique = politiqueTiersDe(societe, organisation);
  return (
    <Card className="p-5">
      <SectionHeading
        title="Politique de tiers du dossier"
        subtitle="Ce que la validation d'une pièce exige, et qui vaut aussi pour les pièces suivantes"
        action={<Badge tone={politique.origine === "cabinet" ? "sky" : politique.origine === "dossier" ? "indigo" : "slate"}>{libelleOrigine(politique.origine)}</Badge>}
      />
      <label className="flex items-start gap-3 text-sm text-slate-700">
        <input
          type="checkbox"
          className="mt-0.5 h-4 w-4 rounded"
          checked={politique.exige}
          onChange={(e) => {
            const r = setExigerTiers(companyId, e.target.checked);
            toast(r.ok ? (e.target.checked ? "Un tiers sera exigé avant chaque validation." : "La validation n'exigera plus de tiers.") : r.error, undefined, r.ok ? "success" : "danger");
          }}
        />
        <span>
          <span className="font-semibold text-slate-800">Exiger un tiers sur les lignes 40x/41x avant validation</span>
          <span className="block text-xs text-slate-500">
            Sans ce réglage, une ligne de tiers muette est <em>signalée</em> à la saisie (P75) mais ne bloque rien. Avec lui, la pièce est refusée et les comptes fautifs sont nommés.
            {politique.origine === "cabinet" && " Ici, la règle vient du cabinet : cocher ou décocher crée un réglage propre à ce dossier."}
          </span>
        </span>
      </label>
      {politique.origine === "dossier" && (
        <button
          onClick={() => {
            const r = setExigerTiers(companyId, null);
            toast(r.ok ? "Le dossier hérite de nouveau du cabinet." : r.error, undefined, r.ok ? "info" : "danger");
          }}
          className="mt-3 text-xs font-semibold text-indigo-600 hover:underline"
        >
          Revenir au réglage du cabinet
        </button>
      )}
    </Card>
  );
}

/**
 * P78 — Les écritures **déjà** incohérentes.
 *
 * La P76 refuse les nouvelles fautes de rattachement ; elle ne dit rien de
 * celles qui sont déjà au journal (imports, reprises, saisies antérieures). Ce
 * bloc les nomme : la pièce, la ligne, le compte, le tiers et le motif. La
 * correction applique la règle de la P76 (donc ne peut pas créer une nouvelle
 * faute) ; le détachement est là pour les cas où aucun tiers ne peut convenir —
 * la ligne retombe alors dans « Tiers manquants ».
 *
 * P80 — Le compte est l'unité de travail. Un dossier repris a des dizaines de
 * lignes fautives par compte : corriger à la main n'est pas fait, donc la faute
 * reste. Chaque compte se répare donc d'un geste (tiers conforme pour toutes
 * ses lignes, ou détachement de toutes), sans jamais toucher une ligne saine.
 */
function IncoherencesTiersView({ companyId, entries, tiers }: { companyId: string; entries: JournalEntry[]; tiers: ThirdParty[] }) {
  const lignes = useMemo(() => lignesIncoherentes(entries, tiers, companyId), [entries, tiers, companyId]);
  const [choix, setChoix] = useState<Record<string, string>>({});
  const [choixCompte, setChoixCompte] = useState<Record<string, string>>({});
  /**
   * P101 — la sélection à la carte : plusieurs couples (compte, tiers fautif)
   * réparés d'un geste, avec un seul tiers de remplacement. Le moteur ne gagne
   * aucune règle : la sélection enchaîne les réparations unitaires existantes.
   */
  const [selGroupes, setSelGroupes] = useState<Set<string>>(() => new Set());
  const [tiersLot, setTiersLot] = useState("");
  const groupes = useMemo(() => {
    const m = new Map<string, LigneIncoherente[]>();
    for (const l of lignes) {
      const liste = m.get(l.accountId) || [];
      liste.push(l);
      m.set(l.accountId, liste);
    }
    return [...m.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
  }, [lignes]);
  /** Sous-groupes par (compte, tiers fautif) : c'est l'unité de réparation de la P81. */
  const fautifsDe = (liste: LigneIncoherente[]) => {
    const m = new Map<string, { tierId: string; tierCode: string; tierName: string; lignes: LigneIncoherente[] }>();
    for (const l of liste) {
      const g = m.get(l.tierId) || { tierId: l.tierId, tierCode: l.tierCode, tierName: l.tierName, lignes: [] };
      g.lignes.push(l);
      m.set(l.tierId, g);
    }
    return [...m.values()].sort((a, b) => b.lignes.length - a.lignes.length);
  };

  /** Tous les couples (compte, tiers fautif), à plat : l'unité de la sélection. */
  const groupesPlats: GroupeFautif[] = groupes.flatMap(([accountId, liste]) =>
    fautifsDe(liste).map((f) => ({ accountId, tierId: f.tierId, tierCode: f.tierCode, tierName: f.tierName, lignes: f.lignes.length })),
  );
  const resumeLot = resumeGroupes(groupesPlats, selGroupes);
  const eligiblesLot = (accountId: string) => tiersEligibles(tiers, accountId, companyId);
  const communsLot = tiersCommuns(groupesSelectionnes(groupesPlats, selGroupes), eligiblesLot);
  const lotComplet = resumeLot.groupes > 0;

  if (lignes.length === 0) {
    return (
      <Card className="p-5">
        <SectionHeading title="Rattachements incohérents" subtitle="Tiers et comptes du journal s'accordent, y compris sur les écritures antérieures à la règle" />
        <div className="flex items-start gap-3 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <Check size={16} className="mt-0.5 shrink-0" />
          Aucune ligne à corriger : chaque tiers du journal est rattaché à un compte de sa nature.
        </div>
      </Card>
    );
  }

  const reparer = (accountId: string, tierId: string | null, depuisTierId?: string) => {
    // P81 — réparer un compte entier n'est juste que s'il n'a **qu'un** tiers
    // fautif ; sinon la réparation porte sur le couple (compte, tiers fautif).
    const r = depuisTierId
      ? reparerGroupeTiers(companyId, accountId, depuisTierId, tierId)
      : reparerTiersDuCompte(companyId, accountId, tierId);
    if (!r.ok) { toast(r.error, undefined, "danger"); return; }
    toast(
      tierId ? `${r.count} ligne(s) du compte ${accountId} rattachée(s) à un tiers conforme.` : `${r.count} ligne(s) du compte ${accountId} : tiers détachés.`,
      tierId ? "Le journal d'audit conserve la réparation." : "Les lignes rejoignent « Tiers manquants ».",
      "success",
    );
  };

  /**
   * P101 — applique le geste unitaire à chaque groupe sélectionné. Le bilan
   * nomme les groupes traités et les refus ; la sélection est vidée des seuls
   * groupes réussis (un refus reste coché pour être revu).
   */
  const appliquerLot = (versTierId: string | null) => {
    const bilan = reparerLaSelection(groupesPlats, selGroupes, versTierId, (accountId, depuisTierId, tierId) =>
      reparerGroupeTiers(companyId, accountId, depuisTierId, tierId),
    );
    if (bilan.refusees.length === 0) toast(bilan.phrase, "Le journal d'audit conserve chaque réparation.", "success");
    else toast(bilan.phrase, undefined, "danger");
    const restants = new Set(selGroupes);
    for (const f of bilan.faites) restants.delete(f.cle);
    setSelGroupes(restants);
    setTiersLot("");
  };

  return (
    <Card className="p-5">
      <SectionHeading
        title="Rattachements incohérents"
        subtitle={`${lignes.length} ligne(s) déjà enregistrée(s) sur ${groupes.length} compte(s) — la balance auxiliaire et le FEC les portent tels quels`}
        action={<Badge tone="rose">{lignes.length} ligne(s)</Badge>}
      />
      {/* P101 — la barre de sélection : ce qu'elle traite, et avec quel tiers. */}
      <div className="mb-4 rounded-xl border border-indigo-100 bg-indigo-50/50 px-3 py-2" aria-live="polite">
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-xs font-semibold text-indigo-900">
            <input
              type="checkbox"
              aria-label={`Sélectionner les ${groupesPlats.length} groupes de tiers fautifs`}
              checked={groupesPlats.length > 0 && groupesPlats.every((g) => selGroupes.has(cleGroupe(g.accountId, g.tierId)))}
              onChange={() => setSelGroupes(basculerTousLesGroupes(selGroupes, groupesPlats))}
              className="h-4 w-4 rounded"
            />
            Sélectionner tous les groupes
          </label>
          <span className="text-xs text-indigo-700">
            {lotComplet ? `${resumeLot.groupes} groupe(s) · ${resumeLot.lignes} ligne(s)` : "Aucun groupe sélectionné"}
          </span>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <Select
              className="h-8 w-48 text-xs"
              aria-label="Tiers de remplacement pour les groupes sélectionnés"
              value={tiersLot}
              disabled={!lotComplet || communsLot.length === 0}
              onChange={(e) => setTiersLot(e.target.value)}
            >
              <option value="">{communsLot.length === 0 ? "Aucun tiers commun" : "Choisir un tiers…"}</option>
              {communsLot.map((id) => {
                const t = tiers.find((x) => x.id === id);
                return <option key={id} value={id}>{t?.code} — {t?.name}</option>;
              })}
            </Select>
            <Button
              size="sm"
              disabled={!lotComplet || !tiersLot || communsLot.length === 0}
              onClick={() => appliquerLot(tiersLot)}
            >
              Réparer la sélection
            </Button>
            <Button size="sm" variant="outline" disabled={!lotComplet} onClick={() => appliquerLot(null)}>
              Détacher la sélection
            </Button>
            {lotComplet && communsLot.length === 0 && (
              <span className="text-[11px] text-amber-800">Aucun tiers ne convient à tous ces comptes : réparez compte par compte.</span>
            )}
          </div>
        </div>
      </div>
      <div className="space-y-4">
        {groupes.map(([accountId, liste]) => {
          const eligibles = tiersEligibles(tiers, accountId, companyId);
          const fautifs = fautifsDe(liste);
          return (
            <div key={accountId} className="rounded-xl border border-slate-100 p-3">
              <p className="mb-2 text-sm font-semibold text-slate-800">
                Compte <span className="font-mono">{accountId}</span>
                <span className="ml-2 text-xs font-medium text-slate-500">{liste.length} ligne(s) · attendu : {liste[0].attendu === "customer" ? "client" : liste[0].attendu === "supplier" ? "fournisseur" : "aucun tiers"}</span>
              </p>
              {/* Le tiers fautif est le vrai groupe de réparation : un compte peut en porter plusieurs. */}
              <div className="mb-3 space-y-2">
                {fautifs.map((f) => {
                  const choisi = choixCompte[`${accountId}|${f.tierId}`] || "";
                  const seul = fautifs.length === 1;
                  return (
                    <div key={f.tierId} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2">
                      <p className="flex items-center gap-2 text-xs text-slate-600">
                        <input
                          type="checkbox"
                          aria-label={`Sélectionner le groupe ${accountId} / ${f.tierCode}`}
                          checked={selGroupes.has(cleGroupe(accountId, f.tierId))}
                          onChange={() => setSelGroupes(basculerGroupe(selGroupes, cleGroupe(accountId, f.tierId)))}
                          className="h-4 w-4 rounded"
                        />
                        Tiers posé à tort : <span className="font-mono font-semibold text-slate-800">{f.tierCode}</span> {f.tierName}
                        <span className="ml-2 text-slate-500">{f.lignes.length} ligne(s)</span>
                        {!seul && <span className="ml-2 text-slate-500">— réparation de ce tiers seulement</span>}
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        {eligibles.length > 0 && (
                          <>
                            <Select
                              className="h-8 w-44 text-xs"
                              aria-label={`Tiers conforme pour le compte ${accountId} (remplace ${f.tierCode})`}
                              value={choisi}
                              onChange={(e) => setChoixCompte({ ...choixCompte, [`${accountId}|${f.tierId}`]: e.target.value })}
                            >
                              <option value="">Choisir un tiers…</option>
                              {eligibles.map((t) => <option key={t.id} value={t.id}>{t.code} — {t.name}</option>)}
                            </Select>
                            <Button
                              size="sm"
                              disabled={!choisi}
                              onClick={() => reparer(accountId, choisi, seul ? undefined : f.tierId)}
                            >Tout corriger ({f.lignes.length})</Button>
                          </>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => reparer(accountId, null, seul ? undefined : f.tierId)}
                        >Tout détacher ({f.lignes.length})</Button>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs" aria-label="Écritures au rattachement incohérent">
                  <thead><tr className="border-b border-slate-100 text-left uppercase text-slate-500"><th scope="col" className="px-2 py-2">Pièce</th><th scope="col" className="px-2 py-2">Date</th><th scope="col" className="px-2 py-2">Libellé</th><th scope="col" className="px-2 py-2 text-right">Montant</th><th scope="col" className="px-2 py-2">Tiers</th><th scope="col" className="px-2 py-2">Motif</th><th scope="col" className="px-2 py-2 text-right">Réparer</th></tr></thead>
                  <tbody>
                    {liste.map((l) => {
                      const cle = `${l.entryId}-${l.lineIndex}`;
                      const choisi = choix[cle] || "";
                      return (
                        <tr key={cle} className="border-b border-slate-50 align-top">
                          <td className="px-2 py-2 font-mono text-slate-600">{l.entryNumber}<span className="ml-1 text-slate-500">L{l.lineIndex + 1}</span></td>
                          <td className="px-2 py-2 text-slate-500">{formatDate(l.date)}</td>
                          <td className="px-2 py-2 text-slate-700">{l.label}</td>
                          <td className="px-2 py-2 text-right tabular-nums">{fcfa(Math.abs(l.amount))}</td>
                          <td className="px-2 py-2"><span className="font-mono">{l.tierCode}</span> <span className="text-slate-500">{l.tierName}</span></td>
                          <td className="px-2 py-2 text-rose-700" role="status">{l.motif}</td>
                          <td className="px-2 py-2">
                            <div className="flex flex-wrap items-center justify-end gap-1">
                              {eligibles.length > 0 && (
                                <>
                                  <Select className="h-8 w-36 text-xs" aria-label={`Tiers de remplacement pour la pièce ${l.entryNumber}`} value={choisi} onChange={(e) => setChoix({ ...choix, [cle]: e.target.value })}>
                                    <option value="">Choisir…</option>
                                    {eligibles.map((t) => <option key={t.id} value={t.id}>{t.code} — {t.name}</option>)}
                                  </Select>
                                  <Button size="sm" disabled={!choisi} onClick={() => {
                                    const r = corrigerTiersLigne(l.entryId, l.lineIndex, choisi);
                                    toast(r.ok ? `Pièce ${l.entryNumber} : tiers corrigé.` : r.error, undefined, r.ok ? "success" : "danger");
                                  }}>Corriger</Button>
                                </>
                              )}
                              <Button size="sm" variant="ghost" onClick={() => {
                                const r = detacherTiersLigne(l.entryId, l.lineIndex);
                                toast(r.ok ? `Pièce ${l.entryNumber} : tiers détaché — la ligne rejoint « Tiers manquants ».` : r.error, undefined, r.ok ? "info" : "danger");
                              }}>Détacher</Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

/**
 * P14 — Lignes de comptes 40x/41x sans tiers.
 *
 * Le contrôle du FEC les comptait déjà ; l'écran ne permettait pas de les
 * corriger. Ici, chaque compte se règle en une affectation — et les lignes déjà
 * rattachées ne sont jamais écrasées.
 */
function MissingTiersView({ companyId, entries, tiers }: { companyId: string; entries: JournalEntry[]; tiers: ThirdParty[] }) {
  const missing = missingThirdPartyLines(entries, companyId);
  const groups = groupMissingTiers(missing);
  const [choice, setChoice] = useState<Record<string, string>>({});
  const [detail, setDetail] = useState<string | null>(null);

  if (groups.length === 0) {
    return (
      <Card className="p-5">
        <SectionHeading title="Tiers manquants" subtitle="Chaque ligne de compte client ou fournisseur porte un tiers" />
        <div className="flex items-start gap-3 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <Check size={16} className="mt-0.5 shrink-0" />
          Aucune ligne à compléter : la balance âgée et le FEC peuvent expliquer chaque mouvement de tiers.
        </div>
      </Card>
    );
  }

  const apply = (accountId: string) => {
    const tierId = choice[accountId];
    if (!tierId) { toast("Choisissez d'abord un tiers pour ce compte.", undefined, "warning"); return; }
    const r = assignThirdPartyToAccount(companyId, accountId, tierId);
    if (!r.ok) { toast(r.error); return; }
    const tier = tiers.find((t) => t.id === tierId)!;
    toast(
      r.count > 0 ? `${r.count} ligne(s) rattachée(s) à ${tier.code} — ${tier.name}.` : "Aucune ligne à rattacher sur ce compte.",
      "Le journal d'audit conserve l'affectation.",
      r.count > 0 ? "success" : "info",
    );
  };

  return (
    <Card className="p-5">
      <SectionHeading
        title="Tiers manquants"
        subtitle={`${missing.length} ligne(s) de compte client ou fournisseur sans auxiliaire — la balance âgée et le FEC ne peuvent pas les expliquer`}
        action={<Badge tone="amber">{groups.length} compte(s)</Badge>}
      />
      <div className="space-y-3">
        {groups.map((g) => {
          const candidates = tiersForAccount(tiers, g.accountId, companyId);
          const selected = choice[g.accountId] || "";
          const selectedTier = candidates.find((t) => t.id === selected);
          return (
            <div key={g.accountId} className="rounded-xl border border-slate-100 p-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-800">
                    Compte <span className="font-mono">{g.accountId}</span>
                    <span className="ml-2 text-xs font-medium text-slate-500">
                      {g.lines.length} ligne(s) · {fcfa(g.totalAmount)} · attendu : {g.expectedType === "customer" ? "client" : "fournisseur"}
                    </span>
                  </p>
                  <button onClick={() => setDetail(detail === g.accountId ? null : g.accountId)} className="mt-1 text-xs font-semibold text-indigo-600 hover:underline">
                    {detail === g.accountId ? "Masquer le détail" : "Voir les lignes concernées"}
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <Select className="w-56" aria-label={`Tiers du compte ${g.accountId}`} value={selected} onChange={(e) => setChoice({ ...choice, [g.accountId]: e.target.value })}>
                    <option value="">Choisir un tiers…</option>
                    {candidates.map((t) => <option key={t.id} value={t.id}>{t.code} — {t.name}</option>)}
                  </Select>
                  <Button size="sm" disabled={!selectedTier} onClick={() => apply(g.accountId)}>Affecter</Button>
                </div>
              </div>
              {selectedTier && <p className="mt-2 text-xs text-slate-500">{describeAssignment(g, selectedTier)} Les lignes déjà rattachées ne seront pas modifiées.</p>}
              {detail === g.accountId && (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-xs" aria-label="Écritures sans tiers">
                    <thead><tr className="border-b border-slate-100 text-left uppercase text-slate-500"><th scope="col" className="px-2 py-2">Pièce</th><th scope="col" className="px-2 py-2">Date</th><th scope="col" className="px-2 py-2">Libellé</th><th scope="col" className="px-2 py-2 text-right">Montant</th><th scope="col" className="px-2 py-2 text-right">Rattacher</th></tr></thead>
                    <tbody>
                      {g.lines.map((l) => (
                        <tr key={`${l.entryId}-${l.lineIndex}`} className="border-b border-slate-50">
                          <td className="px-2 py-2 font-mono text-slate-600">{l.entryNumber}</td>
                          <td className="px-2 py-2 text-slate-500">{formatDate(l.date)}</td>
                          <td className="px-2 py-2 text-slate-700">{l.label}</td>
                          <td className="px-2 py-2 text-right tabular-nums">{fcfa(Math.abs(l.amount))}</td>
                          <td className="px-2 py-2 text-right">
                            <Select
                              className="h-8 w-44 text-xs"
                              aria-label={`Tiers de la pièce ${l.entryNumber}`}
                              value=""
                              onChange={(e) => {
                                const r = assignThirdPartyToLine(l.entryId, l.lineIndex, e.target.value);
                                toast(r.ok ? `Tiers rattaché à la pièce ${l.entryNumber}.` : r.error, undefined, r.ok ? "success" : "danger");
                              }}
                            >
                              <option value="">Choisir…</option>
                              {candidates.map((t) => <option key={t.id} value={t.id}>{t.code} — {t.name}</option>)}
                            </Select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
}
