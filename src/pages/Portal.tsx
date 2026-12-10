import { FeatureIcon } from "../components/FeatureIcon";
import { useState } from "react";
import { motion } from "framer-motion";
import { UploadCloud, FileText, ClipboardList, Receipt, Send, Building2, Clock, Plus, MessageSquare, Paperclip, History, FileBarChart } from "lucide-react";
import { useDB } from "../lib/store";
import { touchesClavier } from "../lib/clavier";
import { useAuth } from "../lib/auth";
import { Page } from "../components/Layout";
import { Card, Button, Badge, EmptyState, SectionHeading, StatCard, Field, Input, Textarea, Select, Modal, Tabs } from "../components/ui";
import { addDocument, createClientRequest, addRequestMessage, addRequestAttachment, respondToDocRequest } from "../lib/actions";
import { ACTES, FAMILIES, acteById, STATUS_TONES, libelleStatutDemande } from "../lib/clientCatalog";
import type { FieldDef, ClientRequest } from "../lib/clientCatalogTypes";
import { financialSummary } from "../lib/accounting";
import { fcfa, formatDate, formatDateTime, relativeTime } from "../lib/format";
import { toast } from "../lib/toast";
import { useOngletUrl } from "../lib/useOngletUrl";
import { texteur, type Cle, type Langue } from "../lib/i18n";
import {
  raisonSansEntreprisePortail,
  raisonVideDemandesCabinet,
  raisonVideDocumentsPortail,
  raisonVideFactures,
  raisonVideMesDemandes,
} from "../lib/videPortail";

/** P82 — les onglets vivent dans l'URL : `?onglet=` (liste validante). */
const ONGLETS: string[] = ["cabinet", "mine", "new"];
const ONGLETS_DEFAUT = "cabinet";

export function PortalHome() {
  const db = useDB();
  const { user } = useAuth();
  const tr = texteur(db.preferences.langue);
  const company = db.companies.find((c) => c.id === user?.companyId);
  if (!company) {
    const r = raisonSansEntreprisePortail(db.preferences.langue);
    return <Page><EmptyState icon={<Building2 />} title={r.titre} description={r.description} /></Page>;
  }
  const deadlines = db.taxDeadlines.filter((d) => d.companyId === company.id);
  const myReqs = db.clientRequests.filter((r) => r.companyId === company.id);
  const openReqs = myReqs.filter((r) => !["livree", "archivee", "rejetee"].includes(r.status));
  const cabinetReqs = db.documentRequests.filter((r) => r.companyId === company.id && !["received"].includes(r.status));
  return (
    <Page>
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mb-6">
        <p className="text-sm text-slate-500">{tr("portail.bienvenue")}, {user?.firstName}</p>
        <h2 className="text-2xl font-black tracking-tight text-slate-900">{company.name}</h2>
        <p className="text-sm text-slate-500">{tr("portail.sousTitre")}</p>
      </motion.div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard title={tr("portail.mesDemandes")} value={String(myReqs.length)} icon={<ClipboardList size={18} />} tone="indigo" />
        <StatCard title={tr("portail.enCours")} value={String(openReqs.length)} icon={<Clock size={18} />} tone="amber" />
        <StatCard title={tr("portail.piecesAFournir")} value={String(cabinetReqs.length)} icon={<FileText size={18} />} tone="rose" />
        <StatCard title={tr("portail.echeances")} value={String(deadlines.length)} icon={<Receipt size={18} />} tone="sky" />
      </div>
      <Card className="mt-6 bg-gradient-to-br from-indigo-600 to-violet-600 p-6 text-white">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm opacity-80">{tr("portail.bandeauTitre")}</p>
            <p className="text-lg font-bold">{tr("portail.bandeauTexte")}</p>
          </div>
          <Building2 size={40} className="opacity-50" />
        </div>
      </Card>
    </Page>
  );
}

