import { useState } from "react";
import { FileInput, Plus, Trash2, Play, Receipt, ClipboardList, CheckCircle2, CreditCard, Library } from "lucide-react";
import { useDB } from "../lib/store";
import { useCompanyScope, Page } from "../components/Layout";
import { Card, Button, Badge, EmptyState, SectionHeading, StatCard, Modal, Field, Input, Select, Tabs } from "../components/ui";
import {
  createDocumentRequest, deleteDocumentRequest, setDocumentRequestStatus,
  createEntryTemplate, runEntryTemplate, runAllEntryTemplates, deleteEntryTemplate,
  createTaxPaymentRequest, markTaxPaymentPaid,
  setClientRequestStatus,
  activateTemplate, runTemplateWithAmount,
} from "../lib/actions";
import { STATUS_TONES, libelleStatutDemande } from "../lib/clientCatalog";
import { TEMPLATE_CATEGORIES } from "../lib/entryTemplates";
import { availableTemplates } from "../lib/actions";
import { fcfa, formatDate, relativeTime } from "../lib/format";
import type { Journal, Account, DocumentRequest, EntryTemplate, TaxPaymentRequest, ClientRequest, ClientRequestStatus } from "../lib/types";
import { toast } from "../lib/toast";
import { useFiltreUrl, useOngletUrl } from "../lib/useOngletUrl";
import { filtrerCatalogue, raisonListeVide } from "../lib/bibliotheque";
import { raisonSansDossier, raisonVideDemandes } from "../lib/videDemandes";
import { texteur, type Cle } from "../lib/i18n";

type Recurring = DocumentRequest["recurring"];

/** P105 — les catégories du catalogue, valeurs valides du filtre `?categorie=`. */
const CATEGORIES_MODELE = TEMPLATE_CATEGORIES.map((c) => c.id);

const CATS: { id: string; cle: Cle }[] = [
  { id: "ventes", cle: "demandes.categorie.ventes" },
  { id: "achats", cle: "demandes.categorie.achats" },
  { id: "banque", cle: "demandes.categorie.banque" },
  { id: "caisse", cle: "demandes.categorie.caisse" },
  { id: "paie", cle: "demandes.categorie.paie" },
  { id: "social", cle: "demandes.categorie.social" },
  { id: "fiscal", cle: "demandes.categorie.fiscal" },
  { id: "stocks", cle: "demandes.categorie.stocks" },
  { id: "immobilisations", cle: "demandes.categorie.immobilisations" },
];

const DOC_REQUEST_STATUS_LABELS: Record<"to_request" | "sent" | "partial" | "received" | "overdue", Cle> = {
  to_request: "demandes.statut.to_request",
  sent: "demandes.statut.sent",
  partial: "demandes.statut.partial",
  received: "demandes.statut.received",
  overdue: "demandes.statut.overdue",
};

const RECURRENCE_LABELS: Record<Recurring, Cle> = {
  none: "demandes.recurrence.none",
  monthly: "demandes.recurrence.monthly",
  quarterly: "demandes.recurrence.quarterly",
  yearly: "demandes.recurrence.yearly",
};

/** P82 — les onglets vivent dans l'URL : `?onglet=` (liste validante). */
const ONGLETS: string[] = ["docs", "templates", "library", "tax", "client"];
const ONGLETS_DEFAUT = "docs";

