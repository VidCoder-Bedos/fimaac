import { texteMotifAudit } from "../lib/texteAuditChaine";
import { texteTarif } from "../lib/texteTarifs";
import { texteur } from "../lib/i18n";
import { libelleDateEffet } from "../lib/dateEffet";
import { phraseDoublons, phraseGroupe, regrouperParCode } from "../lib/registreParCode";
import { parametrePorte } from "../lib/seuilsFiscaux";
import { useState } from "react";
import { verifyAuditChain } from "../lib/auditChain";
import { libelleActionAudit, libelleEntiteAudit } from "../lib/auditLibelles";
import { texteSansRefs } from "../lib/lettrageTrace";
import { touchesClavier } from "../lib/clavier";
import { useDB } from "../lib/store";
import { Page } from "../components/Layout";
import { Card, Badge, StatusBadge, EmptyState, StatCard, SectionHeading, Avatar, Button, Field, Input, Select, Modal, ProgressBar } from "../components/ui";
import { libelleRole } from "../lib/permissions";
import { fcfa, formatDateTime, formatDate } from "../lib/format";
import { toggleCabinetSuspension, setPlatformLogo, setCabinetLogo, publishAnnouncement, updatePlanPrice, retirerVersionRegle, restaurerVersionRegle, oublierVersionRegle, DEFAULT_PLANS, type PlatformPlan } from "../lib/actions";
import { phraseEntree, phraseOubli } from "../lib/corbeilleRegles";
import { X, Building2, Users, Database, CreditCard, Globe2, TrendingUp, ShieldAlert, Activity, Ban, Play, Image, Megaphone, FileText, ClipboardList, Receipt, HardDrive, Download, Search, ArrowUpDown, Mail, Phone, MapPin, Check, Layers, BarChart3, ShieldCheck, CheckCircle2, AlertTriangle, Info } from "lucide-react";
import { toast } from "../lib/toast";
import { bestTextOn } from "../lib/contrast";
import { raisonListeCabinets, raisonPortefeuilleCabinet } from "../lib/videEspaces";

// ============================================================================
// HELPERS PARTAGÉS
// ============================================================================
function cabinetStats(db: ReturnType<typeof useDB>, cabinetId: string) {
  const companies = db.companies.filter((c) => c.cabinetOrganizationId === cabinetId);
  const users = db.users.filter((u) => u.organizationId === cabinetId);
  const entries = companies.reduce((n, c) => n + db.entries.filter((e) => e.companyId === c.id).length, 0);
  const docs = companies.reduce((n, c) => n + db.documents.filter((d) => d.companyId === c.id).length, 0);
  const sub = db.subscriptions.find((s) => s.organizationId === cabinetId);
  return { companies, users, entries, docs, sub };
}

/** Logo d'une organisation : image personnalisée sinon initiales colorées. */
function OrgLogo({ org, size = 40 }: { org: { name: string; logoColor: string; logoDataUrl?: string }; size?: number }) {
  if (org.logoDataUrl) return <img src={org.logoDataUrl} alt={org.name} className="rounded-xl object-cover" style={{ width: size, height: size }} />;
  return <div className="flex items-center justify-center rounded-xl font-bold" style={{ width: size, height: size, background: org.logoColor, color: bestTextOn(org.logoColor), fontSize: size * 0.38 }}>{org.name.slice(0, 2).toUpperCase()}</div>;
}

/** Téléverse un logo → data URL. */
function LogoPicker({ orgId, current, onDone }: { orgId: string; current?: string; onDone?: () => void }) {
  const tr = texteur(useDB().preferences.langue);
  const [preview, setPreview] = useState<string | null>(current || null);
  const pick = (f: File | null) => {
    if (!f) return;
    if (f.size > 500_000) { toast(tr("adminVue.logoErreur")); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const url = reader.result as string;
      setPreview(url);
      if (orgId === "org-platform") setPlatformLogo(url); else setCabinetLogo(orgId, url);
      onDone?.();
    };
    reader.readAsDataURL(f);
  };
  return (
    <div className="flex items-center gap-3">
      <label className="cursor-pointer">
        {preview ? <img src={preview} alt="Logo" className="h-12 w-12 rounded-xl object-cover ring-1 ring-slate-200" /> : <div className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-dashed border-slate-200 text-slate-500"><Image size={20} /></div>}
        <input aria-label={tr("adminVue.logoFichier")} type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0] || null)} />
      </label>
      <div><p className="text-xs font-semibold text-slate-600">Logo</p><p className="text-[10px] text-slate-500">{tr("adminVue.logoTaille")}</p></div>
    </div>
  );
}

