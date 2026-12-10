import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight, ShieldCheck, Sparkles, Building2, BookOpen, Receipt, Landmark,
  Users, FileBarChart, BarChart3, Globe2, Lock, Zap, CheckCircle2, TrendingUp,
  FileText, BrainCircuit, Layers, Star,
} from "lucide-react";
import { Button, Card, Badge, AuroraBackground, AnimatedCounter } from "../components/ui";
import { useDB } from "../lib/store";
import { texteur, type Cle, type Langue } from "../lib/i18n";

/**
 * P204 — la page publique se dit dans la langue du dossier.
 *
 * Les listes ci-dessous ne portent plus de **mots** mais des **clés** : un
 * module ajouté sans traduction ne compile pas (`Cle`), et la page ne peut pas
 * rendre une phrase française au milieu d'une page anglaise.
 */
const MODULES: { icon: React.ReactNode; t: Cle; d: Cle }[] = [
  { icon: <BookOpen size={20} />, t: "landing.module.compta.t", d: "landing.module.compta.d" },
  { icon: <Receipt size={20} />, t: "landing.module.fiscal.t", d: "landing.module.fiscal.d" },
  { icon: <FileText size={20} />, t: "landing.module.documents.t", d: "landing.module.documents.d" },
  { icon: <Landmark size={20} />, t: "landing.module.banque.t", d: "landing.module.banque.d" },
  { icon: <FileBarChart size={20} />, t: "landing.module.etats.t", d: "landing.module.etats.d" },
  { icon: <ShieldCheck size={20} />, t: "landing.module.conformite.t", d: "landing.module.conformite.d" },
  { icon: <Users size={20} />, t: "landing.module.paie.t", d: "landing.module.paie.d" },
  { icon: <Sparkles size={20} />, t: "landing.module.ia.t", d: "landing.module.ia.d" },
];

/**
 * P204 — les plans sont des **données** (nom, prix, période), sauf deux choses
 * qui se disent : la période et la liste des prestations.
 */
const PLANS: {
  nom: Cle; price: number; periode: Cle; desc: Cle; features: Cle[]; cta: Cle;
  tone: "outline" | "primary"; popular?: boolean;
}[] = [
  { nom: "landing.plan.essai.nom", price: 0, periode: "landing.periode.jours", desc: "landing.plan.essai.desc",
    features: ["landing.plan.essai.f1", "landing.plan.essai.f2", "landing.plan.essai.f3", "landing.plan.essai.f4"],
    cta: "landing.plan.essai.cta", tone: "outline" },
  { nom: "landing.plan.starter.nom", price: 35000, periode: "landing.periode.mois", desc: "landing.plan.starter.desc",
    features: ["landing.plan.starter.f1", "landing.plan.starter.f2", "landing.plan.starter.f3", "landing.plan.starter.f4"],
    cta: "landing.plan.starter.cta", tone: "outline" },
  { nom: "landing.plan.pro.nom", price: 75000, periode: "landing.periode.mois", desc: "landing.plan.pro.desc",
    features: ["landing.plan.pro.f1", "landing.plan.pro.f2", "landing.plan.pro.f3", "landing.plan.pro.f4", "landing.plan.pro.f5"],
    cta: "landing.plan.pro.cta", tone: "primary", popular: true },
  { nom: "landing.plan.enterprise.nom", price: 250000, periode: "landing.periode.mois", desc: "landing.plan.enterprise.desc",
    features: ["landing.plan.enterprise.f1", "landing.plan.enterprise.f2", "landing.plan.enterprise.f3", "landing.plan.enterprise.f4"],
    cta: "landing.plan.enterprise.cta", tone: "outline" },
];

const COUNTRIES: Cle[] = ["landing.pays.tg", "landing.pays.bj", "landing.pays.ci", "landing.pays.sn", "landing.pays.bf"];

/** Un montant se sépare selon la langue du lecteur, pas selon celle du code. */
function fcfaShort(n: number, langue: Langue) {
  return new Intl.NumberFormat(langue === "en" ? "en-GB" : "fr-FR").format(n);
}

/** P204 — les six engagements, en clés : un atout sans traduction ne compile pas. */
const ATOUTS: { icon: React.ReactNode; t: Cle; d: Cle }[] = [
  { icon: <ShieldCheck />, t: "landing.feature.moteur.t", d: "landing.feature.moteur.d" },
  { icon: <BookOpen />, t: "landing.feature.integrite.t", d: "landing.feature.integrite.d" },
  { icon: <Lock />, t: "landing.feature.multiTenant.t", d: "landing.feature.multiTenant.d" },
  { icon: <Receipt />, t: "landing.feature.calcul.t", d: "landing.feature.calcul.d" },
  { icon: <Zap />, t: "landing.feature.saisie.t", d: "landing.feature.saisie.d" },
  { icon: <Building2 />, t: "landing.feature.portail.t", d: "landing.feature.portail.d" },
];