export default function Requests() {
  const db = useDB();
  const langue = db.preferences.langue;
  const tr = texteur(langue);
  const { id: companyId } = useCompanyScope();
  const [tab, choisirOnglet] = useOngletUrl(ONGLETS, ONGLETS_DEFAUT);
  const company = db.companies.find((c) => c.id === companyId);
  const docReqs = db.documentRequests.filter((r) => r.companyId === companyId);
  // Correction LOT 11 : les modèles partagés (companyId null) sont visibles de toutes les entreprises
  const templates = availableTemplates(db, companyId!);
  const taxPay = db.taxPaymentRequests.filter((r) => r.companyId === companyId);
  const clientReqs = db.clientRequests.filter((r) => r.companyId === companyId).sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt));
  if (!company) {
    const sans = raisonSansDossier(langue);
    return <Page><EmptyState icon={<ClipboardList />} title={sans.titre} description={sans.description} /></Page>;
  }
  return (
    <Page>
      <div className="mb-5"><h2 className="text-xl font-black tracking-tight text-slate-900">{tr("demandes.titre", { nom: company.tradeName || company.name })}</h2><p className="text-sm text-slate-500">{tr("demandes.sousTitre")}</p></div>
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard title={tr("demandes.docsCourt")} value={String(docReqs.length)} icon={<FileInput size={18} />} tone="indigo" />
        <StatCard title={tr("demandes.modeles")} value={String(templates.length)} icon={<Plus size={18} />} tone="violet" />
        <StatCard title={tr("demandes.paiements")} value={String(taxPay.length)} icon={<CreditCard size={18} />} tone="amber" />
        <StatCard title={tr("demandes.clients")} value={String(clientReqs.length)} icon={<ClipboardList size={18} />} tone="sky" />
      </div>
      <div className="mb-6"><Tabs active={tab} onChange={choisirOnglet} tabs={[{ id: "docs", label: tr("demandes.docs") }, { id: "templates", label: tr("demandes.mesModeles") }, { id: "library", label: tr("demandes.bibliotheque"), icon: <Library size={15} /> }, { id: "tax", label: tr("demandes.paiements") }, { id: "client", label: tr("demandes.clients") }]} /></div>
      {tab === "docs" && <DocRequestsTab companyId={company.id} items={docReqs} journals={db.journals.filter((j) => j.companyId === company.id)} />}
      {tab === "templates" && <TemplatesTab companyId={company.id} items={templates} accounts={db.accounts.filter((a) => a.postable)} journals={db.journals.filter((j) => j.companyId === company.id)} />}
      {tab === "library" && <LibraryTab companyId={company.id} active={templates} all={db.entryTemplates} />}
      {tab === "tax" && <TaxPayTab companyId={company.id} items={taxPay} />}
      {tab === "client" && <ClientReqsTab items={clientReqs} />}
    </Page>
  );
}