export function PortalDocuments() {
  const db = useDB();
  const { user } = useAuth();
  const langue = db.preferences.langue;
  const tr = texteur(langue);
  const company = db.companies.find((c) => c.id === user?.companyId);
  const docs = db.documents.filter((d) => d.companyId === user?.companyId);
  if (!company) {
    const r = raisonSansEntreprisePortail(langue);
    return <Page><EmptyState icon={<Building2 />} title={r.titre} description={r.description} /></Page>;
  }
  // P121 — le vide nomme la zone de dépôt et ce que le cabinet en fait.
  const videDocs = raisonVideDocumentsPortail(langue);
  const now = new Date();
  const upload = () => addDocument(company.id, { name: `Document_${docs.length + 1}.pdf`, size: 240000, exercise: String(now.getFullYear()), month: now.getMonth() + 1, folder: "autre", uploadSource: "client" });
  return (
    <Page>
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h2 className="text-xl font-black tracking-tight text-slate-900">{tr("portail.mesDocuments")}</h2>
          <p className="text-sm text-slate-500">{tr("portail.deposezPieces")}</p>
        </div>
        <Button onClick={upload}><UploadCloud size={15} /> {tr("portail.televerser")}</Button>
      </div>
      <Card className="mb-6 cursor-pointer border-2 border-dashed p-8 text-center" onClick={upload} {...touchesClavier(upload)}>
        <UploadCloud size={28} className="mx-auto mb-2 text-indigo-600" />
        <p className="font-semibold text-slate-700">{tr("portail.glissez")}</p>
        <p className="text-sm text-slate-500">PDF, JPG, PNG, Excel</p>
      </Card>
      {docs.length === 0 ? (
        <EmptyState
          icon={<FileText />}
          title={videDocs.titre}
          description={videDocs.description}
          action={videDocs.geste ? <Button size="sm" onClick={upload}><UploadCloud size={15} /> {videDocs.geste}</Button> : undefined}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {docs.map((d) => (
            <Card key={d.id} hover className="p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600"><FileText size={18} /></div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-800">{d.name}</p>
                  <p className="text-xs text-slate-500">{formatDate(d.uploadedAt)}</p>
                </div>
              </div>
              <div className="mt-2">
                <Badge tone={d.status === "validated" ? "emerald" : d.status === "extracted" ? "violet" : "sky"}>{d.status}</Badge>
              </div>
            </Card>
          ))}
        </div>
      )}
    </Page>
  );
}