export default function Landing() {
  const db = useDB();
  const langue = db.preferences.langue;
  const tr = texteur(langue);
  return (
    <div className="relative min-h-screen overflow-hidden">
      <div aria-hidden="true" className="workspace-grid" />
      {/* Nav */}
      <header className="sticky top-0 z-40">
        <div className="glass border-b border-white/40">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 font-black text-white shadow-lg shadow-indigo-500/40">F<span className="live-dot absolute -right-1 -top-1 h-2 w-2 rounded-full bg-emerald-400" /></div>
              <div><p className="font-display text-lg font-extrabold leading-none tracking-tight text-slate-900">FIMAAC</p><p className="text-[10px] font-medium uppercase tracking-wider text-slate-500">Finance · Management · Accounting</p></div>
            </div>
            <nav className="hidden items-center gap-8 text-sm font-medium text-slate-600 md:flex">
              <a href="#modules" className="transition hover:text-indigo-600">{tr("landing.nav.modules")}</a>
              <a href="#fonctionnalites" className="transition hover:text-indigo-600">{tr("landing.nav.fonctionnalites")}</a>
              <a href="#tarifs" className="transition hover:text-indigo-600">{tr("landing.nav.tarifs")}</a>
              <a href="#pays" className="transition hover:text-indigo-600">{tr("landing.nav.pays")}</a>
            </nav>
            <div className="flex items-center gap-2">
              <Link to="/login"><Button variant="ghost" size="sm">{tr("landing.connexion")}</Button></Link>
              <Link to="/register"><Button size="sm">{tr("landing.demarrer")} <ArrowRight size={15} /></Button></Link>
            </div>
          </div>
        </div>
      </header>
      {/* Hero */}
      <section className="relative">
        <AuroraBackground />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:py-24 lg:px-8">
          <div>
            <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
              <Badge tone="violet" className="mb-5 px-3 py-1"><Globe2 size={13} /> {tr("landing.badge.ohada")}</Badge>
              <h1 className="font-display text-4xl font-extrabold leading-[1.05] tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
                {/* whitespace-pre : un inline-block colle son espace final (« Lesystème »)
                    — l'espace doit donc être préservé explicitement dans chaque mot. */}
                {tr("landing.hero.titre1").split(" ").map((w, i, mots) => (
                  <motion.span key={i} className="inline-block whitespace-pre" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.06 }}>{w}{i < mots.length - 1 ? " " : ""}</motion.span>
                ))}
                <span className="text-gradient block py-1">{tr("landing.hero.titre2")}</span>
              </h1>
              <motion.p className="mt-5 max-w-xl text-lg text-slate-600" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }}>
                {tr("landing.hero.texte")} <span className="font-semibold text-slate-800">{tr("landing.hero.texteFort")}</span>
              </motion.p>
              <motion.div className="mt-8 flex flex-wrap items-center gap-3" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }}>
                <Link to="/register"><Button size="lg">{tr("landing.hero.creerCabinet")} <ArrowRight size={18} /></Button></Link>
                <Link to="/login"><Button size="lg" variant="outline">{tr("landing.hero.seConnecter")}</Button></Link>
              </motion.div>
              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-500">
                <span className="flex items-center gap-1.5"><CheckCircle2 size={15} className="text-emerald-700" /> {tr("landing.point.multiTenant")}</span>
                <span className="flex items-center gap-1.5"><CheckCircle2 size={15} className="text-emerald-700" /> {tr("landing.point.moteur")}</span>
                <span className="flex items-center gap-1.5"><CheckCircle2 size={15} className="text-emerald-700" /> {tr("landing.point.ia")}</span>
              </div>
            </motion.div>
          </div>
          {/* Floating bento preview */}
          <motion.div initial={{ opacity: 0, scale: 0.95, y: 30 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.2 }} className="relative">
            <motion.div animate={{ y: [0, -12, 0] }} transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }} className="relative">
              <Card className="overflow-hidden p-0 shadow-2xl">
                <div className="flex items-center gap-2 border-b border-slate-100 bg-slate-50/80 px-4 py-3">
                  <span className="h-3 w-3 rounded-full bg-rose-500" /><span className="h-3 w-3 rounded-full bg-amber-600" /><span className="h-3 w-3 rounded-full bg-emerald-600" />
                  <span className="ml-2 text-xs font-medium text-slate-500">{tr("landing.apercu.titre")}</span>
                  <span className="ml-auto flex items-center gap-1 text-[10px] font-semibold text-emerald-700"><span className="live-dot h-1.5 w-1.5 rounded-full bg-emerald-600" /> {tr("landing.apercu.enDirect")}</span>
                </div>
                <div className="grid grid-cols-3 gap-3 p-5">
                  {[[tr("landing.apercu.clients"), "42"], [tr("landing.apercu.echeances"), "7"], [tr("landing.apercu.conformite"), "94%"]].map(([l, v]) => (
                    <div key={l} className="rounded-2xl border border-slate-100 bg-white/70 p-3"><p className="text-[10px] font-medium text-slate-500">{l}</p><p className="font-display mt-1 text-xl font-extrabold text-slate-800">{v}</p></div>
                  ))}
                </div>
                <div className="rounded-2xl bg-gradient-to-br from-indigo-50 to-violet-50 p-4">
                  <div className="mb-3 flex items-center justify-between"><span className="text-xs font-semibold text-slate-600">{tr("landing.apercu.ca")}</span><Badge tone="emerald"><TrendingUp size={11} /> +12 %</Badge></div>
                  <div className="flex h-24 items-end gap-1.5">{[40, 55, 48, 70, 62, 85, 95].map((h, i) => <motion.div key={i} className="flex-1 rounded-t bg-gradient-to-t from-indigo-500 to-violet-500" initial={{ height: 0 }} animate={{ height: `${h}%` }} transition={{ delay: 0.8 + i * 0.1 }} />)}</div>
                </div>
              </Card>
              <motion.div animate={{ y: [0, 12, 0] }} transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }} className="absolute -bottom-6 -left-6 hidden w-44 rounded-2xl border border-white/60 bg-white/80 p-4 shadow-xl backdrop-blur-xl sm:block">
                <div className="flex items-center gap-2"><div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700"><ShieldCheck size={16} /></div><div><p className="text-xs font-bold text-slate-800">{tr("landing.apercu.conformite")}</p><p className="text-[10px] text-slate-500">{tr("landing.apercu.score", { n: 94 })}</p></div></div>
              </motion.div>
              <motion.div animate={{ y: [0, -10, 0] }} transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }} className="absolute -right-4 -top-4 hidden rounded-2xl border border-white/60 bg-white/80 p-3 shadow-xl backdrop-blur-xl sm:block">
                <div className="flex items-center gap-2"><div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-100 text-violet-600"><BrainCircuit size={16} /></div><p className="text-[11px] font-bold text-slate-800">IA</p></div>
              </motion.div>
            </motion.div>
          </motion.div>
        </div>
      </section>
      {/* Stats */}
      <section className="relative">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-4 py-12 sm:px-6 lg:grid-cols-4 lg:px-8">
          {[{ v: 16, s: tr("landing.stats.modules") }, { v: 100, s: tr("landing.stats.equilibre"), p: "%" }, { v: 8, s: tr("landing.stats.classes") }, { v: 5, s: tr("landing.stats.pays") }].map((x, i) => (
            <motion.div key={x.s} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.06 }} className="text-center">
              <p className="font-display text-gradient text-4xl font-extrabold sm:text-5xl"><AnimatedCounter value={x.v} />{x.p || ""}</p>
              <p className="mt-1 text-sm text-slate-500">{x.s}</p>
            </motion.div>
          ))}
        </div>
      </section>
      {/* Modules */}
      <section id="modules" className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto mb-12 max-w-2xl text-center">
          <Badge tone="indigo" className="mb-3"><Layers size={13} /> {tr("landing.modules.badge")}</Badge>
          <h2 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">{tr("landing.modules.titre")}</h2>
          <p className="mt-3 text-slate-600">{tr("landing.modules.texte")}</p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {MODULES.map((m, i) => (
            <motion.div key={m.t} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.05 }}>
              <Card hover className="h-full p-5">
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-500/30">{m.icon}</div>
                <h3 className="font-display font-bold text-slate-900">{tr(m.t)}</h3>
                <p className="mt-1.5 text-sm text-slate-500">{tr(m.d)}</p>
              </Card>
            </motion.div>
          ))}
        </div>
      </section>
      {/* Features */}
      <section id="fonctionnalites" className="relative bg-gradient-to-b from-white/60 to-slate-100/60 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-12 max-w-2xl text-center">
            <Badge tone="violet" className="mb-3"><Lock size={13} /> {tr("landing.features.badge")}</Badge>
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">{tr("landing.features.titre")}</h2>
            <p className="mt-3 text-slate-600">{tr("landing.features.texte")}</p>
          </div>
          <div className="grid gap-6 lg:grid-cols-3">
            {ATOUTS.map((f) => (
              <Card key={f.t} hover className="p-6"><div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">{f.icon}</div><h3 className="font-display text-lg font-bold text-slate-900">{tr(f.t)}</h3><p className="mt-2 text-sm text-slate-500">{tr(f.d)}</p></Card>
            ))}
          </div>
        </div>
      </section>
      {/* Countries */}
      <section id="pays" className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-[32px] bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 p-10 text-center shadow-2xl sm:p-16">
          <AuroraBackground />
          <div className="relative">
            <Globe2 className="mx-auto mb-4 text-white" size={40} />
            <h2 className="font-display text-3xl font-extrabold text-white sm:text-4xl">{tr("landing.pays.titre")}</h2>
            <p className="mx-auto mt-3 max-w-xl text-indigo-100">{tr("landing.pays.texte")}</p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">{COUNTRIES.map((c) => <span key={c} className="rounded-full bg-white/15 px-4 py-2 text-sm font-semibold text-white backdrop-blur-sm">{tr(c)}</span>)}</div>
          </div>
        </div>
      </section>
      {/* Pricing */}
      <section id="tarifs" className="relative py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-12 max-w-2xl text-center">
            <Badge tone="emerald" className="mb-3"><BarChart3 size={13} /> {tr("landing.tarifs.badge")}</Badge>
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">{tr("landing.tarifs.titre")}</h2>
            <p className="mt-3 text-slate-600">{tr("landing.tarifs.texte")}</p>
          </div>
          <div className="grid gap-6 lg:grid-cols-4">
            {PLANS.map((p) => (
              <Card key={p.nom} hover className={`relative flex flex-col p-6 ${p.popular ? "ring-2 ring-indigo-500" : ""}`}>
                {p.popular && <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 px-3 py-1 text-xs font-bold text-white shadow-lg">{tr("landing.populaire")}</span>}
                <p className="text-sm font-bold uppercase tracking-wide text-indigo-600">{tr(p.nom)}</p>
                <div className="mt-3 flex items-end gap-1"><span className="font-display text-3xl font-extrabold text-slate-900"><AnimatedCounter value={p.price} format={(n) => fcfaShort(n, langue)} /></span><span className="mb-1 text-xs text-slate-500">{tr(p.periode)}</span></div>
                <p className="mt-1 text-sm text-slate-500">{tr(p.desc)}</p>
                <ul className="mt-5 flex-1 space-y-2.5">{p.features.map((f) => <li key={f} className="flex items-start gap-2 text-sm text-slate-600"><CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-700" /> {tr(f)}</li>)}</ul>
                <Link to="/register" className="mt-6"><Button variant={p.tone} className="w-full">{tr(p.cta)}</Button></Link>
              </Card>
            ))}
          </div>
        </div>
      </section>
      {/* CTA */}
      <section className="relative mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        <Card className="overflow-hidden p-0">
          <div className="relative grid items-center gap-8 p-10 lg:grid-cols-2 lg:p-14">
            <AuroraBackground />
            <div className="relative">
              <div className="mb-3 flex items-center gap-1 text-amber-400">{[...Array(5)].map((_, i) => <Star key={i} size={16} fill="currentColor" />)}</div>
              <h2 className="font-display text-3xl font-extrabold tracking-tight text-slate-900">{tr("landing.cta.titre")}</h2>
              <p className="mt-3 text-slate-600">{tr("landing.cta.texte")}</p>
              <div className="mt-6 flex flex-wrap gap-3"><Link to="/register"><Button size="lg">{tr("landing.cta.creerCabinet")} <ArrowRight size={18} /></Button></Link><Link to="/login"><Button size="lg" variant="outline">{tr("landing.cta.dejaCompte")}</Button></Link></div>
            </div>
            <div className="relative flex items-center justify-center gap-4">
              <div className="animate-float rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 p-5 text-white shadow-xl"><Building2 size={28} /><p className="mt-2 text-sm font-semibold">{tr("landing.cabinet")}</p></div>
              <div className="animate-float2 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 p-5 text-white shadow-xl"><Users size={28} /><p className="mt-2 text-sm font-semibold">{tr("landing.client")}</p></div>
            </div>
          </div>
        </Card>
      </section>
      <footer className="relative border-t border-slate-200 bg-slate-900 py-10 text-slate-500">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 sm:px-6 md:flex-row lg:px-8">
          <div className="flex items-center gap-2"><div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-fuchsia-600 font-black text-white">F</div><span className="font-display font-extrabold text-white">FIMAAC</span></div>
          <p className="text-xs">{tr("landing.footer.mention", { n: new Date().getFullYear() })}</p>
          <p className="text-[11px]">{tr("landing.footer.exactitude")}</p>
        </div>
      </footer>
    </div>
  );
}