/* ---- Demandes documentaires (cabinet -> client) ---- */
function DocRequestsTab({ companyId, items, journals }: { companyId: string; items: DocumentRequest[]; journals: Journal[] }) {
  const langue = useDB().preferences.langue;
  const tr = texteur(langue);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ category: "ventes", docType: "", periodLabel: "", journalId: "", accountCode: "", dueDate: new Date().toISOString().slice(0, 10), recurring: "monthly" as Recurring, message: "" });
  // P116 — le vide dit ce qu'est la liste, d'où elle vient, et le geste.
  const vide = raisonVideDemandes("docs", langue);
  return (
    <Card className="p-5">
      <SectionHeading title={tr("demandes.docs")} subtitle={tr("demandes.docs.explication")} action={<Button size="sm" onClick={() => setOpen(true)}><Plus size={15} /> {tr("demandes.docs.demander")}</Button>} />
      {items.length === 0 ? (
        <EmptyState
          icon={<FileInput />}
          title={vide.titre}
          description={vide.description}
          action={vide.geste ? <Button size="sm" onClick={() => setOpen(true)}><Plus size={15} /> {vide.geste}</Button> : undefined}
        />
      ) : (
        <div className="space-y-2">{items.map((r) => (
          <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 px-4 py-3">
            <div className="flex items-center gap-2"><Badge tone="indigo">{CATS.find((c) => c.id === r.category) ? tr(CATS.find((c) => c.id === r.category)!.cle) : r.category}</Badge><div><p className="font-semibold text-slate-800">{r.docType}</p><p className="text-xs text-slate-500">{tr("demandes.docs.periodeEcheance", { periode: r.periodLabel, date: formatDate(r.dueDate), recurrence: RECURRENCE_LABELS[r.recurring] ? tr(RECURRENCE_LABELS[r.recurring]) : r.recurring })}</p></div></div>
            <div className="flex items-center gap-2">
              {/* P29 — le cabinet peut enfin dire qu'une pièce est reçue ou la demande clôturée. */}
              <select
                value={r.status}
                onChange={(e) => { setDocumentRequestStatus(r.id, e.target.value as typeof r.status); toast(tr("demandes.docs.statutChange"), undefined, "success"); }}
                aria-label={tr("demandes.docs.statutAria", { nom: r.docType })}
                className="h-8 rounded-lg border border-slate-200 px-2 text-xs"
              >
                {(["to_request", "sent", "partial", "received", "overdue"] as const).map((st) => <option key={st} value={st}>{tr(DOC_REQUEST_STATUS_LABELS[st])}</option>)}
              </select>
              <button onClick={() => deleteDocumentRequest(r.id)} aria-label={tr("demandes.docs.supprimerAria", { nom: r.docType })} className="text-slate-500 hover:text-rose-700"><Trash2 size={15} /></button>
            </div>
          </div>
        ))}</div>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title={tr("demandes.docs.nouvelle")}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={tr("demandes.champ.categorie")}><Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{CATS.map((c) => <option key={c.id} value={c.id}>{tr(c.cle)}</option>)}</Select></Field>
          <Field label={tr("demandes.champ.type")} required><Input value={form.docType} onChange={(e) => setForm({ ...form, docType: e.target.value })} placeholder={tr("demandes.champ.typeExemple")} /></Field>
          <Field label={tr("demandes.champ.periode")}><Input value={form.periodLabel} onChange={(e) => setForm({ ...form, periodLabel: e.target.value })} placeholder="2026-02" /></Field>
          <Field label={tr("demandes.champ.journalOption")}><Select value={form.journalId} onChange={(e) => setForm({ ...form, journalId: e.target.value })}><option value="">—</option>{journals.map((j) => <option key={j.id} value={j.id}>{j.code} · {j.name}</option>)}</Select></Field>
          <Field label={tr("demandes.champ.echeance")}><Input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} /></Field>
          <Field label={tr("demandes.champ.recurrence")}><Select value={form.recurring} onChange={(e) => setForm({ ...form, recurring: e.target.value as Recurring })}><option value="none">{tr(RECURRENCE_LABELS.none)}</option><option value="monthly">{tr(RECURRENCE_LABELS.monthly)}</option><option value="quarterly">{tr(RECURRENCE_LABELS.quarterly)}</option><option value="yearly">{tr(RECURRENCE_LABELS.yearly)}</option></Select></Field>
        </div>
        <Field label={tr("demandes.champ.message")}><Input value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} placeholder={tr("demandes.champ.messageExemple")} /></Field>
        <div className="mt-4 flex justify-end gap-2"><Button variant="outline" onClick={() => setOpen(false)}>{tr("demandes.annuler")}</Button><Button onClick={() => { if (form.docType) { createDocumentRequest({ companyId, ...form, journalId: form.journalId || null, accountCode: form.accountCode || null }); setOpen(false); } }}>{tr("demandes.docs.envoyer")}</Button></div>
      </Modal>
    </Card>
  );
}

