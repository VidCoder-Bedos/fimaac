import { DoublonsPiece } from "../components/DoublonsPiece";
import { BrouillonPiece } from "../components/BrouillonPiece";
import { useAuth } from "../lib/auth";
import { hasPermission } from "../lib/permissions";
import { FeatureIcon } from "../components/FeatureIcon";
import { useMemo, useState } from "react";
import { UploadCloud, FileText, Search, Folder, FolderOpen, ChevronRight, ChevronDown, AlertTriangle, Wand2, CheckCircle2, RefreshCw, Inbox, Layers, Eye, Pencil, Check, AlertOctagon, Archive, CircleQuestionMark, X, ArrowLeft } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useDB } from "../lib/store";
import { useCompanyScope, Page } from "../components/Layout";
import { Card, Button, Badge, EmptyState, Modal, Field, Input, Select } from "../components/ui";
import { addDocument, runOcr, reclassifyDocument, setExtractionField, setDocCategory, setDocStatus, createDocumentRequest } from "../lib/actions";
import { relativeTime } from "../lib/format";
import { OCR_FIELD_DEFS, type OcrFieldStatus } from "../lib/ocr";
import { useDossierUrl, useIntention } from "../lib/useOngletUrl";
import { bilanConfiance, libelleChampOcr } from "../lib/confiancePiece";
import { texteOcr } from "../lib/texteOcr";
import { piecesIncompletes, projetDeDemande, resumeManques } from "../lib/piecesIncompletes";
import { DocumentViewer } from "../components/DocumentViewer";
import { ExportOriginauxSession } from "../components/ExportOriginauxSession";
import type { DocFolder, DocStatus, DocumentItem } from "../lib/types";
import type { BadgeTone } from "../components/ui";
import { toast } from "../lib/toast";
import { raisonSansDossierDocumente, raisonVideDocuments } from "../lib/videDocuments";
import { texteur, type Cle, type Langue } from "../lib/i18n";

const FOLDERS: { id: DocFolder; cle: Cle; icon: string }[] = [
  { id: "achat", cle: "documents.dossier.achat", icon: "receipt" },
  { id: "vente", cle: "documents.dossier.vente", icon: "banknote" },
  { id: "banque", cle: "documents.dossier.banque", icon: "landmark" },
  { id: "ccp", cle: "documents.dossier.ccp", icon: "mailbox" },
  { id: "caisse", cle: "documents.dossier.caisse", icon: "wallet" },
  { id: "paie", cle: "documents.dossier.paie", icon: "users" },
  { id: "social", cle: "documents.dossier.social", icon: "handshake" },
  { id: "fiscal", cle: "documents.dossier.fiscal", icon: "clipboard" },
  { id: "juridique", cle: "documents.dossier.juridique", icon: "scale" },
  { id: "douane", cle: "documents.dossier.douane", icon: "ship" },
  { id: "stocks", cle: "documents.dossier.stocks", icon: "package" },
  { id: "immobilisations", cle: "documents.dossier.immobilisations", icon: "building" },
  { id: "autre", cle: "documents.dossier.autre", icon: "file" },
];
/** Identifiants de dossiers valides : ce que l'adresse `?dossier=` a le droit d'ouvrir. */
const DOC_FOLDER_IDS = FOLDERS.map((f) => f.id as string);
const folderLabel = (id: string | null, langue: Langue) => {
  const dossier = FOLDERS.find((f) => f.id === id);
  return dossier ? texteur(langue)(dossier.cle) : "—";
};
const folderIcon = (id: string | null) => FOLDERS.find((f) => f.id === id)?.icon || "file";
const months = (langue: Langue) => Array.from({ length: 12 }, (_, i) => {
  const nom = new Intl.DateTimeFormat(langue === "en" ? "en-GB" : "fr-FR", { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2024, i, 1)));
  return nom.charAt(0).toLocaleUpperCase(langue === "en" ? "en-GB" : "fr-FR") + nom.slice(1);
});
const STATUS_DOC: Record<DocStatus, { tone: BadgeTone; cle: Cle }> = {
  non_classe: { tone: "rose", cle: "documents.statut.non_classe" },
  a_traiter: { tone: "amber", cle: "documents.statut.a_traiter" },
  traite: { tone: "sky", cle: "documents.statut.traite" },
  comptabilise: { tone: "emerald", cle: "documents.statut.comptabilise" },
  archive: { tone: "slate", cle: "documents.statut.archive" },
};
/** Style d'un statut de lisibilité. */
const READ_STYLE: Record<OcrFieldStatus, { tone: BadgeTone; cle: Cle; icon: React.ReactNode }> = {
  read: { tone: "emerald", cle: "documents.lecture.read", icon: <Check size={11} /> },
  // P93 — lu par un motif faible : la valeur est réelle, la réserve est dite.
  uncertain: { tone: "amber", cle: "documents.lecture.uncertain", icon: <CircleQuestionMark size={11} /> },
  manual: { tone: "indigo", cle: "documents.lecture.manual", icon: <Pencil size={11} /> },
  unreadable: { tone: "rose", cle: "documents.lecture.unreadable", icon: <AlertOctagon size={11} /> },
  missing: { tone: "slate", cle: "documents.lecture.missing", icon: <AlertTriangle size={11} /> },
};

