import { useMemo, useState } from "react";
import { FileSpreadsheet, Plus, Trash2, ArrowLeft, Upload, Wand2, ShieldCheck, FileDown, CheckCircle2, Layers } from "lucide-react";
import { companiesForUser } from "../lib/scope";
import { touchesClavier } from "../lib/clavier";
import { useDB } from "../lib/store";
import { useAuth } from "../lib/auth";
import { Page } from "../components/Layout";
import { Card, Button, Badge, EmptyState, StatCard, Modal, Field, Input, Select, Tabs, Spinner } from "../components/ui";
import { createFSSession, setFSBalances, setFSAudit, setFSPatch, setFSCoherence, setFSExported, deleteFSSession } from "../lib/actions";
import { readAny, detectColumns, normalize } from "../lib/universalImport";
import { auditWorkbook, patchWorkbook, downloadWorkbookWb } from "../lib/reconstitution";
import { runCoherenceChecks } from "../lib/liasseEngine";
import { exportLiasseXlsx } from "../lib/liasse";
import { liquidationOptionsDossier } from "../lib/liasseLiquidation";
import { formatDate, relativeTime } from "../lib/format";
import type { FSSession, FSStatus } from "../lib/types";
import type { BadgeTone } from "../components/ui";
import { toast } from "../lib/toast";
import { useOngletUrl } from "../lib/useOngletUrl";

const STATUS: Record<FSStatus, { tone: BadgeTone; label: string; pct: number }> = { a_demarrer: { tone: "slate", label: "À démarrer", pct: 5 }, balances_importees: { tone: "sky", label: "Balances importées", pct: 30 }, modele_analyse: { tone: "violet", label: "Modèle analysé", pct: 55 }, etat_edite: { tone: "indigo", label: "État édité", pct: 75 }, controle: { tone: "amber", label: "Contrôlé", pct: 90 }, exporte: { tone: "emerald", label: "Exporté", pct: 100 } };

/** P82 — les onglets vivent dans l'URL : `?onglet=` (liste validante). */
const ONGLETS: string[] = ["balances", "modele", "controles", "journal"];
const ONGLETS_DEFAUT = "balances";