/* ---- Modèles d'écritures récurrentes ---- */
interface TplLine { accountId: string; label: string; debit: string; credit: string }
function TemplatesTab({ companyId, items, accounts, journals }: { companyId: string; items: EntryTemplate[]; accounts: Account[]; journals: Journal[] }) {
  const langue = useDB().preferences.langue;
  const [open, setOpen] = useState(false);
  const vide = raisonVideDemandes("templates", langue);
  const [name, setName] = useState("");
  const [journalId, setJournalId] = useState(journals[0]?.id || "");
  const [recurring, setRecurring] = useState<"none" | "monthly" | "yearly">("monthly");
  const [lines, setLines] = useState<TplLine[]>([{ accountId: "", label: "", debit: "", credit: "" }]);
  return (
    <Card className="p-5">
      <SectionHeading
        title="Modèles d'écritures"
        subtitle="Saisies récurrentes prêtes à l'emploi (loyer, abonnements…)"
        action={
          <div className="flex gap-2">
            {/* P29 — générer d'un coup toutes les écritures récurrentes du mois. */}
            {items.length > 0 && (
              <Button size="sm" variant="outline" onClick={() => {
                const n = runAllEntryTemplates(companyId);
                toast(`${n} écriture(s) générée(s)`, n > 0 ? "En brouillon : à vérifier puis valider." : "Aucun modèle exécutable (journal manquant ?).", n > 0 ? "success" : "warning");
              }}><Play size={14} /> Tout exécuter</Button>
            )}
            <Button size="sm" onClick={() => setOpen(true)}><Plus size={15} /> Modèle</Button>
          </div>
        }
      />
      {items.length === 0 ? (
        <EmptyState
          icon={<Plus />}
          title={vide.titre}
          description={vide.description}
          action={vide.geste ? <Button size="sm" onClick={() => setOpen(true)}><Plus size={15} /> {vide.geste}</Button> : undefined}
        />
      ) : (
        <div className="space-y-2">{items.map((t) => (
          <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 px-4 py-3">
            <div><p className="font-semibold text-slate-800">{t.name}</p><p className="text-xs text-slate-500">{t.recurring} · {t.lines.length} ligne(s){t.lastRun ? ` · dernière exécution ${relativeTime(t.lastRun)}` : ""}</p></div>
            <div className="flex items-center gap-2"><Button size="sm" variant="outline" onClick={() => { runEntryTemplate(t.id); toast("Écriture générée (brouillon)."); }}><Play size={13} /> Exécuter</Button><button onClick={() => deleteEntryTemplate(t.id)} aria-label={`Supprimer le modèle ${t.name}`} className="text-slate-500 hover:text-rose-700"><Trash2 size={15} /></button></div>
          </div>
        ))}</div>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title="Nouveau modèle d'écriture" size="lg">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Nom" required><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Loyer mensuel" /></Field>
            <Field label="Journal"><Select value={journalId} onChange={(e) => setJournalId(e.target.value)}>{journals.map((j) => <option key={j.id} value={j.id}>{j.code} · {j.name}</option>)}</Select></Field>
          </div>
          <Field label="Récurrence"><Select value={recurring} onChange={(e) => setRecurring(e.target.value as "none" | "monthly" | "yearly")}><option value="none">Ponctuelle</option><option value="monthly">Mensuelle</option><option value="yearly">Annuelle</option></Select></Field>
          <div className="space-y-2">{lines.map((l, i) => (
            <div key={i} className="grid grid-cols-[1fr_2fr_1fr_1fr_auto] gap-2">
              <Select aria-label={`Compte de la ligne ${i + 1}`} value={l.accountId} onChange={(e) => setLines((p) => p.map((x, idx) => idx === i ? { ...x, accountId: e.target.value } : x))}><option value="">Compte</option>{accounts.slice(0, 40).map((a) => <option key={a.code} value={a.code}>{a.code}</option>)}</Select>
              <Input aria-label={`Libellé de la ligne ${i + 1}`} value={l.label} onChange={(e) => setLines((p) => p.map((x, idx) => idx === i ? { ...x, label: e.target.value } : x))} placeholder="Libellé" />
              <Input aria-label={`Débit de la ligne ${i + 1}`} value={l.debit} onChange={(e) => setLines((p) => p.map((x, idx) => idx === i ? { ...x, debit: e.target.value } : x))} inputMode="numeric" placeholder="Débit" />
              <Input aria-label={`Crédit de la ligne ${i + 1}`} value={l.credit} onChange={(e) => setLines((p) => p.map((x, idx) => idx === i ? { ...x, credit: e.target.value } : x))} inputMode="numeric" placeholder="Crédit" />
              <button onClick={() => setLines((p) => p.filter((_, idx) => idx !== i))} aria-label={`Supprimer la ligne ${i + 1}`} className="text-slate-500 hover:text-rose-700"><Trash2 size={14} /></button>
            </div>
          ))}</div>
          <button onClick={() => setLines((p) => [...p, { accountId: "", label: "", debit: "", credit: "" }])} className="text-sm font-semibold text-indigo-600"><Plus size={14} className="inline" /> Ligne</button>
          <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setOpen(false)}>Annuler</Button><Button onClick={() => { if (name && journalId) { createEntryTemplate({ companyId, name, journalId, recurring, lines: lines.filter((l) => l.accountId).map((l) => ({ accountId: l.accountId, label: l.label, debit: parseInt(l.debit || "0", 10), credit: parseInt(l.credit || "0", 10) })) }); setOpen(false); setName(""); setLines([{ accountId: "", label: "", debit: "", credit: "" }]); } }}>Créer</Button></div>
        </div>
      </Modal>
    </Card>
  );
}

/* ---- Demandes de paiement fiscal ---- */
function TaxPayTab({ companyId, items }: { companyId: string; items: TaxPaymentRequest[] }) {
  const langue = useDB().preferences.langue;
  const [open, setOpen] = useState(false);
  const vide = raisonVideDemandes("tax", langue);
  const [form, setForm] = useState({ taxCode: "TVA", label: "", base: "", amount: "", dueDate: new Date().toISOString().slice(0, 10), method: "virement" });
  return (
    <Card className="p-5">
      <SectionHeading title="Paiements fiscaux" subtitle="Demandez au client de procéder à un règlement fiscal" action={<Button size="sm" onClick={() => setOpen(true)}><Plus size={15} /> Paiement</Button>} />
      {items.length === 0 ? (
        <EmptyState
          icon={<CreditCard />}
          title={vide.titre}
          description={vide.description}
          action={vide.geste ? <Button size="sm" onClick={() => setOpen(true)}><Plus size={15} /> {vide.geste}</Button> : undefined}
        />
      ) : (
        <div className="space-y-2">{items.map((r) => (
          <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 px-4 py-3">
            <div className="flex items-center gap-2"><Receipt size={16} className="text-indigo-600" /><div><p className="font-semibold text-slate-800">{r.label}</p><p className="text-xs text-slate-500">{r.taxCode} · {fcfa(r.amount)} · échéance {formatDate(r.dueDate)}</p></div></div>
            <div className="flex items-center gap-2">{r.status === "paid" ? <Badge tone="emerald"><CheckCircle2 size={11} /> Payé</Badge> : <Button size="sm" variant="outline" onClick={() => markTaxPaymentPaid(r.id)}>Marquer payé</Button>}</div>
          </div>
        ))}</div>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title="Demande de paiement fiscal">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Impôt"><Select value={form.taxCode} onChange={(e) => setForm({ ...form, taxCode: e.target.value })}><option value="TVA">TVA</option><option value="IS">IS / Acompte</option><option value="TPA">TPA</option><option value="TSPP">TSPP</option><option value="TFE">TFE</option></Select></Field>
          <Field label="Libellé" required><Input value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} placeholder="TVA mensuelle" /></Field>
          <Field label="Base (FCFA)"><Input value={form.base} onChange={(e) => setForm({ ...form, base: e.target.value })} inputMode="numeric" /></Field>
          <Field label="Montant (FCFA)" required><Input value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} inputMode="numeric" /></Field>
          <Field label="Échéance"><Input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} /></Field>
          <Field label="Mode"><Select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}><option value="virement">Virement</option><option value="mobile_money">Mobile Money</option><option value="especes">Espèces</option></Select></Field>
        </div>
        <div className="mt-4 flex justify-end gap-2"><Button variant="outline" onClick={() => setOpen(false)}>Annuler</Button><Button onClick={() => { if (form.label && form.amount) { createTaxPaymentRequest({ companyId, taxCode: form.taxCode, label: form.label, base: parseInt(form.base || "0", 10), amount: parseInt(form.amount, 10), dueDate: form.dueDate, method: form.method }); setOpen(false); } }}>Créer</Button></div>
      </Modal>
    </Card>
  );
}

