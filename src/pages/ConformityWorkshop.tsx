import { useMemo, useState } from "react";
import { ShieldCheck, CheckCircle2, AlertTriangle, XCircle, Activity, ArrowLeft, Radio } from "lucide-react";
import { companiesForUser } from "../lib/scope";
import { touchesClavier } from "../lib/clavier";
import { useDB } from "../lib/store";
import { useAuth } from "../lib/auth";
import { Page } from "../components/Layout";
import { Card, Badge, EmptyState, StatCard, Tabs } from "../components/ui";
import { usePortfolioCoherence, useLiveCoherence } from "../lib/liveCoherence";
import { seuilInk } from "../lib/palette";
import { useOngletUrl } from "../lib/useOngletUrl";
import { estConformeDossier, raisonAnomalies, raisonPortefeuilleVide } from "../lib/raisonConformite";
import { libelleScore, poidsMoyenne, scoreMoyen } from "../lib/scoreDossier";

/** P82 — les onglets vivent dans l'URL : `?onglet=` (liste validante). */
const ONGLETS: string[] = ["coherence", "normatif", "anomalies"];
const ONGLETS_DEFAUT = "coherence";

export default function ConformityWorkshop() {
  const db = useDB();
  const { user } = useAuth();
  const [selected, setSelected] = useState<string | null>(null);
  const portfolio = usePortfolioCoherence(user?.organizationId || "");
  const companies = companiesForUser(db, user);
  // P130 — la moyenne ne porte que sur les dossiers **évalués** : un dossier sans
  // écriture n'a pas de score et ne peut pas tirer la moyenne vers le haut.
  // P158 — la moyenne pèse ce que les dossiers comptabilisent : un dossier de
  // 2 écritures ne tire plus la moyenne autant qu'un dossier de 2 000.
  const dossiers = portfolio.map((p) => ({ score: p.score, ecritures: p.entries }));
  const avgScore = scoreMoyen(dossiers);
  const poidsAverage = poidsMoyenne(dossiers);
  // P120 — un dossier sans écriture n'est pas « conforme » : ses contrôles passent
  // sur le vide. Le compteur l'exclut, et la carte le dit.
  const conforme = portfolio.filter((p) => estConformeDossier({ entries: p.entries, score: p.score, issues: p.issues })).length;
  const videPortefeuille = raisonPortefeuilleVide();
  const critiques = portfolio.reduce((s, p) => s + p.critical, 0);
  const current = companies.find((c) => c.id === selected);

  return (
    <Page>
      <div className="mb-5 flex items-center gap-2"><Radio size={16} className="text-emerald-700 live-dot" /><div><h2 className="text-xl font-black tracking-tight text-slate-900">Atelier de conformité & cohérence</h2><p className="text-sm text-slate-500">Évaluation découplée par entreprise · cohérence recalculée en direct</p></div></div>
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard title="Entreprises" value={String(portfolio.length)} icon={<ShieldCheck size={18} />} tone="indigo" />
        <StatCard title="Score moyen pondéré" value={libelleScore(avgScore)} icon={<Activity size={18} />} tone={avgScore !== null && avgScore >= 80 ? "emerald" : "amber"} />
        <StatCard title="Conformes" value={String(conforme)} icon={<CheckCircle2 size={18} />} tone="emerald" />
        <StatCard title="Anomalies critiques" value={String(critiques)} icon={<AlertTriangle size={18} />} tone={critiques ? "rose" : "emerald"} />
      </div>
      {avgScore !== null && (
        <p className="-mt-3 mb-5 text-xs text-slate-500">
          Moyenne pondérée par les écritures : <strong className="text-slate-700">{poidsAverage.toLocaleString("fr-FR")}</strong> écritures évaluées
          — un dossier de 2 écritures ne pèse pas comme un dossier de 2 000.
        </p>
      )}
      {!current ? (
        portfolio.length === 0 ? (
          <EmptyState icon={<ShieldCheck />} title={videPortefeuille.titre} description={videPortefeuille.description} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{portfolio.map((p) => {
            const tone = p.score === null ? seuilInk(0) : seuilInk(p.score);
            return (
              <Card key={p.company.id} hover className="cursor-pointer p-5" onClick={() => setSelected(p.company.id)} {...touchesClavier(() => setSelected(p.company.id))}>
                <div className="flex items-start justify-between"><div className="flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white"><ShieldCheck size={18} /></div><div><p className="font-bold text-slate-800">{p.company.name}</p><p className="text-xs text-slate-500">{p.entries} écritures</p></div></div>{p.critical > 0 && <Badge tone="rose">{p.critical} critique</Badge>}</div>
                <div className="mt-4 flex items-center justify-between text-xs text-slate-500"><span>Score de conformité</span><span className="flex items-center gap-1 text-emerald-700"><span className="live-dot h-1.5 w-1.5 rounded-full bg-emerald-600" /> en direct</span></div>
                {p.score === null ? (
                  <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">
                    Aucune écriture : rien à évaluer, donc pas de score — ni 100 % ni 0 %. Les contrôles passent sur le vide, et un dossier qui n'a jamais comptabilisé ne peut pas être jugé.
                  </p>
                ) : (
                <div className="mt-2 flex items-center gap-3">
                  <div className="relative flex h-12 w-12 items-center justify-center"><svg width={48} height={48} className="-rotate-90"><circle cx={24} cy={24} r={20} fill="none" stroke="#e2e8f0" strokeWidth={4} /><circle cx={24} cy={24} r={20} fill="none" stroke={tone} strokeWidth={4} strokeLinecap="round" strokeDasharray={125.6} strokeDashoffset={125.6 - (p.score / 100) * 125.6} /></svg><span className="absolute text-xs font-bold" style={{ color: tone }}>{p.score}</span></div>
                  <div className="flex-1 space-y-1 text-xs"><div className="flex justify-between"><span className="text-slate-500">Cohérence</span><span className="font-semibold text-slate-700">{p.coherence.score}% · {p.coherence.koCount} écarts</span></div><div className="flex justify-between"><span className="text-slate-500">Plan normatif</span><span className="font-semibold text-slate-700">{p.normative.score}% · {p.normative.koCount} ko</span></div><div className="flex justify-between"><span className="text-slate-500">Anomalies</span><span className="font-semibold text-slate-700">{p.issues}</span></div></div>
                </div>
                )}
              </Card>
            );
          })}</div>
        )
      ) : (
        <SessionDetail companyId={current.id} companyName={current.name} onBack={() => setSelected(null)} />
      )}
    </Page>
  );
}