export function PortalRequests() {
  const db = useDB();
  const { user } = useAuth();
  const langue = db.preferences.langue;
  const tr = texteur(langue);
  const company = db.companies.find((c) => c.id === user?.companyId);
  const [tab, choisirOnglet] = useOngletUrl(ONGLETS, ONGLETS_DEFAUT);
  const [detail, setDetail] = useState<string | null>(null);
  const [formActe, setFormActe] = useState<string | null>(null);
  if (!company) {
    const r = raisonSansEntreprisePortail(langue);
    return <Page><EmptyState icon={<ClipboardList />} title={r.titre} description={r.description} /></Page>;
  }
  const cabinetReqs = db.documentRequests.filter((r) => r.companyId === company.id);
  // P121 — deux vides, deux phrases : « le cabinet n'a rien demandé » n'est pas
  // « je n'ai rien demandé », et le second a un geste de ce côté-ci.
  const videCabinet = raisonVideDemandesCabinet(langue);
  const videMesDemandes = raisonVideMesDemandes(langue);
  const myReqs = db.clientRequests.filter((r) => r.companyId === company.id).sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
  const detailReq = myReqs.find((r) => r.id === detail);
  return (
    <Page>
      <div className="mb-5">
        <h2 className="text-xl font-black tracking-tight text-slate-900">{tr("portail.centreDemandes")}</h2>
        <p className="text-sm text-slate-500">{company.name} — {tr("portail.centreSousTitre")}</p>
      </div>
      <div className="mb-6">
        <Tabs
          active={tab}
          onChange={choisirOnglet}
          tabs={[
            { id: "cabinet", label: `${tr("portail.demandesCabinet")} (${cabinetReqs.length})` },
            { id: "mine", label: `${tr("portail.mesDemandes")} (${myReqs.length})` },
            { id: "new", label: tr("portail.nouvelleDemande") },
          ]}
        />
      </div>
      {tab === "cabinet" && (
        <Card className="p-5">
          <SectionHeading title={tr("portail.demandesCabinet")} subtitle={tr("portail.demandesCabinetSousTitre")} />
          {cabinetReqs.length === 0 ? (
            <EmptyState icon={<FileText />} title={videCabinet.titre} description={videCabinet.description} />
          ) : (
            <div className="space-y-2">
              {cabinetReqs.map((r) => (
                <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 px-4 py-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge tone="indigo">{r.category}</Badge>
                      <p className="font-semibold text-slate-800">{r.docType}</p>
                    </div>
                    <p className="text-xs text-slate-500">
                      {tr("portail.periode")} {r.periodLabel} · {tr("portail.echeance")} {formatDate(r.dueDate)}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">{r.message}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={r.status === "received" ? "emerald" : r.status === "overdue" ? "rose" : "amber"}>{r.status}</Badge>
                    {r.status !== "received" && (
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700">
                        <UploadCloud size={14} /> {tr("portail.fournir")}
                        <input
                          type="file"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              respondToDocRequest(r.id, company.id, f.name);
                              toast(tr("portail.pieceTransmise"));
                            }
                          }}
                        />
                      </label>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}
      {tab === "mine" && (
        <Card className="p-5">
          <SectionHeading
            title={tr("portail.mesDemandes")}
            subtitle={tr("portail.formalitesSousTitre")}
            action={<Button size="sm" onClick={() => choisirOnglet("new")}><Plus size={15} /> {tr("portail.nouvelle")}</Button>}
          />
          {myReqs.length === 0 ? (
            <EmptyState
              icon={<ClipboardList />}
              title={videMesDemandes.titre}
              description={videMesDemandes.description}
              action={videMesDemandes.geste ? <Button size="sm" onClick={() => choisirOnglet("new")}><Plus size={15} /> {videMesDemandes.geste}</Button> : undefined}
            />
          ) : (
            <div className="space-y-2">
              {myReqs.map((r) => (
                <button key={r.id} onClick={() => setDetail(r.id)} className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-100 px-4 py-3 text-left hover:bg-indigo-50/40">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-slate-500">{r.number}</span>
                      <p className="truncate font-semibold text-slate-800">{r.title}</p>
                    </div>
                    <p className="text-xs text-slate-500">
                      {formatDate(r.createdAt)} · {r.messages.length} {tr("portail.messages")}
                    </p>
                  </div>
                  <Badge tone={STATUS_TONES[r.status] ?? "slate"}>{libelleStatutDemande(r.status, langue)}</Badge>
                </button>
              ))}
            </div>
          )}
        </Card>
      )}
      {tab === "new" && (
        <div className="space-y-6">
          {FAMILIES.map((fam) => {
            const items = ACTES.filter((a) => a.family === fam.id);
            if (!items.length) return null;
            return (
              <div key={fam.id}>
                <div className="mb-3 flex items-center gap-2">
                  <FeatureIcon name={fam.icon} size={20} className="shrink-0 text-indigo-600" />
                  <h3 className="font-display text-sm font-bold uppercase tracking-wide text-slate-500">{fam.label}</h3>
                </div>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {items.map((a) => (
                    <Card key={a.id} hover className="cursor-pointer p-4" onClick={() => setFormActe(a.id)} {...touchesClavier(() => setFormActe(a.id))}>
                      <div className="flex items-start gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600"><FeatureIcon name={a.icon} size={20} /></span>
                        <div>
                          <p className="font-bold text-slate-800">{a.label}</p>
                          <p className="mt-0.5 text-xs text-slate-500">{a.desc}</p>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
      {detailReq && <DetailModal req={detailReq} authorId={user?.id || ""} langue={langue} onClose={() => setDetail(null)} />}
      {formActe && <NewRequestModal acteId={formActe} companyId={company.id} orgId={company.organizationId} langue={langue} onClose={() => setFormActe(null)} onDone={() => { setFormActe(null); choisirOnglet("mine"); }} />}
    </Page>
  );
}

function NewRequestModal({ acteId, companyId, orgId, langue, onClose, onDone }: { acteId: string; companyId: string; orgId: string; langue: Langue; onClose: () => void; onDone: () => void }) {
  const tr = texteur(langue);
  const acte = acteById(acteId)!;
  const [fields, setFields] = useState<Record<string, string>>({});
  const set = (k: string, v: string) => setFields((p) => ({ ...p, [k]: v }));
  const submit = () => {
    createClientRequest(companyId, orgId, { id: acte.id, family: acte.family, label: acte.label }, fields);
    toast(`${tr("portail.demandePrefixe")} « ${acte.label} » ${tr("portail.demandeSuffixe")}`);
    onDone();
  };
  return (
    <Modal open onClose={onClose} title={acte.label} size="lg">
      <p className="mb-4 text-sm text-slate-500">{acte.desc}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        {acte.fields.map((f) => (
          <div key={f.key} className={f.half ? "" : "sm:col-span-2"}>
            <Field label={f.label} required={f.required}>
              <FieldInput f={f} value={fields[f.key] || ""} onChange={(v) => set(f.key, v)} />
            </Field>
          </div>
        ))}
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="outline" onClick={onClose}>{tr("portail.annuler")}</Button>
        <Button onClick={submit}><Send size={15} /> {tr("portail.envoyer")}</Button>
      </div>
    </Modal>
  );
}

function FieldInput({ f, value, onChange }: { f: FieldDef; value: string; onChange: (v: string) => void }) {
  if (f.type === "textarea") return <Textarea aria-label={f.label} value={value} onChange={(e) => onChange(e.target.value)} placeholder={f.placeholder} rows={3} />;
  if (f.type === "select") return <Select aria-label={f.label} value={value} onChange={(e) => onChange(e.target.value)}><option value="">—</option>{f.options?.map((o) => <option key={o}>{o}</option>)}</Select>;
  return <Input aria-label={f.label} type={f.type === "year" || f.type === "number" || f.type === "amount" ? "text" : f.type} inputMode={f.type === "year" || f.type === "number" || f.type === "amount" ? "numeric" : undefined} value={value} onChange={(e) => onChange(e.target.value)} placeholder={f.placeholder} />;
}

function DetailModal({ req, authorId, langue, onClose }: { req: ClientRequest; authorId: string; langue: Langue; onClose: () => void }) {
  const tr = texteur(langue);
  const [msg, setMsg] = useState("");
  const acte = acteById(req.acteType);
  const send = () => { if (msg.trim()) { addRequestMessage(req.id, msg, "client", authorId); setMsg(""); } };
  return (
    <Modal open onClose={onClose} title={`${req.number} — ${req.title}`} size="lg">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Badge tone={STATUS_TONES[req.status] ?? "slate"}>{libelleStatutDemande(req.status, langue)}</Badge>
        <span className="text-xs text-slate-500">{tr("portail.creee")} {relativeTime(req.createdAt)}</span>
      </div>
      {acte && acte.fields.length > 0 && (
        <div className="mb-4 rounded-xl border border-slate-100 p-3">
          <p className="mb-2 text-xs font-bold uppercase text-slate-500">{tr("portail.details")}</p>
          <div className="grid grid-cols-2 gap-2">
            {acte.fields.map((f) => (
              <div key={f.key} className="rounded-lg bg-slate-50 px-3 py-1.5 text-sm">
                <span className="text-slate-500">{f.label} : </span>
                <span className="font-semibold text-slate-700">{req.fields[f.key] || "—"}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      {req.attachments.length > 0 && (
        <div className="mb-4">
          <p className="mb-1.5 text-xs font-bold uppercase text-slate-500">{tr("portail.piecesJointes")}</p>
          <div className="flex flex-wrap gap-2">
            {req.attachments.map((a) => <Badge key={a.id} tone="sky"><Paperclip size={11} /> {a.name}</Badge>)}
          </div>
        </div>
      )}
      <div className="mb-4">
        <p className="mb-1.5 flex items-center gap-1 text-xs font-bold uppercase text-slate-500"><History size={12} /> {tr("portail.historique")}</p>
        <div className="space-y-1">
          {req.history.map((h) => (
            <div key={h.id} className="flex items-center gap-2 text-xs">
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
              <span className="font-medium text-slate-700">{h.label}</span>
              <span className="text-slate-500">· {formatDateTime(h.at)}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="mb-3">
        <p className="mb-1.5 flex items-center gap-1 text-xs font-bold uppercase text-slate-500"><MessageSquare size={12} /> {tr("portail.discussion")}</p>
        <div className="max-h-44 space-y-2 overflow-y-auto rounded-xl border border-slate-100 p-3">
          {req.messages.length === 0 && <p className="text-center text-xs text-slate-500">{tr("portail.aucunMessage")}</p>}
          {req.messages.map((m) => (
            <div key={m.id} className={`flex ${m.author === "client" ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[80%] rounded-xl px-3 py-2 text-sm ${m.author === "client" ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-800"}`}>
                <p>{m.text}</p>
                <p className={`mt-0.5 text-[10px] ${m.author === "client" ? "text-indigo-100" : "text-slate-500"}`}>{relativeTime(m.createdAt)}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <input
            aria-label={tr("portail.ecrireMessage")}
            value={msg}
            onChange={(e) => setMsg(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && send()}
            placeholder={tr("portail.ecrireMessagePlaceholder")}
            className="h-10 flex-1 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100"
          />
          {/* P196 — l'`aria-label` était écrit **dans** le bouton (donc affiché) :
              le bouton n'avait aucun nom accessible. Il redevient un attribut. */}
          <Button size="sm" onClick={send} aria-label={tr("portail.envoyerMessage")}><Send size={14} /></Button>
        </div>
        <label className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-200 py-2 text-xs font-semibold text-slate-500 hover:border-indigo-300 hover:text-indigo-600">
          <UploadCloud size={14} /> {tr("portail.joindrePiece")}
          <input
            type="file"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                addRequestAttachment(req.id, f.name, "client");
              }
            }}
          />
        </label>
      </div>
    </Modal>
  );
}

export function PortalStatements() {
  const db = useDB();
  const { user } = useAuth();
  const tr = texteur(db.preferences.langue);
  const company = db.companies.find((c) => c.id === user?.companyId);
  if (!company) {
    const r = raisonSansEntreprisePortail(db.preferences.langue);
    return <Page><EmptyState icon={<FileBarChart />} title={r.titre} description={r.description} /></Page>;
  }
  const sum = financialSummary(db.entries.filter((e) => e.companyId === company.id));
  const lignes: { cle: Cle; montant: number; classe: string }[] = [
    { cle: "portail.produits", montant: sum.produits, classe: "text-emerald-700" },
    { cle: "portail.charges", montant: sum.charges, classe: "text-rose-700" },
  ];
  return (
    <Page>
      <div className="mb-5">
        <h2 className="text-xl font-black tracking-tight text-slate-900">{tr("portail.mesEtats")}</h2>
        <p className="text-sm text-slate-500">{company.name}</p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title={tr("portail.produits")} value={fcfa(sum.produits, db.preferences.langue)} valueClassName="break-words text-lg leading-tight 2xl:text-xl" tone="emerald" />
        <StatCard title={tr("portail.charges")} value={fcfa(sum.charges, db.preferences.langue)} valueClassName="break-words text-lg leading-tight 2xl:text-xl" tone="amber" />
        <StatCard title={tr("portail.resultat")} value={fcfa(sum.resultat, db.preferences.langue)} valueClassName="break-words text-lg leading-tight 2xl:text-xl" tone="indigo" />
        <StatCard title={tr("portail.tresorerie")} value={fcfa(sum.tresorerie, db.preferences.langue)} valueClassName="break-words text-lg leading-tight 2xl:text-xl" tone="sky" />
      </div>
      <Card className="mt-6 p-6">
        <SectionHeading title={tr("portail.synthese")} />
        <div className="max-w-xl space-y-2">
          {lignes.map((l) => (
            <div key={l.cle} className="flex flex-wrap justify-between gap-x-3 rounded-lg bg-slate-50 px-3 py-2 text-sm">
              <span className="text-slate-600">{tr(l.cle)}</span>
              <span className={`font-semibold tabular-nums ${l.classe}`}>{fcfa(l.montant)}</span>
            </div>
          ))}
          <div className="flex flex-wrap justify-between gap-x-3 rounded-lg px-3 py-2 text-base font-black">
            <span className="text-slate-900">{tr("portail.resultat")}</span>
            <span className="tabular-nums text-indigo-600">{fcfa(sum.resultat)}</span>
          </div>
        </div>
      </Card>
    </Page>
  );
}

export function PortalInvoices() {
  const db = useDB();
  const { user } = useAuth();
  const langue = db.preferences.langue;
  const tr = texteur(langue);
  const company = db.companies.find((c) => c.id === user?.companyId);
  // P121 — l'écran lisait `db.invoices` zéro fois : il affichait « Aucune facture »
  // quoi qu'il arrive. Les factures sont portées par l'organisation du cabinet.
  const factures = db.invoices.filter((i) => i.organizationId === company?.organizationId);
  const emises = factures.filter((i) => i.status !== "draft").sort((a, b) => +new Date(b.issuedAt) - +new Date(a.issuedAt));
  const brouillons = factures.length - emises.length;
  const videFactures = raisonVideFactures(emises.length, brouillons, langue);
  const LIBELLE_FACTURE: Record<string, Cle> = { paid: "portail.payee", overdue: "portail.enRetard", draft: "portail.brouillon" };
  return (
    <Page>
      <div className="mb-5">
        <h2 className="text-xl font-black tracking-tight text-slate-900">{tr("portail.factures")}</h2>
        <p className="text-sm text-slate-500">{company?.name}</p>
      </div>
      <Card className="p-5">
        <SectionHeading title={tr("portail.mesFactures")} subtitle={tr("portail.mesFacturesSousTitre")} />
        {emises.length === 0 ? (
          <EmptyState icon={<Receipt />} title={videFactures?.titre ?? tr("portail.aucuneFactureEmise")} description={videFactures?.description} />
        ) : (
          <div className="space-y-2">
            {emises.map((f) => (
              <div key={f.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 px-4 py-3">
                <div>
                  <p className="font-semibold text-slate-800">{f.number} · {f.plan}</p>
                  <p className="text-xs text-slate-500">{tr("portail.emiseLe")} {formatDate(f.issuedAt)} · {tr("portail.echeance")} {formatDate(f.dueAt)}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-semibold tabular-nums text-slate-800">{fcfa(f.amount)}</span>
                  <Badge tone={f.status === "paid" ? "emerald" : "rose"}>{LIBELLE_FACTURE[f.status] ? tr(LIBELLE_FACTURE[f.status]) : f.status}</Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </Page>
  );
}