export default function StatementsWorkshop() {
  const db = useDB();
  const { user } = useAuth();
  const [open, setOpen] = useState<string | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const [form, setForm] = useState({ companyId: "", exercise: String(new Date().getFullYear()) });
  const sessions = useMemo(() => db.fsSessions.filter((s) => s.organizationId === user?.organizationId).sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt)), [db.fsSessions, user]);
  const companies = companiesForUser(db, user);
  const current = sessions.find((s) => s.id === open);
  const counts = { total: sessions.length, exporte: sessions.filter((s) => s.status === "exporte").length, controle: sessions.filter((s) => ["controle", "exporte"].includes(s.status)).length, enCours: sessions.filter((s) => !["exporte"].includes(s.status)).length };
  const avgScore = sessions.filter((s) => s.coherenceScore != null).length ? Math.round(sessions.reduce((s, x) => s + (x.coherenceScore || 0), 0) / sessions.filter((s) => s.coherenceScore != null).length) : 0;
  const create = () => { if (!form.companyId) { toast("Sélectionnez une entreprise."); return; } const c = companies.find((x) => x.id === form.companyId)!; const id = createFSSession(form.companyId, form.exercise, `${c.name} — Exercice ${form.exercise}`); setNewOpen(false); setOpen(id); };
  return (
    <Page>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-black tracking-tight text-slate-900">Atelier d'états financiers</h2><p className="text-sm text-slate-500">Édition indépendante par entreprise × exercice</p></div><Button onClick={() => { setForm({ companyId: companies[0]?.id || "", exercise: String(new Date().getFullYear()) }); setNewOpen(true); }}><Plus size={15} /> Nouvelle session</Button></div>
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4"><StatCard title="Sessions" value={String(counts.total)} icon={<FileSpreadsheet size={18} />} tone="indigo" /><StatCard title="En cours" value={String(counts.enCours)} icon={<Layers size={18} />} tone="amber" /><StatCard title="Contrôlées" value={String(counts.controle)} icon={<ShieldCheck size={18} />} tone="sky" /><StatCard title="Cohérence moy." value={`${avgScore}%`} icon={<CheckCircle2 size={18} />} tone="emerald" /></div>
      {sessions.length === 0 ? <EmptyState icon={<FileSpreadsheet />} title="Aucune session" description="Créez une session d'édition." action={<Button onClick={() => setNewOpen(true)}><Plus size={15} /> Nouvelle session</Button>} /> : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{sessions.map((s) => { const c = companies.find((x) => x.id === s.companyId); const st = STATUS[s.status]; return (<Card key={s.id} hover className="cursor-pointer p-5" onClick={() => setOpen(s.id)} {...touchesClavier(() => setOpen(s.id))}><div className="flex items-start justify-between"><div className="flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white"><FileSpreadsheet size={18} /></div><div><p className="font-bold text-slate-800">{c?.name || "Entreprise"}</p><p className="text-xs text-slate-500">Exercice {s.exercise}</p></div></div><Badge tone={st.tone}>{st.label}</Badge></div><div className="mt-4 flex items-center justify-between text-xs text-slate-500"><span>Cohérence</span><span className={`font-bold ${s.coherenceScore == null ? "text-slate-500" : (s.coherenceScore || 0) >= 80 ? "text-emerald-700" : (s.coherenceScore || 0) >= 60 ? "text-amber-700" : "text-rose-700"}`}>{s.coherenceScore == null ? "—" : `${s.coherenceScore}%`}</span></div><div className="mt-3 flex items-center justify-between"><div className="h-1.5 flex-1 rounded-full bg-slate-100"><div className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500" style={{ width: `${st.pct}%` }} /></div><button onClick={(e) => { e.stopPropagation(); deleteFSSession(s.id); }} aria-label="Supprimer cette session" className="ml-3 text-slate-500 hover:text-rose-700"><Trash2 size={15} /></button></div><p className="mt-2 text-[11px] text-slate-500">{relativeTime(s.updatedAt)}</p></Card>); })}</div>
      )}
      {current && <SessionEditor session={current} onClose={() => setOpen(null)} />}
      <Modal open={newOpen} onClose={() => setNewOpen(false)} title="Nouvelle session d'états financiers"><div className="space-y-4"><Field label="Entreprise" required><Select value={form.companyId} onChange={(e) => setForm({ ...form, companyId: e.target.value })}><option value="">—</option>{companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field><Field label="Exercice" required><Input value={form.exercise} onChange={(e) => setForm({ ...form, exercise: e.target.value })} /></Field><div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setNewOpen(false)}>Annuler</Button><Button onClick={create}>Créer</Button></div></div></Modal>
    </Page>
  );
}

function SessionEditor({ session, onClose }: { session: FSSession; onClose: () => void }) {
  const db = useDB();
  const company = db.companies.find((c) => c.id === session.companyId);
  const [tab, choisirOnglet] = useOngletUrl(ONGLETS, ONGLETS_DEFAUT);
  const [busy, setBusy] = useState(false);
  const [patched, setPatched] = useState<{ patched: number; preserved: number } | null>(null);
  const onImportBalances = async (file: File | null) => { if (!file) return; setBusy(true); try { const g = await readAny(file); const cols = detectColumns(g); const norm = normalize(cols, g); setFSBalances(session.id, norm.balanceN, norm.balanceN1); choisirOnglet("modele"); } catch (e) { toast("Import impossible :\n\n" + ((e as Error)?.message || String(e))); } setBusy(false); };
  const onAuditModel = async (file: File | null) => { if (!file) return; setBusy(true); try { const a = await auditWorkbook(file); setFSAudit(session.id, { fileName: a.fileName, sheets: a.sheetNames.length, formulas: a.formulas, matchedKeySheets: a.matchedKeySheets }); choisirOnglet("modele"); } catch (e) { toast("Audit impossible :\n\n" + ((e as Error)?.message || String(e))); } setBusy(false); };
  const onPatchModel = async (file: File | null) => { if (!file) return; if (!session.balanceN.length) { toast("Importez d'abord les balances."); return; } setBusy(true); try { const res = await patchWorkbook(file, session.balanceN.reduce<Record<string, string | number>>((m, r, i) => { const row = i + 2; m[`BALANCE N!A${row}`] = r.code; m[`BALANCE N!C${row}`] = r.debit; m[`BALANCE N!D${row}`] = r.credit; return m; }, {})); await downloadWorkbookWb(res.workbook, `etat_${company?.name || "etat"}.xlsx`); setFSPatch(session.id, { patched: res.patched, preserved: res.preserved, errors: res.errors }); setPatched({ patched: res.patched, preserved: res.preserved }); } catch (e) { toast("Édition impossible :\n\n" + ((e as Error)?.message || String(e))); } setBusy(false); };
  const onRunChecks = () => { if (!session.balanceN.length) { toast("Importez d'abord la balance N."); return; } const report = runCoherenceChecks(session.balanceN1, session.balanceN); setFSCoherence(session.id, report.score); choisirOnglet("controles"); };
  // P53 — la feuille « Liquidation » de la liasse exportée depuis l'atelier
  // portait un IS calculé sans crédit N-1, sans retraitements et sans déficits :
  // la page Liasse la remplissait, l'atelier non. Même composition désormais.
  const onExportLiasse = async () => { setBusy(true); try { const report = runCoherenceChecks(session.balanceN1, session.balanceN); const liquidation = liquidationOptionsDossier({ exercise: session.exercise, declarations: db.taxDeclarations.filter((d) => d.companyId === session.companyId), taxAdjustments: db.taxAdjustments.filter((a) => a.companyId === session.companyId) }); await exportLiasseXlsx({ name: company?.name || "—", nif: company?.nif || "—", rccm: company?.rccm || "—", form: company?.legalForm || "—", exercise: session.exercise, currency: "FCFA (XOF)" }, session.balanceN1, session.balanceN, report.lines.map((l) => ({ id: l.cat + l.ref, title: l.label, sheet: l.sheet, expected: l.noteN, actual: l.etatN, diff: l.ecartN, status: l.status === "OK!" ? "ok" : "blocking", detail: l.detail })), { liquidation }); setFSExported(session.id); toast("Liasse générée et exportée."); } catch (e) { toast("Export impossible :\n\n" + ((e as Error)?.message || String(e))); } setBusy(false); };
  const sess = db.fsSessions.find((s) => s.id === session.id) || session;
  return (
    <Modal open onClose={onClose} title={`${company?.name} — Exercice ${sess.exercise}`} size="xl">
      <div className="mb-4 flex flex-wrap items-center gap-2"><Badge tone={STATUS[sess.status].tone}>{STATUS[sess.status].label}</Badge><span className="text-xs text-slate-500">{sess.balanceN.length} comptes N · {sess.balanceN1.length} N-1 · cohérence {sess.coherenceScore == null ? "—" : `${sess.coherenceScore}%`}</span><button onClick={onClose} className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-indigo-600"><ArrowLeft size={13} /> Retour</button></div>
      <div className="mb-4"><Tabs active={tab} onChange={choisirOnglet} tabs={[{ id: "balances", label: "Balances" }, { id: "modele", label: "Modèle & édition" }, { id: "controles", label: "Contrôles" }, { id: "journal", label: "Journal" }]} /></div>
      {tab === "balances" && (<div className="space-y-4"><div className="grid grid-cols-2 gap-3"><div className="rounded-xl border border-slate-100 p-3"><p className="text-xs text-slate-500">Balance N</p><p className="font-bold text-slate-800">{sess.balanceN.length} comptes</p></div><div className="rounded-xl border border-slate-100 p-3"><p className="text-xs text-slate-500">Balance N-1</p><p className="font-bold text-slate-800">{sess.balanceN1.length} comptes</p></div></div><label className="flex w-full cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed py-8 hover:border-indigo-300">{busy ? <Spinner className="text-indigo-600" /> : <Upload size={24} className="mb-2 text-indigo-600" />}<p className="text-sm font-semibold text-slate-700">Importer la balance (Excel/CSV)</p><input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => onImportBalances(e.target.files?.[0] || null)} /></label></div>)}
      {tab === "modele" && (<div className="space-y-4">{sess.auditSummary && <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-3 text-sm"><p className="font-semibold text-emerald-700">Modèle analysé : {sess.auditSummary.fileName}</p><p className="text-xs text-slate-500">{sess.auditSummary.sheets} feuilles · {sess.auditSummary.formulas} formules</p></div>}<div className="flex flex-wrap gap-2"><label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"><Wand2 size={16} /> Auditer un modèle<input type="file" accept=".xlsx,.xls" className="hidden" onChange={(e) => onAuditModel(e.target.files?.[0] || null)} /></label><label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"><FileSpreadsheet size={16} /> Éditer (patch)<input type="file" accept=".xlsx,.xls" className="hidden" onChange={(e) => onPatchModel(e.target.files?.[0] || null)} /></label></div>{patched && <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-3 text-sm text-indigo-700"><CheckCircle2 size={15} className="mb-0.5 inline" /> {patched.patched} entrée(s) renseignée(s), {patched.preserved} formule(s) préservée(s).</div>}</div>)}
      {tab === "controles" && (<div className="space-y-4"><div className="flex items-center justify-between"><p className="text-sm text-slate-500">Score : <b className="text-slate-800">{sess.coherenceScore == null ? "—" : `${sess.coherenceScore}%`}</b></p><Button size="sm" onClick={onRunChecks}><ShieldCheck size={14} /> Relancer</Button></div><Button variant="outline" onClick={onExportLiasse}><FileDown size={15} /> Exporter la liasse</Button></div>)}
      {tab === "journal" && (<div className="space-y-2 max-h-72 overflow-y-auto">{sess.history.map((h) => <div key={h.id} className="flex items-start gap-2 text-xs"><span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-indigo-500" /><div><p className="text-slate-700">{h.label}</p><p className="text-slate-500">{formatDate(h.at)}</p></div></div>)}</div>)}
    </Modal>
  );
}