/* ---- Demandes clients reçues (gestion cabinet) ---- */
function ClientReqsTab({ items }: { items: ClientRequest[] }) {
  const langue = useDB().preferences.langue;
  const vide = raisonVideDemandes("client", langue);
  return (
    <Card className="p-5">
      <SectionHeading title="Demandes clients reçues" subtitle="Formalités et actes demandés par le client via le portail" />
      {items.length === 0 ? <EmptyState icon={<ClipboardList />} title={vide.titre} description={vide.description} /> : (
        <div className="space-y-2">{items.map((r) => (
          <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 px-4 py-3">
            <div className="min-w-0"><div className="flex items-center gap-2"><span className="font-mono text-xs text-slate-500">{r.number}</span><p className="truncate font-semibold text-slate-800">{r.title}</p></div><p className="text-xs text-slate-500">{relativeTime(r.createdAt)} · {r.messages.length} message(s)</p></div>
            <div className="flex items-center gap-2">
              <Badge tone={STATUS_TONES[r.status] ?? "slate"}>{libelleStatutDemande(r.status)}</Badge>
              <select aria-label={`Statut de la demande ${r.number}`} value={r.status} onChange={(e) => setClientRequestStatus(r.id, e.target.value as ClientRequestStatus, "cabinet")} className="h-8 rounded-lg border border-slate-200 px-2 text-xs">
                <option value="soumise">Soumise</option><option value="prise_en_charge">Prise en charge</option><option value="en_traitement">En traitement</option><option value="livree">Livrée</option><option value="archivee">Archivée</option><option value="rejetee">Rejetée</option>
              </select>
            </div>
          </div>
        ))}</div>
      )}
    </Card>
  );
}

