import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  CalendarClock, AlertTriangle, CheckCircle2, Clock, FileText, Receipt,
  ChevronLeft, ChevronRight, Filter, LayoutGrid, CalendarDays, Plus, Trash2,
} from "lucide-react";
import { companiesForUser } from "../lib/scope";
import { useDB } from "../lib/store";
import { useAuth } from "../lib/auth";
import { useCompanyScope, Page } from "../components/Layout";
import { Card, Badge, StatCard, EmptyState, Select, Tabs, Button, Field, Input, SectionHeading } from "../components/ui";
import { fcfa, formatDate, daysUntil } from "../lib/format";
import type { BadgeTone } from "../components/ui";
import { generateObligationInstances, summarizeObligations, companyProfileFrom } from "../lib/obligations";
import { holidayMonthMap, addHoliday, removeHoliday } from "../lib/actions";
import { toast } from "../lib/toast";
// P33 — le tri s'étend aux échéances : mêmes en-têtes, même annonce d'état.
import { sortRows, type SortState } from "../lib/tableSort";
import { SortableTh } from "../components/SortableTh";
import { useFiltreUrl, useOngletUrl } from "../lib/useOngletUrl";
import { raisonVideObligations } from "../lib/videObligations";
import { t, texteur, type Cle, type Langue } from "../lib/i18n";

const STATUS_META: Record<string, { tone: BadgeTone; cle: Cle; icon: React.ReactNode }> = {
  a_venir: { tone: "slate", cle: "obligations.statut.a_venir", icon: <Clock size={12} /> },
  a_preparer: { tone: "sky", cle: "obligations.statut.a_preparer", icon: <FileText size={12} /> },
  en_attente: { tone: "amber", cle: "obligations.statut.en_attente", icon: <Clock size={12} /> },
  en_preparation: { tone: "violet", cle: "obligations.statut.en_preparation", icon: <FileText size={12} /> },
  a_valider: { tone: "indigo", cle: "obligations.statut.a_valider", icon: <CheckCircle2 size={12} /> },
  a_deposer: { tone: "amber", cle: "obligations.statut.a_deposer", icon: <Receipt size={12} /> },
  depose: { tone: "sky", cle: "obligations.statut.depose", icon: <CheckCircle2 size={12} /> },
  a_payer: { tone: "rose", cle: "obligations.statut.a_payer", icon: <Receipt size={12} /> },
  paye: { tone: "emerald", cle: "obligations.statut.paye", icon: <CheckCircle2 size={12} /> },
  en_retard: { tone: "rose", cle: "obligations.statut.en_retard", icon: <AlertTriangle size={12} /> },
  corrige: { tone: "violet", cle: "obligations.statut.corrige", icon: <CheckCircle2 size={12} /> },
  archive: { tone: "slate", cle: "obligations.statut.archive", icon: <CheckCircle2 size={12} /> },
};

/**
 * P203 — la catégorie d'une obligation est sa **source**, pas un mot.
 *
 * Elle sert de valeur de filtre dans l'URL (`?categorie=fiscal`) : la traduire
 * casserait un lien partagé au changement de langue. Le mot s'affiche par cette
 * table, et un code inconnu s'affiche tel quel (P199).
 */
const CATEGORIE: Record<string, Cle> = {
  fiscal: "obligations.cat.fiscal",
  document: "obligations.cat.document",
  declaration: "obligations.cat.declaration",
  payment: "obligations.cat.payment",
  task: "obligations.cat.task",
};

interface UnifiedObligation {
  id: string;
  source: "fiscal" | "social" | "document" | "task" | "declaration" | "payment";
  companyId: string;
  companyName: string;
  category: string;
  label: string;
  dueDate: string;
  status: string;
  amount?: number;
  periodLabel?: string;
  assigneeId?: string | null;
}

/**
 * P33 — valeur de tri d'une obligation, colonne par colonne.
 * « J restants » trie sur le nombre de jours réels : un retard de 12 jours passe
 * donc avant une échéance à 3 jours, ce que le libellé affiché (« 12j de
 * retard ») ne permettrait pas de comparer.
 */
function obligationSortValue(o: UnifiedObligation, key: string, langue: Langue): unknown {
  switch (key) {
    case "client": return o.companyName;
    case "label": return o.label;
    case "due": return o.dueDate;
    case "days": return daysUntil(o.dueDate);
    case "amount": return o.amount;
    case "status": return t((STATUS_META[o.status] || STATUS_META.a_venir).cle, langue);
    default: return "";
  }
}