// ============================================================================
// 1. VUE D'ENSEMBLE PLATEFORME
// ============================================================================
export function AdminOverview() {
  const db = useDB();
  const langue = db.preferences.langue;
  const tr = texteur(langue);
  const cabinets = db.organizations.filter((o) => o.type === "cabinet");
  const clients = db.companies;
  const mrr = db.subscriptions.reduce((s, x) => s + x.monthlyAmount, 0);
  const recentLogs = [...db.auditLogs].slice(0, 8);
  const platform = db.organizations.find((o) => o.id === "org-platform");
  const totalEntries = db.entries.length;
  const totalDocs = db.documents.length;
  const suspended = cabinets.filter((c) => db.subscriptions.find((s) => s.organizationId === c.id)?.status === "past_due").length;

  return (
    <Page>
      <div className="mb-5 flex items-center gap-4">
        {platform && <OrgLogo org={platform} size={48} />}
        <div>
          <h2 className="text-xl font-black tracking-tight text-slate-900">{tr("adminVue.titre")}</h2>
          <p className="text-sm text-slate-500">{tr("adminVue.sousTitre")}</p>
        </div>
        {platform && <div className="ml-auto"><LogoPicker orgId="org-platform" current={platform.logoDataUrl} /></div>}
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title={tr("adminVue.cabinets")} value={String(cabinets.length)} icon={<Building2 size={18} />} tone="indigo" sub={tr("adminVue.suspendus", { n: suspended })} />
        <StatCard title={tr("adminVue.entreprises")} value={String(clients.length)} icon={<Database size={18} />} tone="violet" />
        <StatCard title={tr("adminVue.utilisateurs")} value={String(db.users.length)} icon={<Users size={18} />} tone="sky" />
        <StatCard title="MRR" value={fcfa(mrr, langue)} valueClassName="break-words text-lg leading-tight 2xl:text-xl" icon={<TrendingUp size={18} />} tone="emerald" />
      </div>
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title={tr("adminVue.ecritures")} value={String(totalEntries)} icon={<FileText size={18} />} tone="indigo" sub={tr("adminVue.toutes")} />
        <StatCard title="Documents" value={String(totalDocs)} icon={<ClipboardList size={18} />} tone="sky" sub={tr("adminVue.pieces")} />
        <StatCard title={tr("adminVue.abonnements")} value={String(db.subscriptions.length)} icon={<CreditCard size={18} />} tone="emerald" />
        <StatCard title={tr("adminVue.audit")} value={String(db.auditLogs.length)} icon={<Activity size={18} />} tone="amber" />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card className="p-5"><SectionHeading title={tr("adminVue.recents")} action={<Button size="sm" variant="ghost" onClick={() => window.location.hash = "#/admin/cabinets"}>{tr("adminVue.voir")}</Button>} />
          <div className="space-y-2">{cabinets.slice(0, 5).map((c) => { const st = cabinetStats(db, c.id); return (
            <div key={c.id} className="flex items-center gap-3 rounded-xl border border-slate-100 px-3 py-2.5"><OrgLogo org={c} size={36} /><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-slate-800">{c.name}</p><p className="text-xs text-slate-500">{tr("adminVue.compteurs", { entreprises: st.companies.length, utilisateurs: st.users.length })}</p></div><Badge tone={st.sub?.status === "past_due" ? "rose" : "emerald"}>{st.sub?.status === "past_due" ? tr("adminVue.suspendu") : tr("adminVue.actif")}</Badge></div>
          ); })}</div>
        </Card>
        <Card className="p-5"><SectionHeading title={tr("adminVue.activite")} />
          <div className="space-y-2">{recentLogs.map((l) => { const u = db.users.find((x) => x.id === l.userId); return (
            <div key={l.id} className="flex items-start gap-2 text-xs"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" /><div><p className="text-slate-700"><span className="font-semibold">{u?.firstName || tr("adminVue.systeme")}</span> · {libelleActionAudit(l.action, db.preferences.langue)}</p><p className="text-slate-500">{formatDateTime(l.createdAt)} · {texteSansRefs(l.after)}</p></div></div>
          ); })}</div>
        </Card>
      </div>
    </Page>
  );
}

// ============================================================================
// 2. CABINETS (détaché des utilisateurs — avec fiche détaillée)
// ============================================================================
export function AdminCabinets() {
  const db = useDB();
  const langue = db.preferences.langue;
  const tr = texteur(langue);
  const cabinets = db.organizations.filter((o) => o.type === "cabinet");
  const [q, setQ] = useState("");
  const [detail, setDetail] = useState<string | null>(null);
  const list = cabinets.filter((c) => !q || c.name.toLowerCase().includes(q.toLowerCase()));
  // P122 — deux vides : aucun cabinet inscrit, ou une recherche sans résultat.
  const videCabinets = raisonListeCabinets(cabinets.length, list.length, q, langue);
  const current = cabinets.find((c) => c.id === detail);

  return (
    <Page>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-xl font-black tracking-tight text-slate-900">{tr("adminCabinets.titre")}</h2><p className="text-sm text-slate-500">{tr("adminCabinets.inscrits", { n: cabinets.length })}</p></div>
        <div className="relative w-64"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" /><Input aria-label={tr("adminCabinets.recherche")} className="pl-9" placeholder={tr("adminCabinets.placeholder")} value={q} onChange={(e) => setQ(e.target.value)} /></div>
      </div>
      {!current ? (
        list.length === 0 ? (
          <EmptyState
            icon={<Building2 />}
            title={videCabinets?.titre ?? tr("adminCabinets.aucun")}
            description={videCabinets?.description}
            action={
              videCabinets?.reinitialiser ? (
                <Button size="sm" variant="secondary" onClick={() => setQ("")}><X size={14} /> {tr("adminCabinets.effacer")}</Button>
              ) : undefined
            }
          />
        ) : (
          <div className="space-y-3">{list.map((c) => {
            const st = cabinetStats(db, c.id);
            const suspended = st.sub?.status === "past_due";
            return (
              <Card key={c.id} hover className="cursor-pointer p-5" onClick={() => setDetail(c.id)} {...touchesClavier(() => setDetail(c.id))}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <OrgLogo org={c} size={44} />
                    <div>
                      <p className="font-bold text-slate-900">{c.name}</p>
                      <p className="flex items-center gap-2 text-xs text-slate-500"><MapPin size={11} /> {c.city || "—"} · {c.country} {c.email ? <><Mail size={11} /> {c.email}</> : null}{c.phone ? <><Phone size={11} /> {c.phone}</> : null}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {suspended && <Badge tone="rose"><Ban size={11} /> {tr("adminCabinets.suspendu")}</Badge>}
                    <div className="grid grid-cols-3 gap-3 text-center">
                      <div><p className="text-xs text-slate-500">{tr("adminCabinets.entreprises")}</p><p className="font-bold text-slate-800">{st.companies.length}</p></div>
                      <div><p className="text-xs text-slate-500">{tr("adminCabinets.users")}</p><p className="font-bold text-slate-800">{st.users.length}</p></div>
                      <div><p className="text-xs text-slate-500">Plan</p><p className="text-xs font-bold capitalize text-indigo-600">{st.sub?.plan || c.plan}</p></div>
                    </div>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 text-xs sm:grid-cols-4">
                  <div><span className="text-slate-500">{tr("adminCabinets.ecritures")}</span> <b className="text-slate-700">{st.entries}</b></div>
                  <div><span className="text-slate-500">Documents :</span> <b className="text-slate-700">{st.docs}</b></div>
                  <div><span className="text-slate-500">MRR :</span> <b className="text-emerald-700">{fcfa(st.sub?.monthlyAmount || 0, langue)}</b></div>
                  <div><span className="text-slate-500">{tr("adminCabinets.depuis")}</span> <b className="text-slate-700">{formatDate(c.createdAt)}</b></div>
                </div>
              </Card>
            );
          })}</div>
        )
      ) : (
        <CabinetDetail cabinetId={current.id} onBack={() => setDetail(null)} />
      )}
    </Page>
  );
}