export default function Documents() {
  const db = useDB();
  const { user } = useAuth();
  const langue = db.preferences.langue;
  const tr = texteur(langue);
  const MONTHS = months(langue);
  const { id: companyId } = useCompanyScope();
  const company = db.companies.find((c) => c.id === companyId);
  /**
   * P103 — le dossier ouvert est une **adresse** (`?exercice=2026&mois=3&dossier=achat`) :
   * il survit au rechargement, se partage, et le bouton Retour y revient.
   * « À classer » reste une vue locale : c'est une boîte de réception, pas un
   * dossier (un paramètre d'intention qui se réécrirait bouclerait dans l'URL).
   */
  const [sel, setSel] = useDossierUrl(DOC_FOLDER_IDS);
  const [aClasser, setAClasser] = useState(false);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [q, setQ] = useState("");
  const [uploadOpen, setUploadOpen] = useState(false);
  // P102 — la palette peut demander le téléversement ou la vue « À classer » :
  // deux intentions, consommées une fois (même mécanique que `?nouvelle=1`).
  useIntention("televerser", () => setUploadOpen(true));
  useIntention("a_classer", () => { setAClasser(true); setSel({}); });
  const [reclassify, setReclassify] = useState<string | null>(null);
  /** Pièce en cours de complétion manuelle. */
  const [editDoc, setEditDoc] = useState<DocumentItem | null>(null);
  /** Pièce affichée dans la visionneuse. */
  const [viewerDoc, setViewerDoc] = useState<DocumentItem | null>(null);
  /** P109 — la demande de compléments, montrée avant de partir. */
  const [demande, setDemande] = useState(false);
  /** Diagnostic de la dernière extraction. */
  const [ocrResult, setOcrResult] = useState<{ readable: boolean; readCount: number; uncertainCount: number; unreadableCount: number; warnings: string[]; docName: string } | null>(null);
  const docs = db.documents.filter((d) => d.companyId === companyId);
  const exercises = useMemo(() => [...new Set(docs.map((d) => d.exercise).filter(Boolean) as string[])].sort((a, b) => Number(b) - Number(a)), [docs]);
  const nonClasse = docs.filter((d) => d.docStatus === "non_classe");
  const filtered = useMemo(() => {
    let list = docs;
    if (aClasser) list = nonClasse;
    else {
      if (sel.exercise) list = list.filter((d) => d.exercise === sel.exercise);
      if (sel.month != null) list = list.filter((d) => d.month === sel.month);
      if (sel.folder) list = list.filter((d) => d.folder === sel.folder);
    }
    if (q.trim()) { const ql = q.toLowerCase(); list = list.filter((d) => d.name.toLowerCase().includes(ql) || (d.uploadedBy || "").toLowerCase().includes(ql) || Object.values(d.extraction?.fields || {}).some((v) => v.toLowerCase().includes(ql))); }
    return list.sort((a, b) => +new Date(b.uploadedAt) - +new Date(a.uploadedAt));
  }, [docs, sel, aClasser, q, nonClasse]);
  if (!company) {
    const sans = raisonSansDossierDocumente(langue);
    return <Page><EmptyState icon={<FileText />} title={sans.titre} description={sans.description} /></Page>;
  }
  // P109 — ce que le verdict de la P106 permet enfin de faire : réclamer en une
  // fois ce qui manque aux pièces de la vue. Sans pièce incomplète, rien.
  const incompletes = piecesIncompletes(filtered);
  const projet = projetDeDemande(incompletes, undefined, langue);
  const demanderComplements = () => {
    if (!projet) return;
    createDocumentRequest({
      companyId: company.id,
      category: projet.categorie,
      docType: projet.objet,
      periodLabel: projet.periode,
      dueDate: projet.echeance,
      recurring: "none",
      message: projet.corps,
    });
    setDemande(false);
    toast(tr("documents.demande.envoyee", { nombre: projet.nombre }), tr("documents.demande.envoyeeDetail"), "success");
  };
  const toggle = (k: string) => setExpanded((p) => ({ ...p, [k]: !p[k] }));
  const monthsFor = (ex: string) => [...new Set(docs.filter((d) => d.exercise === ex && d.month != null).map((d) => d.month!))].sort((a, b) => a - b);
  const foldersFor = (ex: string, m: number) => FOLDERS.filter((f) => docs.some((d) => d.exercise === ex && d.month === m && d.folder === f.id));
  const count = (ex: string) => docs.filter((d) => d.exercise === ex).length;
  const crumb: { label: string; onClick: () => void }[] = [{ label: company.name, onClick: () => { setAClasser(false); setSel({}); } }];
  if (aClasser) crumb.push({ label: tr("documents.aClasser"), onClick: () => setAClasser(true) });
  if (sel.exercise) crumb.push({ label: tr("documents.exercice", { annee: sel.exercise }), onClick: () => setSel({ exercise: sel.exercise }) });
  if (sel.month != null) crumb.push({ label: MONTHS[sel.month - 1], onClick: () => setSel({ exercise: sel.exercise, month: sel.month }) });
  if (sel.folder) crumb.push({ label: folderLabel(sel.folder, langue), onClick: () => setSel({ exercise: sel.exercise, month: sel.month, folder: sel.folder }) });
  const tauxTraite = docs.length ? Math.round((docs.filter((d) => ["traite", "comptabilise", "archive"].includes(d.docStatus)).length / docs.length) * 100) : 0;
  // P119 — le vide de la liste nomme **quel** dossier est vide et **pourquoi**.
  const libelleSelection = [
    sel.exercise ? tr("documents.exercice", { annee: sel.exercise }) : "",
    sel.month != null ? MONTHS[sel.month - 1] : "",
    sel.folder ? folderLabel(sel.folder, langue) : "",
  ].filter(Boolean).join(" › ");
  const videDocuments = raisonVideDocuments({
    total: docs.length,
    filtrees: filtered.length,
    nonClasse: nonClasse.length,
    aClasser,
    recherche: q,
    libelleSelection,
  }, langue);
  /** Lancement de la lecture réelle d'une pièce. */
  const doExtract = async (d: DocumentItem) => {
    const res = await runOcr(d.id);
    setOcrResult({ ...res, docName: d.name });
  };
  return (
    <Page>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-xl font-black tracking-tight text-slate-900">Documents — {company.tradeName || company.name}</h2><p className="text-sm text-slate-500">{tr("documents.resume", { total: docs.length, nonClasse: nonClasse.length })}</p></div>
        <Button onClick={() => setUploadOpen(true)}><UploadCloud size={15} /> {tr("documents.televerser")}</Button>
      </div>
      <ExportOriginauxSession key={company.id} companyId={company.id} user={user} />
      {/* Diagnostic de la dernière extraction */}
      {ocrResult && (
        <div className={`mb-4 rounded-xl border p-4 ${ocrResult.readable ? "border-emerald-200 bg-emerald-50/50" : "border-amber-200 bg-amber-50/50"}`}>
          <div className="flex flex-wrap items-center gap-2">
            {ocrResult.readable
              ? <><CheckCircle2 size={16} className="text-emerald-700" /><p className="text-sm font-semibold text-emerald-700">{ocrResult.docName} — {tr("documents.ocr.lues", { nombre: ocrResult.readCount })}{ocrResult.uncertainCount > 0 ? ` · ${tr("documents.ocr.aConfirmer", { nombre: ocrResult.uncertainCount })}` : ""}</p></>
              : <><AlertTriangle size={16} className="text-amber-700" /><p className="text-sm font-semibold text-amber-700">{ocrResult.docName} — {tr("documents.ocr.aucune")}</p></>}
            <button onClick={() => setOcrResult(null)} className="ml-auto text-xs text-slate-500 hover:text-slate-600">{tr("documents.ocr.masquer")}</button>
          </div>
          {!ocrResult.readable && (
            <p className="mt-1.5 text-xs text-amber-700">
              {tr("documents.ocr.nonDevine")}
            </p>
          )}
          {ocrResult.uncertainCount > 0 && (
            <p className="mt-1.5 text-xs text-amber-700">
              {tr("documents.ocr.faible", { nombre: ocrResult.uncertainCount })}
            </p>
          )}
          {ocrResult.readCount > 0 && ocrResult.unreadableCount > 0 && (
            <p className="mt-1.5 text-xs text-amber-700">{tr("documents.ocr.completer", { nombre: ocrResult.unreadableCount })}</p>
          )}
          {langue === "en" && ocrResult.warnings.length > 0 && <p className="mt-1 text-[11px] text-slate-600">{tr("documents.editor.notesOrigine")}</p>}
          {ocrResult.warnings.map((w, i) => (
            <p key={i} className="mt-1 text-[11px] text-slate-500">· {texteOcr(w, langue)}</p>
          ))}
        </div>
      )}
      {/* Breadcrumb + stats */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 text-sm">{crumb.map((c, i) => (<span key={i} className="flex items-center gap-1">{i > 0 && <ChevronRight size={13} className="text-slate-500" />}<button onClick={c.onClick} className={i === crumb.length - 1 ? "font-bold text-slate-800" : "text-slate-500 hover:text-indigo-600"}>{c.label}</button></span>))}</div>
        <div className="flex gap-2 text-xs"><Badge tone="indigo">{tr("documents.stat.pieces", { nombre: docs.length })}</Badge><Badge tone={nonClasse.length ? "rose" : "emerald"}>{tr("documents.stat.aClasser", { nombre: nonClasse.length })}</Badge><Badge tone="sky">{tr("documents.stat.traite", { nombre: tauxTraite })}</Badge></div>
      </div>
      {projet && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-rose-200 bg-rose-50/60 px-4 py-3">
          <AlertOctagon size={16} className="shrink-0 text-rose-700" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-rose-800">{tr("documents.demande.incompletes")}</p>
            <p className="text-xs text-rose-700">{tr("documents.demande.attend", { resume: resumeManques(incompletes, langue) ?? "" })}</p>
          </div>
          <Button size="sm" variant="outline" onClick={() => setDemande(true)}>{tr("documents.demande.titre")}</Button>
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
        {/* Tree */}
        <Card className="h-fit p-3">
          <button onClick={() => { setAClasser(true); setSel({}); }} className={`mb-1 flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-sm font-semibold ${aClasser ? "bg-rose-50 text-rose-700" : "text-slate-600 hover:bg-slate-50"}`}><span className="flex items-center gap-2"><Inbox size={15} /> {tr("documents.aClasser")}</span>{nonClasse.length > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-700 px-1 text-[10px] font-bold text-white">{nonClasse.length}</span>}</button>
          <div className="my-1 border-t border-slate-100" />
          {exercises.map((ex) => (
            <div key={ex}>
              <button onClick={() => { toggle(ex); setAClasser(false); setSel({ exercise: ex }); }} className="flex w-full items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                {expanded[ex] ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                <FolderOpen size={15} className="text-amber-700" /> {tr("documents.exercice", { annee: ex })} <span className="ml-auto text-xs text-slate-500">{count(ex)}</span>
              </button>
              <AnimatePresence>
                {expanded[ex] && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden pl-4">
                    {monthsFor(ex).map((m) => (
                      <div key={m}>
                        <button onClick={() => { toggle(`${ex}-${m}`); setAClasser(false); setSel({ exercise: ex, month: m }); }} className="flex w-full items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm text-slate-600 hover:bg-slate-50">
                          {expanded[`${ex}-${m}`] ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                          <Folder size={14} className="text-slate-500" /> {MONTHS[m - 1]}
                        </button>
                        <AnimatePresence>
                          {expanded[`${ex}-${m}`] && (
                            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden pl-4">
                              {foldersFor(ex, m).map((f) => (
                                <button key={f.id} onClick={() => { setAClasser(false); setSel({ exercise: ex, month: m, folder: f.id }); }} className={`flex w-full items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs ${sel.folder === f.id && sel.month === m ? "bg-indigo-50 font-semibold text-indigo-700" : "text-slate-500 hover:bg-slate-50"}`}>
                                  <FeatureIcon name={f.icon} size={18} /> {tr(f.cle)}
                                </button>
                              ))}
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ))}
          {exercises.length === 0 && <p className="px-2.5 py-3 text-xs text-slate-500">{tr("documents.aucunExercice")}</p>}
        </Card>
        {/* Content */}
        <div>
          <div className="mb-3 max-w-xs"><div className="relative"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" /><Input aria-label={tr("documents.chercher")} className="pl-9" placeholder={tr("documents.chercherPlaceholder")} value={q} onChange={(e) => setQ(e.target.value)} /></div></div>
          {filtered.length === 0 ? (
            <EmptyState
              icon={videDocuments?.geste === null ? <CheckCircle2 /> : <Layers />}
              title={videDocuments?.titre ?? tr("documents.aucunePiece")}
              description={videDocuments?.description}
              action={
                videDocuments?.geste === "televerser" ? (
                  <Button size="sm" onClick={() => setUploadOpen(true)}><UploadCloud size={15} /> {tr("documents.televerser")}</Button>
                ) : videDocuments?.geste === "effacer_recherche" ? (
                  <Button size="sm" variant="secondary" onClick={() => setQ("")}><X size={14} /> {tr("documents.effacerRecherche")}</Button>
                ) : videDocuments?.geste === "vider_selection" ? (
                  <Button size="sm" variant="secondary" onClick={() => { setAClasser(false); setSel({}); }}><ArrowLeft size={14} /> {tr("documents.dossierEntier")}</Button>
                ) : undefined
              }
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{filtered.map((d) => {
              const ex = d.extraction;
              // P100 — le bilan de la pièce : ce qui est lu, ce qui reste à
              // confirmer, et **le champ qui décide** (le plus faible).
              const bilan = bilanConfiance(ex?.readability, undefined, langue);
              return (
              <Card key={d.id} hover className="p-4">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-lg"><FeatureIcon name={folderIcon(d.folder)} size={20} /></div><div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-800">{d.name}</p><p className="text-xs text-slate-500">{relativeTime(d.uploadedAt, langue)} · {d.uploadSource === "client" ? "Client" : tr("documents.source.cabinet")}</p></div></div>
                  <Badge tone={STATUS_DOC[d.docStatus ?? "non_classe"].tone}>{tr(STATUS_DOC[d.docStatus ?? "non_classe"].cle)}</Badge>
                </div>
                {d.exercise && <p className="mt-2 text-xs text-slate-500">{d.exercise} · {d.month ? MONTHS[d.month - 1] : "—"} · {folderLabel(d.folder, langue)}</p>}
                {/* Données extraites — lisibilité explicite */}
                {ex && (
                  <div className="mt-2 rounded-lg border border-slate-100 p-2">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{tr("documents.carte.donnees")}</p>
                    {bilan.lus === 0 ? (
                      <p className="mt-1 flex items-start gap-1 text-[11px] text-rose-700"><AlertOctagon size={11} className="mt-0.5 shrink-0" /> {tr("documents.carte.aucune", { nombre: bilan.illisibles })}</p>
                    ) : (
                      <dl className="mt-1 space-y-0.5">
                        {Object.entries(ex.fields).slice(0, 4).map(([k, v]) => (
                          <div key={k} className="flex justify-between text-[11px]"><dt className="text-slate-500">{k}</dt><dd className="truncate font-semibold text-slate-700">{v}</dd></div>
                        ))}
                        {Object.keys(ex.fields).length > 4 && <p className="text-[10px] text-slate-500">{tr("documents.carte.autres", { nombre: Object.keys(ex.fields).length - 4 })}</p>}
                      </dl>
                    )}
                    {/* P106 — ce qui manque n'est pas ce qui est incertain : un
                        montant absent n'a pas de pourcentage, il a une saisie. */}
                    {bilan.manque.length > 0 && (
                      <p className="mt-1.5 flex items-start gap-1 text-[10px] font-semibold text-rose-700">
                        <AlertOctagon size={10} className="mt-0.5 shrink-0" /> {tr("documents.carte.manque", { champs: bilan.manque.join(langue === "en" ? " and " : " et ") })}
                      </p>
                    )}
                    {/* P100 — la moyenne ne suffit pas à qualifier une pièce : le
                        champ le plus faible est nommé, et le verdict est le sien. */}
                    {bilan.lus > 0 && (
                      <p className={`mt-1.5 flex flex-wrap items-center gap-1 text-[10px] ${bilan.verdict === "a_confirmer" ? "text-amber-700" : "text-slate-500"}`}>
                        {bilan.aConfirmer > 0
                          ? <><CircleQuestionMark size={10} /> {tr("documents.carte.faibleConfirmer", { nombre: bilan.aConfirmer, champ: bilan.plusFaible?.label ?? "—", confiance: bilan.plusFaible?.confidence ?? 0 })}</>
                          : <>{tr("documents.carte.faible", { champ: bilan.plusFaible?.label ?? "—", confiance: bilan.plusFaible?.confidence ?? 0, moyenne: bilan.moyenne ?? 0 })}</>}
                      </p>
                    )}
                  </div>
                )}
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <Button size="sm" variant="outline" onClick={() => setViewerDoc(d)}><Eye size={13} /> {tr("documents.action.voir")}</Button>
                  {!ex && <Button size="sm" onClick={() => doExtract(d)}><Wand2 size={13} /> {tr("documents.action.lire")}</Button>}
                  {ex && <Button size="sm" onClick={() => setEditDoc(d)}><Pencil size={13} /> {tr("documents.action.donnees")}</Button>}
                  {hasPermission(user?.role, "accounting.create") && (d.folder === "achat" || d.folder === "vente") && !d.linkedEntryId && d.docStatus !== "comptabilise" && d.docStatus !== "archive" && d.status !== "archived" && <Button size="sm" variant="outline" onClick={() => setEditDoc(d)}>{tr("documents.action.comptabiliser")}</Button>}
                  {d.docStatus === "non_classe" && <Button size="sm" variant="outline" onClick={() => setReclassify(d.id)}><RefreshCw size={13} /> {tr("documents.action.classer")}</Button>}
                  {/* P29 — fermer une pièce : jusqu'ici rien ne permettait de la sortir de la liste des travaux. */}
                  {d.docStatus !== "archive" && d.docStatus !== "non_classe" && (
                    <Button size="sm" variant="outline" onClick={() => { setDocStatus(d.id, "archive"); toast(tr("documents.toast.archive"), tr("documents.toast.archiveDetail"), "success"); }}>
                      <Archive size={13} /> {tr("documents.action.archiver")}
                    </Button>
                  )}

                </div>
              </Card>
            ); })}</div>
          )}
        </div>
      </div>
      {/* P109 — la demande est montrée avant de partir : objet, période, échéance, corps. */}
      <Modal open={demande} onClose={() => setDemande(false)} title={tr("documents.demande.titre")}>
        {projet && (
          <div className="space-y-3">
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
              {tr("documents.demande.notice")}
            </p>
            <Field label={tr("documents.demande.objet")}><Input aria-label={tr("documents.demande.objetAria")} value={projet.objet} readOnly /></Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={tr("documents.demande.periode")}><Input aria-label={tr("documents.demande.periodeAria")} value={projet.periode} readOnly /></Field>
              <Field label={tr("documents.demande.echeance")}><Input aria-label={tr("documents.demande.echeanceAria")} value={projet.echeance} readOnly /></Field>
            </div>
            <div>
              <p className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-500">{tr("documents.demande.message")}</p>
              <pre className="max-h-56 overflow-auto whitespace-pre-wrap rounded-xl border border-slate-100 bg-slate-50 p-3 text-[11px] text-slate-700">{projet.corps}</pre>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setDemande(false)}>{tr("documents.annuler")}</Button>
              <Button onClick={demanderComplements}>{tr("documents.demande.envoyer")}</Button>
            </div>
          </div>
        )}
      </Modal>
      <UploadModal open={uploadOpen} onClose={() => setUploadOpen(false)} companyId={companyId!} defaultExercise={String(new Date().getFullYear())} defaultMonth={new Date().getMonth() + 1} />
      {reclassify && <ReclassifyModal docId={reclassify} current={{ exercise: db.documents.find((d) => d.id === reclassify)?.exercise || String(new Date().getFullYear()), month: db.documents.find((d) => d.id === reclassify)?.month || new Date().getMonth() + 1, folder: db.documents.find((d) => d.id === reclassify)?.folder || "achat", category: db.documents.find((d) => d.id === reclassify)?.category || "other" }} onClose={() => setReclassify(null)} />}
      <AnimatePresence>{editDoc && <ExtractionEditor doc={db.documents.find((d) => d.id === editDoc.id) || editDoc} onClose={() => setEditDoc(null)} />}</AnimatePresence>
      <AnimatePresence>{viewerDoc && <DocumentViewer doc={db.documents.find((d) => d.id === viewerDoc.id) || viewerDoc} onClose={() => setViewerDoc(null)} />}</AnimatePresence>
    </Page>
  );
}
/** Éditeur des données extraites — complétion manuelle des champs illisibles. */
function ExtractionEditor({ doc, onClose }: { doc: DocumentItem; onClose: () => void }) {
  const langue = useDB().preferences.langue;
  const { user } = useAuth();
  const tr = texteur(langue);
  const ex = doc.extraction;
  const read = ex?.readability || {};
  const bilanEditor = bilanConfiance(read, undefined, langue);
  const [values, setValues] = useState<Record<string, string>>(ex?.fields || {});
  return (
    <Modal open onClose={onClose} title={tr("documents.editor.titre", { nom: doc.name })} size="lg">
      <div className="mb-4 flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-700">
        <AlertTriangle size={14} className="mt-0.5 shrink-0" />
        <span>
          {tr("documents.editor.aide")}
        </span>
      </div>
      {langue === "en" && <p className="mb-3 text-xs text-slate-600">{tr("documents.editor.notesOrigine")}</p>}
      <div className="space-y-2">
        {OCR_FIELD_DEFS.map((def) => {
          const st = read[def.key]?.status || "missing";
          const style = READ_STYLE[st];
          const value = values[def.key] ?? "";
          return (
            <div key={def.key} className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-100 px-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-slate-700">{libelleChampOcr(def.key, langue)}</p>
                <p className="text-[11px] text-slate-500">
                  {(read[def.key]?.note ? texteOcr(read[def.key].note!, langue) : "")
                    || (st === "read" ? tr("documents.editor.auto")
                      : st === "uncertain" ? tr("documents.editor.incertain", { confiance: read[def.key]?.confidence ?? 0 })
                      : st === "unreadable" ? tr("documents.editor.illisible")
                      : tr("documents.editor.absent"))}
                </p>
              </div>
              <Badge tone={style.tone}>{style.icon} {tr(style.cle)}</Badge>
              <Input aria-label={libelleChampOcr(def.key, langue)}
                value={value}
                onChange={(e) => setValues((p) => ({ ...p, [def.key]: e.target.value }))}
                placeholder={st === "read" ? "—" : tr("documents.editor.completer")}
                className="h-9 w-44"
              />
              <Button size="sm" variant="outline" onClick={() => setExtractionField(doc.id, def.key, value)} disabled={!value.trim()}>
                {tr("documents.enregistrer")}
              </Button>
            </div>
          );
        })}
      </div>
      {ex?.warnings && ex.warnings.length > 0 && (
        <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50 p-3">
          <p className="mb-1 text-xs font-bold uppercase text-slate-500">{tr("documents.editor.diagnostic")}</p>
          {ex.warnings.map((w, i) => <p key={i} className="text-[11px] text-slate-500">· {texteOcr(w, langue)}</p>)}
          {/* P100 — la moyenne seule excuse le champ faible : ici, elle est
              toujours accompagnée du champ qui décide. */}
          <p className="mt-1 text-[11px] text-slate-500">
            {tr("documents.editor.moteur", { moteur: ex.engine || "—", moyenne: bilanEditor.moyenne ?? ex.confidence })}
            {bilanEditor.pondere !== null && bilanEditor.pondere !== bilanEditor.moyenne ? tr("documents.editor.pondere", { valeur: bilanEditor.pondere }) : ""}
            {bilanEditor.plusFaible ? tr("documents.editor.faible", { champ: bilanEditor.plusFaible.label, confiance: bilanEditor.plusFaible.confidence }) : ""}
          </p>
          <p className={`mt-1 text-[11px] font-medium ${bilanEditor.verdict === "incomplet" ? "text-rose-700" : bilanEditor.verdict === "a_confirmer" ? "text-amber-700" : bilanEditor.verdict === "sur" ? "text-emerald-700" : "text-slate-600"}`}>
            {bilanEditor.phrase}
          </p>
        </div>
      )}
      <DoublonsPiece key={doc.id} doc={doc} />
      {hasPermission(user?.role, "accounting.create") && (doc.folder === "achat" || doc.folder === "vente") && !doc.linkedEntryId && doc.docStatus !== "comptabilise" && doc.docStatus !== "archive" && doc.status !== "archived" && <BrouillonPiece key={doc.id} docId={doc.id} companyId={doc.companyId} nature={doc.folder} successText={tr("documents.toast.ecriture")} />}
      <div className="mt-4 flex justify-end"><Button onClick={onClose}>{tr("documents.editor.fermer")}</Button></div>
    </Modal>
  );
}
function UploadModal({ open, onClose, companyId, defaultExercise, defaultMonth }: { open: boolean; onClose: () => void; companyId: string; defaultExercise: string; defaultMonth: number }) {
  const langue = useDB().preferences.langue;
  const tr = texteur(langue);
  const MONTHS = months(langue);
  const [files, setFiles] = useState<FileList | null>(null);
  const [ex, setEx] = useState(defaultExercise);
  const [m, setM] = useState(defaultMonth);
  const [f, setF] = useState<DocFolder>("achat");
  const [busy, setBusy] = useState(false);
  const doUpload = async () => {
    if (!files) return;
    setBusy(true);
    for (const file of Array.from(files)) {
      const id = addDocument(companyId, { name: file.name, size: file.size, file, exercise: ex, month: m, folder: f });
      // Lecture réelle du contenu — aucune valeur inventée
      await runOcr(id);
    }
    setFiles(null); setBusy(false); onClose();
  };
  return (
    <Modal open={open} onClose={onClose} title={tr("documents.upload.titre")}>
      <div className="space-y-4">
        <div className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-700"><AlertTriangle size={14} className="mt-0.5 shrink-0" /> {tr("documents.upload.explication")}</div>
        <p className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-900">{tr("documents.upload.memoire")}</p>
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed py-8 hover:border-indigo-300 hover:bg-slate-50">
          <UploadCloud size={26} className="mb-2 text-indigo-600" /><p className="text-sm font-semibold text-slate-700">{files ? tr("documents.upload.fichiers", { nombre: files.length }) : tr("documents.upload.choisir")}</p>
          <input type="file" multiple className="hidden" onChange={(e) => setFiles(e.target.files)} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <Field label={tr("documents.champ.exercice")}><Input value={ex} onChange={(e) => setEx(e.target.value)} placeholder="2026" /></Field>
          <Field label={tr("documents.champ.mois")}><Select value={m} onChange={(e) => setM(Number(e.target.value))}>{MONTHS.map((mo, i) => <option key={i} value={i + 1}>{mo}</option>)}</Select></Field>
        </div>
        <Field label={tr("documents.champ.categorie")}><Select value={f} onChange={(e) => setF(e.target.value as DocFolder)}>{FOLDERS.map((fo) => <option key={fo.id} value={fo.id}>{tr(fo.cle)}</option>)}</Select></Field>
        <div className="flex justify-end gap-2"><Button variant="outline" onClick={onClose}>{tr("documents.annuler")}</Button><Button onClick={doUpload} disabled={!files || busy}><UploadCloud size={15} /> {busy ? tr("documents.upload.lecture") : tr("documents.upload.titre")}</Button></div>
      </div>
    </Modal>
  );
}
const DOC_CATEGORIES: { id: DocumentItem["category"]; cle: Cle }[] = [
  { id: "invoice", cle: "documents.nature.invoice" },
  { id: "receipt", cle: "documents.nature.receipt" },
  { id: "bank", cle: "documents.nature.bank" },
  { id: "contract", cle: "documents.nature.contract" },
  { id: "legal", cle: "documents.nature.legal" },
  { id: "tax", cle: "documents.nature.tax" },
  { id: "social", cle: "documents.nature.social" },
  { id: "other", cle: "documents.nature.other" },
];

function ReclassifyModal({ docId, current, onClose }: { docId: string; current: { exercise: string; month: number; folder: DocFolder; category: DocumentItem["category"] }; onClose: () => void }) {
  const langue = useDB().preferences.langue;
  const tr = texteur(langue);
  const MONTHS = months(langue);
  const [ex, setEx] = useState(current.exercise);
  const [m, setM] = useState(current.month);
  const [f, setF] = useState<DocFolder>(current.folder);
  const [cat, setCat] = useState<DocumentItem["category"]>(current.category);
  return (
    <Modal open onClose={onClose} title={tr("documents.reclasser")}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label={tr("documents.champ.exercice")}><Input value={ex} onChange={(e) => setEx(e.target.value)} /></Field>
          <Field label={tr("documents.champ.mois")}><Select value={m} onChange={(e) => setM(Number(e.target.value))}>{MONTHS.map((mo, i) => <option key={i} value={i + 1}>{mo}</option>)}</Select></Field>
        </div>
        <Field label={tr("documents.champ.categorie")}><Select value={f} onChange={(e) => setF(e.target.value as DocFolder)}>{FOLDERS.map((fo) => <option key={fo.id} value={fo.id}>{tr(fo.cle)}</option>)}</Select></Field>
        <Field label={tr("documents.champ.nature")} hint={tr("documents.champ.natureAide")}>
          <Select value={cat} onChange={(e) => setCat(e.target.value as DocumentItem["category"])}>
            {DOC_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{tr(c.cle)}</option>)}
          </Select>
        </Field>
        <div className="flex justify-end gap-2"><Button variant="outline" onClick={onClose}>{tr("documents.annuler")}</Button><Button onClick={() => { reclassifyDocument(docId, ex, m, f); setDocCategory(docId, cat); onClose(); }}>{tr("documents.enregistrer")}</Button></div>
      </div>
    </Modal>
  );
}