function SessionDetail({ companyId, companyName, onBack }: { companyId: string; companyName: string; onBack: () => void }) {
  const db = useDB();
  const live = useLiveCoherence(companyId);
  const [tab, choisirOnglet] = useOngletUrl(ONGLETS, ONGLETS_DEFAUT);
  const cats = useMemo(() => [...new Set(live.coherence.lines.map((l) => l.cat))], [live.coherence.lines]);
  // P120 — « Aucune anomalie » ne compte que les anomalies **déclarées** : les
  // écarts de contrôle vivent dans les autres onglets et doivent être nommés.
  const raison = raisonAnomalies({
    declarees: live.openIssues,
    koCoherence: live.coherence.koCount,
    koNormatif: live.normative.koCount,
    avertissements: live.coherence.warnCount,
    ecritures: db.entries.filter((e) => e.companyId === companyId).length,
  });
  return (
    <div>
      <button onClick={onBack} className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-slate-500 hover:text-indigo-600"><ArrowLeft size={15} /> Portefeuille</button>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div><h2 className="text-xl font-black tracking-tight text-slate-900">{companyName}</h2><p className="flex items-center gap-1.5 text-sm text-slate-500"><span className="live-dot h-2 w-2 rounded-full bg-emerald-600" /> Cohérence en direct · recalculée à chaque modification</p></div>
        <div className="ml-auto flex items-center gap-2"><Badge tone={live.score === null ? "slate" : live.score >= 80 ? "emerald" : live.score >= 60 ? "amber" : "rose"}>{live.score === null ? "Score — (aucune écriture)" : `Score ${live.score}%`}</Badge><Badge tone="sky">Cohérence {live.coherence.score}%</Badge><Badge tone="violet">Normatif {live.normative.score}%</Badge></div>
      </div>
      <div className="mb-6"><Tabs active={tab} onChange={choisirOnglet} tabs={[{ id: "coherence", label: `Contrôles C1…C9 (${live.coherence.lines.length})` }, { id: "normatif", label: `Plan normatif (${live.normative.checks.length})` }, { id: "anomalies", label: `Anomalies (${live.openIssues})` }]} /></div>
      {tab === "coherence" && (
        <Card className="p-5">
          <div className="mb-3 flex flex-wrap gap-2"><Badge tone="emerald">OK! {live.coherence.okCount}</Badge><Badge tone="rose">Déséquilibrés {live.coherence.koCount}</Badge><Badge tone="amber">Avertissements {live.coherence.warnCount}</Badge></div>
          {cats.map((cat) => {
            const cl = live.coherence.lines.filter((l) => l.cat === cat);
            const ko = cl.some((l) => l.status !== "OK!");
            return (
              <div key={cat} className="mb-4">
                <p className="mb-1.5 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500">{cat} {ko ? <Badge tone="rose">déséquilibré</Badge> : <Badge tone="emerald">OK!</Badge>}</p>
                <div className="overflow-x-auto rounded-xl border border-slate-100"><table className="w-full text-xs" aria-label="Anomalies critiques de conformité">
                  <thead className="bg-slate-50 text-slate-500"><tr><th scope="col" className="px-2 py-2 text-left">Réf.</th><th scope="col" className="px-3 py-2 text-left">Intitulé</th><th scope="col" className="px-3 py-2 text-right">État N</th><th scope="col" className="px-3 py-2 text-right">Note N</th><th scope="col" className="px-2 py-2 text-right">Écart</th><th scope="col" className="px-2 py-2 text-center">Statut</th></tr></thead>
                  <tbody>{cl.map((l, i) => (<tr key={i} className="border-t border-slate-50"><td className="px-2 py-1.5 font-mono font-semibold text-slate-600">{l.ref}</td><td className="px-3 py-1.5 text-slate-700">{l.label}</td><td className="px-3 py-1.5 text-right tabular-nums">{new Intl.NumberFormat("fr-FR").format(l.etatN)}</td><td className="px-3 py-1.5 text-right tabular-nums">{new Intl.NumberFormat("fr-FR").format(l.noteN)}</td><td className={`px-2 py-1.5 text-right tabular-nums ${l.ecartN !== 0 ? "font-semibold text-rose-700" : "text-slate-500"}`}>{new Intl.NumberFormat("fr-FR").format(l.ecartN)}</td><td className="px-2 py-1.5 text-center"><span className={l.status === "OK!" ? "font-bold text-emerald-700" : "font-bold text-rose-700"}>{l.status}</span></td></tr>))}</tbody>
                </table></div>
              </div>
            );
          })}
        </Card>
      )}
      {tab === "normatif" && (
        <Card className="p-5">
          <SectionTitle title="Contrôle normatif du plan & de la chaîne des écritures" />
          <div className="space-y-2">{live.normative.checks.map((c) => (
            <div key={c.id} className="flex items-start gap-3 rounded-xl border border-slate-100 px-4 py-3">
              {c.status === "OK!" ? <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-700" /> : c.status === "Avertissement" ? <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-700" /> : <XCircle size={18} className="mt-0.5 shrink-0 text-rose-700" />}
              <div className="flex-1"><div className="flex items-center justify-between"><p className="font-semibold text-slate-800">{c.title}</p><span className={c.status === "OK!" ? "text-xs font-bold text-emerald-700" : c.status === "Avertissement" ? "text-xs font-bold text-amber-700" : "text-xs font-bold text-rose-700"}>{c.status}</span></div><p className="mt-0.5 text-xs text-slate-500">{c.detail}</p>{c.data && <p className="mt-0.5 text-[11px] tabular-nums text-slate-500">{c.data}</p>}</div>
            </div>
          ))}</div>
        </Card>
      )}
      {tab === "anomalies" && (
        <Card className="p-5">
          <SectionTitle title="Anomalies de conformité ouvertes" />
          {live.openIssues === 0 ? (
            <EmptyState
              icon={raison?.ton === "ok" ? <CheckCircle2 /> : raison?.ton === "attention" ? <AlertTriangle /> : <ShieldCheck />}
              title={raison?.titre ?? "Aucune anomalie déclarée"}
              description={raison?.description}
            />
          ) : (
            <div className="space-y-2">{db.complianceIssues.filter((i) => i.companyId === companyId && !i.resolved).map((i) => (
              <div key={i.id} className="flex items-center justify-between rounded-xl border border-slate-100 px-4 py-3"><div className="flex items-center gap-2"><Badge tone={i.severity === "critical" ? "rose" : i.severity === "warning" ? "amber" : "sky"}>{i.severity}</Badge><div><p className="font-semibold text-slate-800">{i.title}</p><p className="text-xs text-slate-500">{i.recommendation}</p></div></div></div>
            ))}</div>
          )}
        </Card>
      )}
    </div>
  );
}

function SectionTitle({ title }: { title: string }) { return <p className="mb-3 font-display text-sm font-bold text-slate-700">{title}</p>; }