function CabinetDetail({ cabinetId, onBack }: { cabinetId: string; onBack: () => void }) {
  const db = useDB();
  const langue = db.preferences.langue;
  const tr = texteur(langue);
  const videPortefeuille = raisonPortefeuilleCabinet(langue);
  const org = db.organizations.find((o) => o.id === cabinetId);
  const st = cabinetStats(db, cabinetId);
  const suspended = st.sub?.status === "past_due";
  if (!org) return null;
  return (
    <div>
      <button onClick={onBack} className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-slate-500 hover:text-indigo-600"><ArrowUpDown size={14} className="rotate-90" /> {tr("adminCabinets.retour")}</button>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <OrgLogo org={org} size={56} />
          <div>
            <h2 className="text-2xl font-black tracking-tight text-slate-900">{org.name}</h2>
            <p className="text-sm text-slate-500">{org.legalForm || "—"} · {org.city || "—"} · {org.email}</p>
          </div>
        </div>
        <Button variant={suspended ? "success" : "danger"} size="sm" onClick={() => { const r = toggleCabinetSuspension(cabinetId); if (r.ok) toast(r.suspended ? tr("adminCabinets.suspensionFaite") : tr("adminCabinets.reactivationFaite")); }}>
          {suspended ? <><Play size={14} /> {tr("adminCabinets.reactiver")}</> : <><Ban size={14} /> {tr("adminCabinets.suspendre")}</>}
        </Button>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title={tr("adminCabinets.entreprises")} value={String(st.companies.length)} icon={<Database size={18} />} tone="violet" />
        <StatCard title={tr("adminCabinets.utilisateurs")} value={String(st.users.length)} icon={<Users size={18} />} tone="sky" />
        <StatCard title={tr("adminCabinets.ecrituresTitre")} value={String(st.entries)} icon={<FileText size={18} />} tone="indigo" />
        <StatCard title="MRR" value={fcfa(st.sub?.monthlyAmount || 0, langue)} valueClassName="break-words text-lg leading-tight 2xl:text-xl" icon={<TrendingUp size={18} />} tone="emerald" />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <SectionHeading title={tr("adminCabinets.branding")} subtitle={tr("adminCabinets.brandingInfo")} />
          <div className="flex items-center gap-4"><LogoPicker orgId={cabinetId} current={org.logoDataUrl} /><div className="flex-1"><p className="text-sm font-semibold text-slate-800">{org.name}</p><p className="text-xs text-slate-500">{tr("adminCabinets.logoInfo")}</p></div></div>
        </Card>
        <Card className="p-5">
          <SectionHeading title={tr("adminCabinets.abonnement")} />
          <div className="space-y-2 text-sm">
            <div className="flex justify-between rounded-lg bg-slate-50 px-3 py-2"><span className="text-slate-500">Plan</span><b className="capitalize text-indigo-600">{st.sub?.plan || org.plan}</b></div>
            <div className="flex justify-between rounded-lg bg-slate-50 px-3 py-2"><span className="text-slate-500">{tr("adminCabinets.mensuel")}</span><b className="text-slate-800">{fcfa(st.sub?.monthlyAmount || 0, langue)}</b></div>
            <div className="flex justify-between rounded-lg bg-slate-50 px-3 py-2"><span className="text-slate-500">{tr("adminCabinets.statut")}</span><StatusBadge status={st.sub?.status || "active"} langue={langue} /></div>
            <div className="flex justify-between rounded-lg bg-slate-50 px-3 py-2"><span className="text-slate-500">{tr("adminCabinets.renouvellement")}</span><b className="text-slate-800">{formatDate(st.sub?.renewsAt)}</b></div>
          </div>
        </Card>
      </div>
      <Card className="mt-6 p-5">
        <SectionHeading title={tr("adminCabinets.gerees", { n: st.companies.length })} subtitle={tr("adminCabinets.portefeuille")} />
        {st.companies.length === 0 ? <EmptyState icon={<Database />} title={videPortefeuille.titre} description={videPortefeuille.description} /> : (
          <div className="overflow-x-auto"><table className="w-full text-sm" aria-label={tr("adminCabinets.table")}>
            <thead><tr className="border-b border-slate-100 text-left text-xs font-semibold uppercase text-slate-500"><th scope="col" className="px-3 py-2">{tr("adminCabinets.entreprise")}</th><th scope="col" className="px-3 py-2">NIF</th><th scope="col" className="px-3 py-2">{tr("adminCabinets.regime")}</th><th scope="col" className="px-3 py-2 text-right">{tr("adminCabinets.ecrituresTitre")}</th><th scope="col" className="px-3 py-2">{tr("adminCabinets.portail")}</th></tr></thead>
            <tbody>{st.companies.map((c) => { const hasAccess = db.users.some((u) => u.companyId === c.id); return (
              <tr key={c.id} className="border-b border-slate-50"><td className="px-3 py-2.5 font-medium text-slate-800">{c.tradeName || c.name}</td><td className="px-3 py-2.5 text-slate-500">{c.nif || "—"}</td><td className="px-3 py-2.5"><Badge tone="sky">{c.taxRegime.toUpperCase()}</Badge></td><td className="px-3 py-2.5 text-right tabular-nums">{db.entries.filter((e) => e.companyId === c.id).length}</td><td className="px-3 py-2.5">{hasAccess ? <Badge tone="emerald"><Check size={11} /> {tr("adminCabinets.cree")}</Badge> : <Badge tone="amber">{tr("adminCabinets.aCreer")}</Badge>}</td></tr>
            ); })}</tbody>
          </table></div>
        )}
      </Card>
      <Card className="mt-6 p-5">
        <SectionHeading title={tr("adminCabinets.usersTitre", { n: st.users.length })} />
        <div className="space-y-2">{st.users.map((u) => (
          <div key={u.id} className="flex items-center gap-3 rounded-xl border border-slate-100 px-3 py-2.5"><Avatar name={`${u.firstName} ${u.lastName}`} color={u.avatarColor} size={32} /><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-slate-800">{u.firstName} {u.lastName}</p><p className="truncate text-xs text-slate-500">{u.email}</p></div><Badge tone="slate">{libelleRole(u.role, db.preferences.langue)}</Badge><Badge tone={u.active ? "emerald" : "rose"}>{u.active ? tr("adminCabinets.actif") : tr("adminCabinets.inactif")}</Badge></div>
        ))}</div>
      </Card>
    </div>
  );
}