function normalizeStatus(raw: string): string {
  const s = raw.toLowerCase();
  if (s.includes("overdue") || s.includes("retard") || s.includes("past")) return "en_retard";
  if (s.includes("paid") || s.includes("paye")) return "paye";
  if (s.includes("submit") || s.includes("depos")) return "depose";
  if (s.includes("ready") || s.includes("pret")) return "a_deposer";
  if (s.includes("review") || s.includes("valide")) return "a_valider";
  if (s.includes("progress") || s.includes("traitement")) return "en_preparation";
  if (s.includes("pending") || s.includes("attente") || s.includes("sent")) return "en_attente";
  if (s.includes("todo") || s.includes("faire")) return "a_preparer";
  if (s.includes("done") || s.includes("complete") || s.includes("received")) return "paye";
  return "a_venir";
}

/** P82 — les onglets vivent dans l'URL : `?onglet=` (liste validante). */
const ONGLETS: string[] = ["matrix", "calendar", "legal"];
const ONGLETS_DEFAUT = "matrix";

export default function Obligations() {
  const db = useDB();
  const langue = db.preferences.langue;
  const tr = texteur(langue);
  const { user } = useAuth();
  const { id: scopeCompanyId } = useCompanyScope();
  const [tab, choisirOnglet] = useOngletUrl(ONGLETS, ONGLETS_DEFAUT);
  const [sort, setSort] = useState<SortState>(null);
  const [calMonth, setCalMonth] = useState(new Date());
  const [horizon, setHorizon] = useState(12);
  const companies = useMemo(() => {
    return user?.role === "super_admin"
      ? db.companies
      : companiesForUser(db, user);
  }, [db.companies, user]);

  // Aggréger TOUTES les obligations en une liste unifiée
  const allObligations = useMemo<UnifiedObligation[]>(() => {
    const out: UnifiedObligation[] = [];
    const companyMap = new Map(companies.map((c) => [c.id, c.name]));
    // Échéances fiscales
    for (const d of db.taxDeadlines) {
      if (!companyMap.has(d.companyId)) continue;
      if (scopeCompanyId && d.companyId !== scopeCompanyId) continue;
      out.push({
        id: d.id, source: "fiscal", companyId: d.companyId, companyName: companyMap.get(d.companyId) || "—",
        category: "fiscal", label: d.label, dueDate: d.dueDate, status: normalizeStatus(d.status),
        assigneeId: d.assigneeId,
      });
    }
    // Demandes documentaires
    for (const r of db.documentRequests) {
      if (!companyMap.has(r.companyId)) continue;
      if (scopeCompanyId && r.companyId !== scopeCompanyId) continue;
      out.push({
        id: r.id, source: "document", companyId: r.companyId, companyName: companyMap.get(r.companyId) || "—",
        category: "document", label: `${r.docType} (${r.periodLabel})`, dueDate: r.dueDate,
        status: r.status === "received" ? "paye" : r.status === "overdue" ? "en_retard" : "en_attente",
        periodLabel: r.periodLabel,
      });
    }
    // Déclarations fiscales
    for (const d of db.taxDeclarations) {
      if (!companyMap.has(d.companyId)) continue;
      if (scopeCompanyId && d.companyId !== scopeCompanyId) continue;
      out.push({
        id: d.id, source: "declaration", companyId: d.companyId, companyName: companyMap.get(d.companyId) || "—",
        category: "declaration", label: `${d.taxCode} — ${d.periodLabel}`, dueDate: d.dueDate,
        status: normalizeStatus(d.status), amount: d.amount, periodLabel: d.periodLabel,
      });
    }
    // Demandes de paiement fiscal
    for (const p of db.taxPaymentRequests) {
      if (!companyMap.has(p.companyId)) continue;
      if (scopeCompanyId && p.companyId !== scopeCompanyId) continue;
      out.push({
        id: p.id, source: "payment", companyId: p.companyId, companyName: companyMap.get(p.companyId) || "—",
        category: "payment", label: p.label, dueDate: p.dueDate,
        status: p.status === "paid" ? "paye" : "a_payer", amount: p.amount,
      });
    }
    // Tâches
    for (const t of db.tasks) {
      if (t.status === "done") continue;
      if (!companyMap.has(t.companyId || "")) continue;
      if (scopeCompanyId && t.companyId !== scopeCompanyId) continue;
      out.push({
        id: t.id, source: "task", companyId: t.companyId || "", companyName: t.companyId ? companyMap.get(t.companyId) || "—" : tr("obligations.cabinet"),
        category: "task", label: t.title, dueDate: t.dueDate, status: t.status === "in_progress" ? "en_preparation" : "a_preparer",
        assigneeId: t.assigneeId,
      });
    }
    // Trier par date d'échéance
    return out.sort((a, b) => +new Date(a.dueDate) - +new Date(b.dueDate));
  }, [db, companies, scopeCompanyId]);

  const categories = [...new Set(allObligations.map((o) => o.category))];

  /**
   * P104 — les deux filtres de l'écran sont des adresses : `?categorie=`,
   * `?etat=`. Les valeurs valides viennent des données (catégories réelles du
   * portefeuille) et du vocabulaire de statut ; une valeur inconnue retombe sur
   * « tous » — un vieux lien ne montre pas une liste vide sans l'expliquer.
   */
  const [filterCat, setFilterCat] = useFiltreUrl("categorie", ["all", ...categories], "all");
  const [filterStatus, setFilterStatus] = useFiltreUrl("etat", ["all", ...Object.keys(STATUS_META)], "all");

  const filtered = useMemo(() => {
    let list = allObligations;
    if (filterCat !== "all") list = list.filter((o) => o.category === filterCat);
    if (filterStatus !== "all") list = list.filter((o) => o.status === filterStatus);
    return list;
  }, [allObligations, filterCat, filterStatus]);

  /**
   * P111 — la phrase de l'écran vide dépend du cas. Féliciter pour un filtre
   * actif est le défaut corrigé en P105 ailleurs, et il restait ici.
   */
  const videObligations = useMemo(
    () => raisonVideObligations(allObligations.length, filtered.length, { categorie: filterCat, etat: filterStatus }, {
      categorie: filterCat === "all" ? tr("obligations.toutesCategories") : (CATEGORIE[filterCat] ? tr(CATEGORIE[filterCat]) : filterCat),
      etat: filterStatus === "all" ? tr("obligations.tousStatuts") : tr(STATUS_META[filterStatus]?.cle ?? "obligations.statut.a_venir"),
    }, langue),
    [allObligations.length, filtered.length, filterCat, filterStatus, langue, tr],
  );

  // Statistiques
  const stats = useMemo(() => {
    return {
      total: allObligations.length,
      enRetard: allObligations.filter((o) => o.status === "en_retard").length,
      urgent: allObligations.filter((o) => {
        const d = daysUntil(o.dueDate);
        return d >= 0 && d <= 7 && o.status !== "paye" && o.status !== "depose";
      }).length,
      aFaire: allObligations.filter((o) => o.status === "a_preparer" || o.status === "en_attente" || o.status === "a_valider").length,
      terminees: allObligations.filter((o) => o.status === "paye" || o.status === "depose").length,
    };
  }, [allObligations]);

  // Groupement par catégorie pour la matrice
  const byCategory = useMemo(() => {
    const m: Record<string, UnifiedObligation[]> = {};
    for (const o of filtered) {
      (m[o.category] = m[o.category] || []).push(o);
    }
    return m;
  }, [filtered]);

  // Données calendrier
  const calendarDays = useMemo(() => {
    const year = calMonth.getFullYear();
    const month = calMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startOffset = (firstDay.getDay() + 6) % 7; // Lundi = 0
    const days: { date: Date | null; obligations: UnifiedObligation[] }[] = [];
    for (let i = 0; i < startOffset; i++) days.push({ date: null, obligations: [] });
    for (let d = 1; d <= lastDay.getDate(); d++) {
      const date = new Date(year, month, d);
      const iso = date.toISOString().slice(0, 10);
      const dayObs = allObligations.filter((o) => o.dueDate.slice(0, 10) === iso && o.status !== "paye" && o.status !== "depose");
      days.push({ date, obligations: dayObs });
    }
    while (days.length % 7 !== 0) days.push({ date: null, obligations: [] });
    return days;
  }, [calMonth, allObligations]);

  // Calendrier réglementaire — moteur des obligations (catalogue Togo 2026),
  // jusque-là généré mais jamais affiché. Échéances légales reportées aux jours
  // ouvrés, une ligne par obligation et par période.
  // P18 — les jours fériés exceptionnels (fêtes musulmanes, prorogations) sont
  // saisis : aucune date religieuse n'est devinée par le moteur.
  const holidayMap = useMemo(() => holidayMonthMap(), [db.holidays]);
  const [holidayForm, setHolidayForm] = useState({ date: "", label: "", reference: "" });
  const legalCalendar = useMemo(() => {
    const scoped = scopeCompanyId ? companies.filter((c) => c.id === scopeCompanyId) : companies;
    const today = new Date();
    const from = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
    const until = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + horizon, 0));
    const instances = scoped.flatMap((c) => {
      const hasEmployees = db.employees.some((e) => e.companyId === c.id);
      const profile = companyProfileFrom(c, { hasEmployees, isTransporter: c.sector === "transport" });
      return generateObligationInstances(c.id, c.name, profile, {
        from: from.toISOString().slice(0, 10),
        until: until.toISOString().slice(0, 10),
        today: today.toISOString().slice(0, 10),
        holidays: holidayMap,
        // P49 — les échéances TVA suivent la périodicité déclarée du dossier.
        tvaPeriodicite: c.tvaPeriodicity ?? "mensuelle",
      });
    });
    const summary = summarizeObligations(instances, {
      today: today.toISOString().slice(0, 10),
      from: from.toISOString().slice(0, 10),
      until: until.toISOString().slice(0, 10),
    });
    const byMonth: { key: string; label: string; items: typeof instances }[] = [];
    for (const i of instances) {
      const key = i.dueDate.slice(0, 7);
      let bucket = byMonth.find((b) => b.key === key);
      if (!bucket) {
        bucket = { key, items: [], label: new Intl.DateTimeFormat(db.preferences.langue === "en" ? "en-GB" : "fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${key}-01T00:00:00Z`)) };
        byMonth.push(bucket);
      }
      bucket.items.push(i);
    }
    return { instances, summary, byMonth };
  }, [companies, scopeCompanyId, db.employees, horizon, holidayMap]);

  return (
    <Page>
      <div className="mb-5">
        <h2 className="text-xl font-black tracking-tight text-slate-900">{tr("obligations.titre")}</h2>
        <p className="text-sm text-slate-500">{tr("obligations.sousTitre")}</p>
      </div>
      {/* Stats */}
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard title={tr("obligations.total")} value={String(stats.total)} icon={<CalendarClock size={18} />} tone="indigo" />
        <StatCard title={tr("obligations.enRetard")} value={String(stats.enRetard)} icon={<AlertTriangle size={18} />} tone="rose" />
        <StatCard title={tr("obligations.urgent")} value={String(stats.urgent)} icon={<Clock size={18} />} tone="amber" />
        <StatCard title={tr("obligations.aFaire")} value={String(stats.aFaire)} icon={<FileText size={18} />} tone="sky" />
        <StatCard title={tr("obligations.terminees")} value={String(stats.terminees)} icon={<CheckCircle2 size={18} />} tone="emerald" />
      </div>
      <div className="mb-6">
        <Tabs active={tab} onChange={choisirOnglet} tabs={[
          { id: "matrix", label: tr("obligations.onglet.matrice"), icon: <LayoutGrid size={15} /> },
          { id: "calendar", label: tr("obligations.onglet.calendrier"), icon: <CalendarDays size={15} /> },
          { id: "legal", label: tr("obligations.onglet.legal"), icon: <CalendarClock size={15} /> },
        ]} />
      </div>
      {/* Filtres */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Filter size={15} className="text-slate-500" />
        <Select aria-label={tr("obligations.filtrerCategorie")} value={filterCat} onChange={(e) => setFilterCat(e.target.value)} className="h-9 w-48">
          <option value="all">{tr("obligations.toutesCategories")}</option>
          {categories.map((c) => <option key={c} value={c}>{CATEGORIE[c] ? tr(CATEGORIE[c]) : c}</option>)}
        </Select>
        <Select aria-label={tr("obligations.filtrerStatut")} value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="h-9 w-48">
          <option value="all">{tr("obligations.tousStatuts")}</option>
          {Object.entries(STATUS_META).map(([k, v]) => <option key={k} value={k}>{tr(v.cle)}</option>)}
        </Select>
        <span className="text-xs text-slate-500">{tr("obligations.compte", { n: filtered.length })}</span>
      </div>
      {tab === "matrix" && (
        <div className="space-y-6">
          {filtered.length === 0 ? (
            // P111 — trois vides, trois phrases : rien du tout, un filtre qui
            // cache tout (il se nomme, et un bouton le retire), ou tout terminé.
            <EmptyState
              icon={videObligations?.reinitialiser ? <Filter /> : <CheckCircle2 />}
              title={videObligations?.titre || tr("obligations.aucune")}
              description={videObligations?.description}
              action={videObligations?.reinitialiser
                ? <Button size="sm" variant="outline" onClick={() => { setFilterCat("all"); setFilterStatus("all"); }}>{tr("obligations.retirerFiltres")}</Button>
                : undefined}
            />
          ) : (
            Object.entries(byCategory).map(([cat, items]) => (
              <Card key={cat} className="overflow-hidden p-0">
                <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-5 py-3">
                  <h3 className="font-bold text-slate-800">{CATEGORIE[cat] ? tr(CATEGORIE[cat]) : cat}</h3>
                  <Badge tone="slate">{items.length}</Badge>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm" aria-label={tr("obligations.tableParCategorie")}>
                    <thead>
                      <tr className="border-b border-slate-100 text-left text-xs font-semibold uppercase text-slate-500">
                        <SortableTh label={tr("obligations.client")} sortKey="client" state={sort} onToggle={setSort} />
                        <SortableTh label={tr("obligations.obligation")} sortKey="label" state={sort} onToggle={setSort} />
                        <SortableTh label={tr("obligations.echeance")} sortKey="due" state={sort} onToggle={setSort} align="right" />
                        <SortableTh label={tr("obligations.jRestants")} sortKey="days" state={sort} onToggle={setSort} align="right" />
                        <SortableTh label={tr("obligations.montant")} sortKey="amount" state={sort} onToggle={setSort} align="right" />
                        <SortableTh label={tr("obligations.statut")} sortKey="status" state={sort} onToggle={setSort} align="right" />
                      </tr>
                    </thead>
                    <tbody>
                      {sortRows(items, sort, (o, key) => obligationSortValue(o, key, langue)).map((o) => {
                        const days = daysUntil(o.dueDate);
                        const isLate = days < 0 && o.status !== "paye" && o.status !== "depose";
                        const meta = STATUS_META[o.status] || STATUS_META.a_venir;
                        return (
                          <tr key={o.id} className="border-b border-slate-50 hover:bg-indigo-50/30">
                            <td className="px-4 py-2.5 font-medium text-slate-700">{o.companyName}</td>
                            <td className="px-4 py-2.5 text-slate-600">{o.label}</td>
                            <td className="px-4 py-2.5 text-right text-slate-500">{formatDate(o.dueDate)}</td>
                            <td className="px-4 py-2.5 text-center">
                              <span className={`text-xs font-bold tabular-nums ${isLate ? "text-rose-700" : days <= 7 ? "text-amber-700" : "text-slate-500"}`}>
                                {isLate ? tr("obligations.joursRetard", { n: Math.abs(days) }) : days === 0 ? tr("obligations.aujourdhui") : tr("obligations.jours", { n: days })}
                              </span>
                            </td>
                            <td className="px-4 py-2.5 text-right tabular-nums text-slate-600">{o.amount ? fcfa(o.amount) : "—"}</td>
                            <td className="px-4 py-2.5 text-center">
                              <Badge tone={meta.tone}>{meta.icon} {tr(meta.cle)}</Badge>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>
            ))
          )}
        </div>
      )}
      {tab === "calendar" && (
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <button onClick={() => setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() - 1, 1))} aria-label={tr("obligations.moisPrecedent")} className="rounded-lg p-2 hover:bg-slate-100"><ChevronLeft size={18} /></button>
            <h3 className="font-display text-lg font-bold text-slate-900">
              {new Intl.DateTimeFormat(langue === "en" ? "en-GB" : "fr-FR", { month: "long", year: "numeric" }).format(calMonth)}
            </h3>
            <button onClick={() => setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1))} aria-label={tr("obligations.moisSuivant")} className="rounded-lg p-2 hover:bg-slate-100"><ChevronRight size={18} /></button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold uppercase text-slate-500">
            {tr("obligations.joursSemaine").split(",").map((d) => <div key={d} className="py-1">{d}</div>)}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1">
            {calendarDays.map((day, i) => {
              if (!day.date) return <div key={i} className="min-h-[80px] rounded-lg bg-slate-50/50" />;
              const isToday = day.date.toISOString().slice(0, 10) === new Date().toISOString().slice(0, 10);
              const hasLate = day.obligations.some((o) => daysUntil(o.dueDate) < 0);
              return (
                <motion.div
                  key={i}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: i * 0.005 }}
                  className={`min-h-[80px] rounded-lg border p-1.5 ${isToday ? "border-indigo-300 bg-indigo-50/40" : hasLate ? "border-rose-200 bg-rose-50/30" : "border-slate-100 bg-white"}`}
                >
                  <p className={`text-xs font-bold ${isToday ? "text-indigo-600" : "text-slate-500"}`}>{day.date.getDate()}</p>
                  <div className="mt-0.5 space-y-0.5">
                    {day.obligations.slice(0, 3).map((o) => {
                      const days = daysUntil(o.dueDate);
                      const tone = days < 0 ? "bg-rose-700" : days <= 3 ? "bg-amber-700" : days <= 7 ? "bg-sky-700" : "bg-slate-600";
                      return (
                        <div key={o.id} className={`truncate rounded px-1 py-0.5 text-[9px] font-semibold text-white ${tone}`} title={`${o.companyName} — ${o.label}`}>
                          {o.companyName.slice(0, 8)}…
                        </div>
                      );
                    })}
                    {day.obligations.length > 3 && <p className="text-[9px] text-slate-500">+{tr("obligations.autres", { n: day.obligations.length - 3 })}</p>}
                  </div>
                </motion.div>
              );
            })}
          </div>
          {/* Légende */}
          <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-slate-500">
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-rose-700" /> {tr("obligations.legende.retard")}</span>
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-amber-700" /> {tr("obligations.legende.troisJours")}</span>
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-sky-700" /> {tr("obligations.legende.septJours")}</span>
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-slate-600" /> {tr("obligations.legende.plusTard")}</span>
          </div>
        </Card>
      )}
      {tab === "legal" && (
        <Card className="mb-6 p-5">
          <SectionHeading
            title={tr("obligations.feries.titre")}
            subtitle={tr("obligations.feries.sousTitre")}
            action={<Badge tone={db.holidays.length ? "emerald" : "slate"}>{tr("obligations.feries.declares", { n: db.holidays.length })}</Badge>}
          />
          <div className="grid items-end gap-3 sm:grid-cols-[160px_1fr_1fr_auto]">
            <Field label={tr("obligations.date")} required><Input type="date" value={holidayForm.date} onChange={(e) => setHolidayForm({ ...holidayForm, date: e.target.value })} /></Field>
            <Field label={tr("obligations.libelle")} required><Input placeholder="Aïd el-Fitr" value={holidayForm.label} onChange={(e) => setHolidayForm({ ...holidayForm, label: e.target.value })} /></Field>
            <Field label={tr("obligations.reference")} hint={tr("obligations.referenceHint")}><Input placeholder={tr("obligations.placeholderReference")} value={holidayForm.reference} onChange={(e) => setHolidayForm({ ...holidayForm, reference: e.target.value })} /></Field>
            <Button
              onClick={() => {
                const r = addHoliday(holidayForm.date, holidayForm.label, holidayForm.reference);
                if (!r.ok) { toast(r.error); return; }
                toast(tr("obligations.toast.ferieAjoute"), tr("obligations.toast.ferieAjouteDetail"), "success");
                setHolidayForm({ date: "", label: "", reference: "" });
              }}
              disabled={!holidayForm.date || !holidayForm.label}
            >
              <Plus size={15} /> {tr("obligations.declarer")}
            </Button>
          </div>
          {db.holidays.length > 0 ? (
            <div className="mt-4 divide-y divide-slate-100">
              {db.holidays.map((h) => (
                <div key={h.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-800"><span className="font-mono text-xs text-slate-500">{h.date}</span> · {h.label}</p>
                    {h.reference && <p className="text-xs text-slate-500">{h.reference}</p>}
                  </div>
                  <button
                    onClick={() => { removeHoliday(h.id); toast(tr("obligations.toast.ferieRetire"), undefined, "info"); }}
                    className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-700"
                    aria-label={tr("obligations.retirerFerie", { nom: h.label })}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-4 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500">
              {tr("obligations.aucunFerie")}
            </p>
          )}
        </Card>
      )}
      {tab === "legal" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard title={tr("obligations.echeancesMois", { n: horizon })} value={String(legalCalendar.summary.total)} icon={<CalendarClock size={18} />} tone="indigo" />
            <StatCard title={tr("obligations.statut.en_retard")} value={String(legalCalendar.summary.overdue)} icon={<AlertTriangle size={18} />} tone="rose" />
            <StatCard title={tr("obligations.sous30Jours")} value={String(legalCalendar.summary.next30)} icon={<Clock size={18} />} tone="amber" />
            <StatCard title={tr("obligations.reportees")} value={String(legalCalendar.summary.prorogated)} icon={<CalendarDays size={18} />} tone="sky" />
          </div>
          <Card className="p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-slate-800">{tr("obligations.calendrierLegalTitre")}</h3>
                <p className="text-xs text-slate-500">
                  {tr("obligations.calendrierLegalDetail")}
                </p>
              </div>
              <Select aria-label={tr("obligations.horizon")} value={String(horizon)} onChange={(e) => setHorizon(Number(e.target.value))} className="h-9 w-40">
                <option value="12">{tr("obligations.douzeMois")}</option>
                <option value="24">{tr("obligations.vingtQuatreMois")}</option>
              </Select>
            </div>
            {legalCalendar.instances.length === 0 ? (
              <EmptyState icon={<CalendarClock />} title={tr("obligations.aucuneEcheance")} description={tr("obligations.selectionnerEntreprises")} />
            ) : (
              <div className="space-y-5">
                {legalCalendar.byMonth.map((bucket) => (
                  <div key={bucket.key}>
                    <div className="mb-2 flex items-center gap-2">
                      <h4 className="text-sm font-bold capitalize text-slate-700">{bucket.label}</h4>
                      <Badge tone="slate">{bucket.items.length}</Badge>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm" aria-label={tr("obligations.tableEcheances")}>
                        <thead>
                          <tr className="border-b border-slate-100 text-left text-xs font-semibold uppercase text-slate-500">
                            <th scope="col" className="px-3 py-2">{tr("obligations.entreprise")}</th>
                            <th scope="col" className="px-3 py-2">{tr("obligations.obligation")}</th>
                            <th scope="col" className="px-3 py-2">{tr("obligations.organisme")}</th>
                            <th scope="col" className="px-3 py-2">{tr("obligations.periode")}</th>
                            <th scope="col" className="px-3 py-2 text-right">{tr("obligations.echeance")}</th>
                            <th scope="col" className="px-3 py-2">{tr("obligations.report")}</th>
                            <th scope="col" className="px-3 py-2 text-center">{tr("obligations.statut")}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {bucket.items.map((i) => (
                            <tr key={i.id} className="border-b border-slate-50">
                              <td className="px-3 py-2.5 font-medium text-slate-700">{i.companyName}</td>
                              <td className="px-3 py-2.5 text-slate-600">{i.obligationName}</td>
                              <td className="px-3 py-2.5"><Badge tone="slate">{i.organism}</Badge></td>
                              <td className="px-3 py-2.5 capitalize text-slate-500">{i.periodLabel}</td>
                              <td className="px-3 py-2.5 text-right tabular-nums text-slate-600">{formatDate(i.dueDate)}</td>
                              <td className="px-3 py-2.5 text-xs text-slate-500">{i.prorogatedFrom ? tr("obligations.reportLe", { date: formatDate(i.prorogatedFrom) }) : "—"}</td>
                              <td className="px-3 py-2.5 text-center">
                                <Badge tone={i.status === "en_retard" ? "rose" : "sky"}>{tr(i.status === "en_retard" ? "obligations.statut.en_retard" : "obligations.statut.a_venir")}</Badge>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
          <Card className="p-5">
            <h3 className="mb-2 text-sm font-bold text-slate-800">{tr("obligations.limitesTitre")}</h3>
            <ul className="space-y-1 text-xs text-slate-500">
              {legalCalendar.summary.limits.map((l) => (
                <li key={l} className="flex gap-2"><AlertTriangle size={13} className="mt-0.5 shrink-0 text-amber-700" /><span>{l}</span></li>
              ))}
            </ul>
          </Card>
        </div>
      )}
    </Page>
  );
}