/* ---- LOT 11 — Bibliothèque : les 49 modèles du catalogue ---- */
function LibraryTab({ companyId, active, all }: { companyId: string; active: EntryTemplate[]; all: EntryTemplate[] }) {
  const langue = useDB().preferences.langue;
  // P29 — `runAllEntryTemplates` existait sous le nom trompeur de
  // `runAllSubscriptions` et n'était appelée par aucun écran : générer d'un coup
  // les écritures récurrentes du mois n'était donc pas possible.
  // P105 — le filtre de catégorie filtrait rien (`cat` n'était jamais lu) : il
  // passe par la fonction pure et devient une adresse, comme les filtres de la
  // P104 (défaut non écrit, valeur inconnue retombant sur le défaut).
  const [cat, setCat] = useFiltreUrl("categorie", ["all", ...CATEGORIES_MODELE], "all");
  const [q, setQ] = useState("");
  const [runTpl, setRunTpl] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [ref, setRef] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const activeIds = new Set(active.map((t) => t.name));
  // Modèles du catalogue pas encore activés pour cette entreprise
  const catalog = all.filter((t) => t.companyId === null && !activeIds.has(t.name));
  const list = filtrerCatalogue(catalog, { categorie: cat, recherche: q });
  const vide = list.length === 0 ? raisonListeVide(catalog, { categorie: cat, recherche: q }, langue) : null;
  const doActivate = (id: string) => {
    const r = activateTemplate(id, companyId);
    setMsg(r.ok ? "Modèle activé — retrouvez-le dans l'onglet « Mes modèles » pour l'exécuter." : r.error || "Erreur");
  };
  return (
    <Card className="p-5">
      <SectionHeading title="Bibliothèque de modèles" subtitle="49 modèles équilibrés (Σ débit = Σ crédit) couvrant les opérations courantes OHADA — activez ceux dont vous avez besoin" />
      {msg && <div className="mb-4 rounded-xl bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-700">{msg}</div>}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Input aria-label="Rechercher un modèle d'écriture" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un modèle…" className="max-w-xs" />
        <Select aria-label="Filtrer par catégorie" value={cat} onChange={(e) => setCat(e.target.value)} className="max-w-xs">
          <option value="all">Toutes catégories</option>
          {TEMPLATE_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.icon} {c.label}</option>)}
        </Select>
        <Badge tone="indigo">{list.length} disponible(s)</Badge>
        <Badge tone="slate">{active.length} activé(s)</Badge>
      </div>
      {vide ? (
        <EmptyState
          icon={<Library />}
          title={vide.titre}
          description={vide.description}
          action={vide.reinitialiser ? <Button size="sm" variant="outline" onClick={() => { setCat("all"); setQ(""); }}>Retirer les filtres</Button> : undefined}
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((t) => {
            const d = t.lines.reduce((a, l) => a + l.debit, 0);
            return (
              <Card key={t.id} hover className="flex flex-col p-4">
                <div className="flex items-start justify-between">
                  <div className="min-w-0"><p className="truncate font-semibold text-slate-800">{t.name}</p><p className="text-xs text-slate-500">{t.lines.length} ligne(s) · base {new Intl.NumberFormat("fr-FR", { notation: "compact" }).format(d)} FCFA</p></div>
                  <Badge tone="sky">{t.recurring === "none" ? "Ponctuel" : t.recurring === "monthly" ? "Mensuel" : "Annuel"}</Badge>
                </div>
                <div className="mt-2 flex-1 space-y-0.5">
                  {t.lines.slice(0, 3).map((l, i) => (
                    <p key={i} className="truncate text-[11px] text-slate-500"><span className="font-mono text-slate-500">{l.accountId}</span> {l.label}</p>
                  ))}
                  {t.lines.length > 3 && <p className="text-[10px] text-slate-500">+{t.lines.length - 3} autre(s) ligne(s)</p>}
                </div>
                <div className="mt-3 flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => { setRunTpl(t.id); setAmount(""); setRef(""); }}><Play size={13} /> Utiliser</Button>
                  <Button size="sm" variant="outline" onClick={() => doActivate(t.id)}><Plus size={13} /> Activer</Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
      {/* Modale « Utiliser » : montant de base + date → écriture équilibrée */}
      <Modal open={!!runTpl} onClose={() => setRunTpl(null)} title="Utiliser le modèle">
        {runTpl && all.find((x) => x.id === runTpl) && (() => {
          const t = all.find((x) => x.id === runTpl)!;
          return (
            <div className="space-y-4">
              <div className="rounded-xl bg-indigo-50 px-3 py-2 text-xs text-indigo-700">Le modèle est mis à l&apos;échelle proportionnellement au montant saisi, puis équilibré automatiquement (Σ débit = Σ crédit). L&apos;écriture est créée en <b>brouillon</b>.</div>
              <div className="rounded-xl border border-slate-100 p-3">
                <p className="mb-1 text-xs font-bold uppercase text-slate-500">{t.name}</p>
                {t.lines.map((l, i) => <p key={i} className="text-xs text-slate-600"><span className="font-mono text-slate-500">{l.accountId}</span> {l.label} <span className="text-slate-500">· {l.debit ? "D" : "C"} {new Intl.NumberFormat("fr-FR").format(l.debit || l.credit)}</span></p>)}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Montant de base (FCFA)" required><Input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="numeric" /></Field>
                <Field label="Date"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
              </div>
              <Field label="Référence"><Input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="FAC-2026-001" /></Field>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setRunTpl(null)}>Annuler</Button>
                <Button onClick={() => { const r = runTemplateWithAmount(runTpl, parseInt(amount || "0", 10), date, ref); if (!r.ok) { setMsg(r.error || "Erreur"); setRunTpl(null); return; } setMsg("Écriture générée en brouillon — retrouvez-la dans Comptabilité → Écritures."); setRunTpl(null); }} disabled={!amount}>Générer l&apos;écriture</Button>
              </div>
            </div>
          );
        })()}
      </Modal>
    </Card>
  );
}