// ============================================================================
// 3. UTILISATEURS (tous types confondus, détaché des cabinets)
// ============================================================================
export function AdminUsers() {
  const db = useDB();
  const tr = texteur(db.preferences.langue);
  const [q, setQ] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const list = db.users.filter((u) => {
    if (typeFilter !== "all" && u.userType !== typeFilter) return false;
    if (q) { const ql = q.toLowerCase(); return u.email.toLowerCase().includes(ql) || `${u.firstName} ${u.lastName}`.toLowerCase().includes(ql); }
    return true;
  });
  const counts = { admin: db.users.filter((u) => u.userType === "admin").length, cabinet: db.users.filter((u) => u.userType === "cabinet").length, client: db.users.filter((u) => u.userType === "client").length };
  return (
    <Page>
      <div className="mb-5"><h2 className="text-xl font-black tracking-tight text-slate-900">{tr("adminPages.usersTitre")}</h2><p className="text-sm text-slate-500">{tr("adminPages.usersSousTitre", { n: db.users.length })}</p></div>
      <div className="mb-4 grid grid-cols-3 gap-3">
        <StatCard title={tr("adminPages.admins")} value={String(counts.admin)} icon={<ShieldAlert size={18} />} tone="rose" />
        <StatCard title={tr("adminPages.cabinets")} value={String(counts.cabinet)} icon={<Building2 size={18} />} tone="indigo" />
        <StatCard title={tr("adminPages.clients")} value={String(counts.client)} icon={<Users size={18} />} tone="amber" />
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative flex-1 max-w-xs"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" /><Input aria-label={tr("adminPages.chercher")} className="pl-9" placeholder={tr("adminPages.chercherPlaceholder")} value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <Select aria-label={tr("adminPages.filtre")} value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="w-48">
          <option value="all">{tr("adminPages.tousTypes")}</option><option value="admin">{tr("adminPages.adminsOption")}</option><option value="cabinet">{tr("adminPages.cabinets")}</option><option value="client">{tr("adminPages.entreprises")}</option>
        </Select>
        <Badge tone="slate">{list.length}</Badge>
      </div>
      <Card className="overflow-x-auto p-5"><table className="w-full text-sm" aria-label={tr("adminPages.tableUsers")}>
        <thead><tr className="border-b border-slate-100 text-left text-xs font-semibold uppercase text-slate-500"><th scope="col" className="px-3 py-2">{tr("adminPages.utilisateur")}</th><th scope="col" className="px-3 py-2">{tr("adminPages.email")}</th><th scope="col" className="px-3 py-2">{tr("adminPages.role")}</th><th scope="col" className="px-3 py-2">{tr("adminPages.organisation")}</th><th scope="col" className="px-3 py-2">{tr("adminPages.entreprise")}</th><th scope="col" className="px-3 py-2">{tr("adminPages.connexion")}</th><th scope="col" className="px-3 py-2">{tr("adminPages.statut")}</th></tr></thead>
        <tbody>{list.map((u) => { const org = db.organizations.find((o) => o.id === u.organizationId); const co = db.companies.find((c) => c.id === u.companyId); return (
          <tr key={u.id} className="border-b border-slate-50"><td className="px-3 py-2.5"><div className="flex items-center gap-2"><Avatar name={`${u.firstName} ${u.lastName}`} color={u.avatarColor} size={28} /><span className="font-medium text-slate-800">{u.firstName} {u.lastName}</span></div></td><td className="px-3 py-2.5 text-slate-500">{u.email}</td><td className="px-3 py-2.5"><Badge tone="indigo">{libelleRole(u.role, db.preferences.langue)}</Badge></td><td className="px-3 py-2.5 text-slate-500">{org?.name}</td><td className="px-3 py-2.5 text-slate-500">{co?.tradeName || co?.name || "—"}</td><td className="px-3 py-2.5 text-slate-500">{u.lastLoginAt ? formatDate(u.lastLoginAt) : tr("adminPages.jamais")}</td><td className="px-3 py-2.5">{u.active ? <Badge tone="emerald">{tr("adminPages.actif")}</Badge> : <Badge tone="rose">{tr("adminPages.inactif")}</Badge>}</td></tr>
        ); })}</tbody>
      </table></Card>
    </Page>
  );
}

// ============================================================================
// 4. TARIFS & REVENUS (définir les tarifs + revenus MRR)
// ============================================================================
export function AdminBilling() {
  const db = useDB();
  const langue = db.preferences.langue;
  const tr = texteur(langue);
  const mrr = db.subscriptions.reduce((s, x) => s + x.monthlyAmount, 0);
  const [editing, setEditing] = useState<string | null>(null);
  const [prices, setPrices] = useState<Record<string, string>>(Object.fromEntries(DEFAULT_PLANS.map((p) => [p.id, String(p.monthlyPrice)])));
  const [announce, setAnnounce] = useState({ title: "", body: "", audience: "cabinets" as "all" | "cabinets" | "clients" });
  const [announceOpen, setAnnounceOpen] = useState(false);
  const savePrice = (planId: string) => { const v = parseInt(prices[planId] || "0", 10); if (Number.isFinite(v)) { updatePlanPrice(planId as PlatformPlan["id"], v); setEditing(null); } };
  const mrrByPlan = DEFAULT_PLANS.map((p) => ({ ...p, count: db.subscriptions.filter((s) => s.plan === p.id).length }));
  return (
    <Page>
      <div className="mb-5"><h2 className="text-xl font-black tracking-tight text-slate-900">{tr("adminTarifs.titre")}</h2><p className="text-sm text-slate-500">{tr("adminTarifs.sousTitre")}</p></div>
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="MRR total" value={fcfa(mrr, langue)} valueClassName="break-words text-lg leading-tight 2xl:text-xl" icon={<TrendingUp size={18} />} tone="emerald" />
        <StatCard title={tr("adminTarifs.arr")} value={fcfa(mrr * 12, langue)} valueClassName="break-words text-lg leading-tight 2xl:text-xl" icon={<BarChart3 size={18} />} tone="indigo" sub="MRR × 12" />
        <StatCard title={tr("adminTarifs.abonnements")} value={String(db.subscriptions.length)} icon={<CreditCard size={18} />} tone="sky" />
        <StatCard title={tr("adminTarifs.factures")} value={String(db.invoices.length)} icon={<Receipt size={18} />} tone="violet" />
      </div>
      <Card className="mb-6 p-5">
        <SectionHeading title={tr("adminTarifs.definition")} subtitle={tr("adminTarifs.definitionInfo")} />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {DEFAULT_PLANS.map((p) => (
            <Card key={p.id} hover className={`p-4 ${p.id === "pro" ? "ring-2 ring-indigo-400" : ""}`}>
              <div className="flex items-center justify-between"><p className="text-sm font-bold uppercase text-indigo-600">{texteTarif(p.name, langue)}</p>{editing === p.id ? null : <Badge tone={p.active ? "emerald" : "slate"}>{p.active ? tr("adminTarifs.vendable") : tr("adminTarifs.desactive")}</Badge>}</div>
              {editing === p.id ? (
                <div className="mt-3 space-y-2">
                  <Input aria-label={tr("adminTarifs.prixLabel", { plan: texteTarif(p.name, langue) })} value={prices[p.id]} onChange={(e) => setPrices({ ...prices, [p.id]: e.target.value })} inputMode="numeric" className="h-9" />
                  <div className="flex gap-1"><Button size="sm" onClick={() => savePrice(p.id)}><Check size={13} /> OK</Button><Button size="sm" variant="ghost" onClick={() => setEditing(null)}>{tr("adminTarifs.annuler")}</Button></div>
                </div>
              ) : (
                <div className="mt-2"><p className="text-2xl font-black text-slate-900">{fcfa(p.monthlyPrice, langue)}<span className="text-xs font-normal text-slate-500">{tr("adminTarifs.mois")}</span></p><p className="mt-1 text-xs text-slate-500">{tr("adminTarifs.abonnes", { n: mrrByPlan.find((x) => x.id === p.id)?.count || 0 })}</p><button onClick={() => setEditing(p.id)} className="mt-2 text-xs font-semibold text-indigo-600">{tr("adminTarifs.modifier")}</button></div>
              )}
              <ul className="mt-3 space-y-1">{p.features.map((f) => <li key={f} className="flex items-center gap-1.5 text-[11px] text-slate-500"><Check size={11} className="text-emerald-700" /> {texteTarif(f, langue)}</li>)}</ul>
              <div className="mt-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500"><span>{tr("adminTarifs.entreprises", { n: p.maxCompanies ?? "∞" })}</span> · <span>{tr("adminTarifs.users", { n: p.maxUsers ?? "∞" })}</span></div>
            </Card>
          ))}
        </div>
      </Card>
      <Card className="mb-6 p-5">
        <SectionHeading title={tr("adminTarifs.repartition")} />
        <div className="space-y-3">
          {mrrByPlan.map((p) => { const rev = p.count * p.monthlyPrice; const pct = mrr > 0 ? Math.round((rev / mrr) * 100) : 0; return (
            <div key={p.id}><div className="mb-1 flex justify-between text-sm"><span className="font-semibold text-slate-700">{texteTarif(p.name, langue)} <span className="text-xs text-slate-500">({tr("adminTarifs.abonnes", { n: p.count })})</span></span><span className="font-bold tabular-nums text-slate-800">{fcfa(rev, langue)} <span className="text-xs text-slate-500">({pct}%)</span></span></div><ProgressBar value={pct} tone={p.id === "pro" ? "indigo" : p.id === "enterprise" ? "violet" : "emerald"} /></div>
          ); })}
        </div>
      </Card>
      <Card className="p-5">
        <SectionHeading title={tr("adminTarifs.facturesEmises")} />
        {db.invoices.length === 0 ? <p className="text-sm text-slate-500">{tr("adminTarifs.aucuneFacture")}</p> : (
          <div className="space-y-2">{db.invoices.map((inv) => { const org = db.organizations.find((o) => o.id === inv.organizationId); return (
            <div key={inv.id} className="flex items-center justify-between rounded-xl border border-slate-100 px-4 py-3"><div><p className="font-semibold text-slate-800">{inv.number}</p><p className="text-xs text-slate-500">{org?.name} · {inv.plan}</p></div><div className="flex items-center gap-3"><span className="font-bold tabular-nums text-slate-800">{fcfa(inv.amount, langue)}</span><StatusBadge status={inv.status} langue={langue} /></div></div>
          ); })}</div>
        )}
      </Card>
      <Modal open={announceOpen} onClose={() => setAnnounceOpen(false)} title={tr("adminTarifs.annonce")}>
        <div className="space-y-4">
          <Field label={tr("adminPages.titre")} required><Input value={announce.title} onChange={(e) => setAnnounce({ ...announce, title: e.target.value })} /></Field>
          <Field label={tr("adminPages.message")} required><Input value={announce.body} onChange={(e) => setAnnounce({ ...announce, body: e.target.value })} /></Field>
          <Field label={tr("adminPages.audience")}><Select value={announce.audience} onChange={(e) => setAnnounce({ ...announce, audience: e.target.value as "all" | "cabinets" | "clients" })}><option value="all">{tr("adminTarifs.tous")}</option><option value="cabinets">{tr("adminPages.cabinetsSeuls")}</option><option value="clients">{tr("adminPages.clientsSeuls")}</option></Select></Field>
          <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setAnnounceOpen(false)}>{tr("adminTarifs.annuler")}</Button><Button onClick={() => { if (announce.title && announce.body) { publishAnnouncement(announce.title, announce.body, announce.audience); setAnnounceOpen(false); setAnnounce({ title: "", body: "", audience: "cabinets" }); } }}>{tr("adminTarifs.publier")}</Button></div>
        </div>
      </Modal>
    </Page>
  );
}

// ============================================================================
// 5. MOTEUR RÉGLEMENTAIRE (existant, enrichi)
// ============================================================================
export function AdminRegulatory() {
  const db = useDB();
  // P184 — la date qui décide de la version en vigueur, lue une fois.
  const jourDuJour = new Date().toISOString().slice(0, 10);
  // P185 — un chevauchement nommé se résout ici : le retrait demande son motif.
  const [retrait, setRetrait] = useState<{ id: string; code: string; date: string; motif: string } | null>(null);
  // P189 — ce qui a été retiré se restaure ici, avec son motif.
  const [restauration, setRestauration] = useState<{ id: string; phrase: string; motif: string } | null>(null);
  // P193 — et ce qui est resté un trimestre en corbeille peut être oublié.
  const [oubli, setOubli] = useState<{ id: string; phrase: string; motif: string } | null>(null);
  const groupes = regrouperParCode(db.taxRules, jourDuJour);
  return (
    <Page>
      <div className="mb-5"><h2 className="text-xl font-black tracking-tight text-slate-900">Moteur réglementaire</h2><p className="text-sm text-slate-500">Administration des règles (Togo)</p></div>
      <Card className="p-5"><div className="mb-4 flex items-start gap-2 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700"><ShieldAlert size={14} className="mt-0.5 shrink-0" /> Toute règle doit être sourcée, versionnée et validée par un humain. L&apos;IA ne publie jamais seule.</div>
        {/* P184 — par code, et la version en vigueur désignée : deux reprises
            d'une même règle ne se lisent plus comme deux règles. */}
        <div className="space-y-3">{groupes.map((g) => (
          <div key={g.code} className="rounded-xl border border-slate-100 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div><p className="font-bold text-slate-800">{g.code} — {g.nom}</p><p className="text-xs text-slate-500">{g.versions[0]?.source}{g.versions[0] ? ` · v${g.versions[0].version}` : ""}</p></div>
              <Badge tone={g.enVigueur?.verified ? "emerald" : "amber"}>{g.enVigueur?.verified ? "Vérifié" : "À vérifier"}</Badge>
            </div>
            <p className="mt-1 text-xs text-slate-600">{phraseGroupe(g, jourDuJour)}</p>
            {phraseDoublons(g) && <p className="mt-1 rounded-lg bg-rose-50 px-2 py-1 text-xs text-rose-700">{phraseDoublons(g)}</p>}
            {/* P188 — le seuil vit sur la même règle que le taux : il se lit ici,
                avec sa provenance (registre daté, ou valeur par défaut nommée). */}
            {g.parametres.length > 0 && (
              <ul className="mt-1 space-y-0.5 text-xs text-slate-600">
                {g.parametres.map((p) => <li key={p}>{p}</li>)}
              </ul>
            )}
            <ul className="mt-2 space-y-1">
              {g.versions.map((r) => (
                <li key={r.id} className={`flex flex-wrap items-center gap-2 text-sm ${r.id === g.enVigueur?.id ? "font-semibold text-slate-800" : "text-slate-500"}`}>
                  <span>{r.rate} %</span>
                  {/* P177 — la date d'effet se lit ici aussi : c'est elle qui décide des périodes. */}
                  <span className="text-xs">· {libelleDateEffet(r.effectiveFrom)}</span>
                  <span className="text-xs">· base : {r.base}</span>
                  {/* P188 — ce que cette version porte elle-même ; les autres n'affichent rien. */}
                  {parametrePorte(r) && <span className="text-xs">· {parametrePorte(r)}</span>}
                  {r.id === g.enVigueur?.id && <Badge tone="emerald">en vigueur</Badge>}
                  {g.versions.length > 1 && (
                    <button
                      onClick={() => setRetrait({ id: r.id, code: g.code, date: r.effectiveFrom ?? "sans date", motif: "" })}
                      className="text-xs font-semibold text-rose-700 hover:text-rose-800"
                      aria-label={`Retirer la version ${r.rate} % de la règle ${g.code}`}
                    >Retirer</button>
                  )}
                </li>
              ))}
            </ul>
            {g.enVigueur?.note && <p className="mt-1 text-xs text-slate-500">{g.enVigueur.note}</p>}
          </div>
        ))}</div>
        {/* P185 — le retrait exige un motif : le registre ne se vide pas en silence. */}
        <Modal open={retrait !== null} onClose={() => setRetrait(null)} title="Retirer une version du registre">
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              La version <b>{retrait?.code} du {retrait?.date}</b> sera retirée du registre. Les déclarations déjà générées ne sont pas recalculées ; il restera au moins une version du code.
            </p>
            <Field label="Motif du retrait" required hint="Trois caractères au moins — le journal d'audit le cite.">
              <Input
                aria-label="Motif du retrait"
                value={retrait?.motif ?? ""}
                onChange={(e) => setRetrait((r) => (r ? { ...r, motif: e.target.value } : r))}
                placeholder="ex. doublon de date d'effet"
              />
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setRetrait(null)}>Annuler</Button>
              <Button variant="danger" onClick={() => {
                if (!retrait) return;
                const r = retirerVersionRegle(retrait.id, retrait.motif);
                if (!r.ok) { toast(r.error); return; }
                toast("Version retirée du registre.", "Le retrait et son motif sont au journal.", "success");
                setRetrait(null);
              }}>Retirer</Button>
            </div>
          </div>
        </Modal>
      </Card>
      {/* P189 — la corbeille du registre : une version retirée reste lisible, et
          se restaure à l'identique — taux, date, base et paramètres compris. */}
      <Card className="mt-6 p-5">
        <SectionHeading title="Corbeille du registre" />
        {db.taxRuleTrash.length === 0
          ? <p className="text-sm text-slate-500">Aucune version retirée. Un retrait motivé se range ici au lieu de disparaître.</p>
          : (
            <ul className="space-y-2">
              {db.taxRuleTrash.map((e) => (
                <li key={e.regle.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 px-3 py-2">
                  <div className="min-w-0">
                    <p className="text-xs text-slate-600">{phraseEntree(e)}</p>
                    {/* P193 — la corbeille dit quand une version devient oubliable. */}
                    <p className="text-[11px] text-slate-500">{phraseOubli(e, jourDuJour)}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Button size="sm" variant="outline" onClick={() => setRestauration({ id: e.regle.id, phrase: phraseEntree(e), motif: "" })}>
                      Restaurer
                    </Button>
                    <button
                      onClick={() => setOubli({ id: e.regle.id, phrase: phraseEntree(e), motif: "" })}
                      className="text-xs font-semibold text-rose-700 hover:text-rose-800"
                      aria-label={`Oublier la version retirée ${e.regle.code} du ${e.regle.effectiveFrom ?? "sans date"}`}
                    >Oublier</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        <Modal open={restauration !== null} onClose={() => setRestauration(null)} title="Restaurer une version du registre">
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              <b>{restauration?.phrase}</b> sera remise au registre, à l&apos;identique. Les déclarations déjà générées ne sont pas recalculées.
            </p>
            <Field label="Motif de la restauration" required hint="Trois caractères au moins — le journal d'audit le cite.">
              <Input
                aria-label="Motif de la restauration"
                value={restauration?.motif ?? ""}
                onChange={(ev) => setRestauration((r) => (r ? { ...r, motif: ev.target.value } : r))}
                placeholder="ex. retrait fait par erreur"
              />
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setRestauration(null)}>Annuler</Button>
              <Button onClick={() => {
                if (!restauration) return;
                const r = restaurerVersionRegle(restauration.id, restauration.motif);
                if (!r.ok) { toast(r.error); return; }
                toast("Version restaurée.", "Elle est revenue au registre, et la restauration est au journal.", "success");
                setRestauration(null);
              }}>Restaurer</Button>
            </div>
          </div>
        </Modal>
        {/* P193 — oublier détruit la seule copie : le journal garde le reste. */}
        <Modal open={oubli !== null} onClose={() => setOubli(null)} title="Oublier une version de la corbeille">
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              <b>{oubli?.phrase}</b> quittera la corbeille <b>définitivement</b> : elle ne pourra plus être restaurée. Le journal d&apos;audit en gardera la description (code, date d&apos;effet, taux, motif du retrait).
            </p>
            <Field label="Motif de l'oubli" required hint="Trois caractères au moins — le journal d'audit le cite.">
              <Input
                aria-label="Motif de l'oubli"
                value={oubli?.motif ?? ""}
                onChange={(ev) => setOubli((o) => (o ? { ...o, motif: ev.target.value } : o))}
                placeholder="ex. retrait confirmé, plus rien à restaurer"
              />
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setOubli(null)}>Annuler</Button>
              <Button variant="danger" onClick={() => {
                if (!oubli) return;
                const r = oublierVersionRegle(oubli.id, oubli.motif);
                if (!r.ok) { toast(r.error); return; }
                toast("Version oubliée.", "La corbeille est plus courte, et l'oubli est au journal.", "success");
                setOubli(null);
              }}>Oublier</Button>
            </div>
          </div>
        </Modal>
      </Card>
      <Card className="mt-6 p-5"><SectionHeading title="Country packs" /><div className="flex flex-wrap gap-2">{["🇹🇬 Togo", "🇧🇯 Bénin", "🇨🇮 Côte d'Ivoire", "🇸🇳 Sénégal", "🇧🇫 Burkina Faso"].map((c) => <Badge key={c} tone={c.includes("Togo") ? "emerald" : "slate"}><Globe2 size={11} /> {c}</Badge>)}</div></Card>
    </Page>
  );
}

// ============================================================================
// 6. JOURNAL D'AUDIT (existant)
// ============================================================================
export function AdminAudit() {
  const db = useDB();
  // P195 — le journal se lit dans la langue choisie (les codes restent machine).
  const langue = db.preferences.langue;
  const tr = texteur(langue);
  const [q, setQ] = useState("");
  const [verif, setVerif] = useState<ReturnType<typeof verifyAuditChain> | null>(null);
  // P162 — on cherche ce que l'écran **montre** : taper « lettrage » doit trouver
  // les traces dont l'action s'affiche « Lettrage », pas seulement le code `LETTER`.
  const list = db.auditLogs.filter((l) => {
    const texte = [libelleActionAudit(l.action, langue), libelleActionAudit(l.action), libelleEntiteAudit(l.entity, langue), libelleEntiteAudit(l.entity), l.action, l.entity, l.after ?? ""].join(" ").toLowerCase();
    return !q || texte.includes(q.toLowerCase());
  });
  return (
    <Page>
      <div className="mb-5"><h2 className="text-xl font-black tracking-tight text-slate-900">{tr("adminAudit.titre")}</h2><p className="text-sm text-slate-500">{tr("adminAudit.sousTitre", { n: db.auditLogs.length })}</p></div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="w-full max-w-xs"><div className="relative"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" /><Input aria-label={tr("adminAudit.chercher")} className="pl-9" placeholder={tr("adminAudit.placeholder")} value={q} onChange={(e) => setQ(e.target.value)} /></div></div>
        <Button variant="outline" size="sm" onClick={() => setVerif(verifyAuditChain(db.auditLogs))}>
          <ShieldCheck size={14} /> {tr("adminAudit.verifier")}
        </Button>
        {verif && (
          <span className={`flex flex-wrap items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium ${verif.ok ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
            {verif.ok ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
            {verif.ok
              ? tr("adminAudit.intacte", { n: verif.sealed, anciens: verif.unsealed ? tr("adminAudit.anciens", { n: verif.unsealed }) : "" })
              : tr("adminAudit.rupture", { n: verif.brokenAt ?? "", motif: texteMotifAudit(verif.reason, langue) ?? "" })}
          </span>
        )}
      </div>
      <div className="mb-4 flex items-start gap-2 rounded-xl bg-sky-50 px-3 py-2 text-xs text-sky-700">
        <Info size={14} className="mt-0.5 shrink-0" />
        {tr("adminAudit.explication")}
      </div>
      <Card className="overflow-x-auto p-5"><table className="w-full text-sm" aria-label={tr("adminAudit.table")}><thead><tr className="border-b border-slate-100 text-left text-xs font-semibold uppercase text-slate-500"><th scope="col" className="px-3 py-2">{tr("adminAudit.date")}</th><th scope="col" className="px-3 py-2">{tr("adminAudit.utilisateur")}</th><th scope="col" className="px-3 py-2">{tr("adminAudit.action")}</th><th scope="col" className="px-3 py-2">{tr("adminAudit.entite")}</th><th scope="col" className="px-3 py-2">{tr("adminAudit.detail")}</th></tr></thead>
        <tbody>{list.map((l) => { const u = db.users.find((x) => x.id === l.userId); return (
          <tr key={l.id} className="border-b border-slate-50"><td className="px-3 py-2.5 text-slate-500">{formatDateTime(l.createdAt)}</td><td className="px-3 py-2.5 font-medium text-slate-700">{u?.firstName || tr("adminAudit.systeme")} {u?.lastName}</td><td className="px-3 py-2.5"><Badge tone="indigo">{libelleActionAudit(l.action, langue)}</Badge></td><td className="px-3 py-2.5 text-slate-500">{libelleEntiteAudit(l.entity, langue)}</td><td className="px-3 py-2.5 text-slate-500">{texteSansRefs(l.after)}</td></tr>
        ); })}</tbody>
      </table></Card>
    </Page>
  );
}

// ============================================================================
// 7. ANNONCES & COMMUNICATION (nouveau)
// ============================================================================
export function AdminAnnouncements() {
  const db = useDB();
  const tr = texteur(db.preferences.langue);
  const [announce, setAnnounce] = useState({ title: "", body: "", audience: "cabinets" as "all" | "cabinets" | "clients" });
  const [sent, setSent] = useState<string | null>(null);
  return (
    <Page>
      <div className="mb-5"><h2 className="text-xl font-black tracking-tight text-slate-900">{tr("adminPages.annoncesTitre")}</h2><p className="text-sm text-slate-500">{tr("adminPages.annoncesSousTitre")}</p></div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <SectionHeading title={tr("adminPages.nouvelle")} subtitle={tr("adminPages.nouvelleInfo")} />
          {sent && <div className="mb-4 rounded-xl bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-700">{tr("adminPages.publiee", { titre: sent })}</div>}
          <div className="space-y-4">
            <Field label={tr("adminPages.titre")} required><Input value={announce.title} onChange={(e) => setAnnounce({ ...announce, title: e.target.value })} /></Field>
            <Field label={tr("adminPages.message")} required><Input value={announce.body} onChange={(e) => setAnnounce({ ...announce, body: e.target.value })} /></Field>
            <Field label={tr("adminPages.audience")}><Select value={announce.audience} onChange={(e) => setAnnounce({ ...announce, audience: e.target.value as "all" | "cabinets" | "clients" })}><option value="all">{tr("adminPages.tous")}</option><option value="cabinets">{tr("adminPages.cabinetsSeuls")}</option><option value="clients">{tr("adminPages.clientsSeuls")}</option></Select></Field>
            <Button onClick={() => { if (announce.title && announce.body) { publishAnnouncement(announce.title, announce.body, announce.audience); setSent(announce.title); setAnnounce({ title: "", body: "", audience: "cabinets" }); } }}><Megaphone size={15} /> {tr("adminPages.publier")}</Button>
          </div>
        </Card>
        <Card className="p-5">
          <SectionHeading title={tr("adminPages.notifications")} />
          <div className="space-y-2">{db.notifications.slice(0, 12).map((n) => { const org = db.organizations.find((o) => o.id === n.organizationId); return (
            <div key={n.id} className="flex items-start gap-2 rounded-lg border border-slate-100 px-3 py-2"><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-slate-700">{n.title}</p><p className="truncate text-xs text-slate-500">{org?.name} · {formatDate(n.createdAt)}</p></div><Badge tone={n.read ? "slate" : "indigo"}>{n.read ? tr("adminPages.lu") : tr("adminPages.nonLu")}</Badge></div>
          ); })}</div>
        </Card>
      </div>
    </Page>
  );
}

// ============================================================================
// 8. DONNÉES PLATEFORME (backup, stats stockage)
// ============================================================================
export function AdminData() {
  const db = useDB();
  const tr = texteur(db.preferences.langue);
  const json = JSON.stringify(db);
  const sizeKb = Math.round(json.length / 1024);
  const collections = Object.entries(db).filter(([, v]) => Array.isArray(v)) as [string, unknown[]][];
  const biggest = collections.sort((a, b) => b[1].length - a[1].length).slice(0, 10);
  return (
    <Page>
      <div className="mb-5"><h2 className="text-xl font-black tracking-tight text-slate-900">{tr("adminPages.donneesTitre")}</h2><p className="text-sm text-slate-500">{tr("adminPages.donneesSousTitre")}</p></div>
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard title={tr("adminPages.taille")} value={tr("adminPages.tailleValeur", { taille: sizeKb })} icon={<HardDrive size={18} />} tone="indigo" sub="localStorage" />
        <StatCard title={tr("adminPages.collections")} value={String(collections.length)} icon={<Layers size={18} />} tone="violet" />
        <StatCard title={tr("adminPages.total")} value={String(collections.reduce((s, [, v]) => s + v.length, 0))} icon={<Database size={18} />} tone="sky" />
        <StatCard title={tr("adminPages.audit")} value={String(db.auditLogs.length)} icon={<Activity size={18} />} tone="amber" />
      </div>
      <Card className="mb-6 p-5">
        <SectionHeading title={tr("adminPages.volumineuses")} />
        <div className="space-y-2">{biggest.map(([name, arr]) => { const pct = Math.round((arr.length / Math.max(1, collections.reduce((s, [, v]) => s + v.length, 0))) * 100); return (
          <div key={name}><div className="mb-0.5 flex justify-between text-xs"><span className="font-medium text-slate-600">{name}</span><span className="tabular-nums text-slate-500">{tr("adminPages.enregistrements", { n: arr.length })}</span></div><ProgressBar value={pct} tone="indigo" /></div>
        ); })}</div>
      </Card>
      <Card className="p-5">
        <SectionHeading title={tr("adminPages.sauvegarde")} subtitle={tr("adminPages.sauvegardeInfo")} />
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" onClick={() => { const blob = new Blob([json], { type: "application/json" }); const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = `fimaac-platform-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click(); URL.revokeObjectURL(url); }}><Download size={15} /> {tr("adminPages.exporter")}</Button>
        </div>
      </Card>
    </Page>
  );
}
