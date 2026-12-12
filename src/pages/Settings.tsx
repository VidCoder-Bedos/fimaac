import { useRef, useState } from "react";
import { CreditCard, Check, AlertTriangle, Download, Upload, RotateCcw, CheckCircle2, KeyRound, Mail } from "lucide-react";
import { useDB, getDB, resetDBAvecVerrou, exportDB, importDBAvecVerrou } from "../lib/store";
import { contientOriginauxSession } from "../lib/documentStore";
import { useAuth } from "../lib/auth";
import { Page } from "../components/Layout";
import { Card, Button, Badge, StatusBadge, SectionHeading, Tabs, Avatar, Field, Input, Modal } from "../components/ui";
import { Can } from "../components/Can";
import { changePlan, payInvoice, changeOwnPassword, changeOwnEmail, setExigerTiersCabinet } from "../lib/actions";
import { hasPermission, libelleRole } from "../lib/permissions";
import type { Organization } from "../lib/types";
import { fcfa, formatDate } from "../lib/format";
import { toast } from "../lib/toast";
import { useOngletUrl } from "../lib/useOngletUrl";
import { texteur, type Cle, type Langue } from "../lib/i18n";

/**
 * P197 — l'offre est un **catalogue**, pas un tableau.
 *
 * Avant ce lot, les quatre plans portaient leurs noms et leurs arguments en
 * français dans la constante : un client anglophone lisait « 3 utilisateurs »
 * sous un bouton « Choose ». Les clés sont typées (`Cle`) : un plan écrit sans
 * traduction ne compile pas.
 */
const PLANS: { id: "trial" | "starter" | "pro" | "enterprise"; nom: Cle; price: number; features: Cle[] }[] = [
  { id: "trial", nom: "facturation.planEssai", price: 0, features: ["facturation.f1Cabinet", "facturation.f3Utilisateurs", "facturation.fTousModules"] },
  { id: "starter", nom: "facturation.planStarter", price: 35000, features: ["facturation.f50Clients", "facturation.f5Utilisateurs", "facturation.fComptaFiscalite"] },
  { id: "pro", nom: "facturation.planPro", price: 75000, features: ["facturation.fClientsIllimites", "facturation.f15Utilisateurs", "facturation.fEtatsIaConformite"] },
  { id: "enterprise", nom: "facturation.planEnterprise", price: 250000, features: ["facturation.fIllimite", "facturation.fMultiPays", "facturation.fApiSupport"] },
];

/** P82 — les onglets vivent dans l'URL : `?onglet=` (liste validante). */
const ONGLETS: string[] = ["profile", "security", "org", "data"];
const ONGLETS_DEFAUT = "profile";

/**
 * P84 — La politique de tiers du cabinet.
 *
 * Un cabinet qui applique la même règle à cinquante dossiers ne la règle pas
 * cinquante fois : il la règle ici. Les dossiers qui ont un réglage explicite
 * (P79) ne bougent pas ; les autres héritent. L'activation est refusée si un
 * dossier héritier porte déjà des pièces validées sans auxiliaire.
 */
function PolitiqueCabinetCard({ org }: { org: Organization }) {
  const db = useDB();
  const tr = texteur(db.preferences.langue);
  const dossiers = db.companies.filter((c) => c.organizationId === org.id);
  const heritiers = dossiers.filter((c) => typeof c.exigerTiersALaValidation !== "boolean");
  const surcharges = dossiers.length - heritiers.length;
  const actif = Boolean(org.exigerTiersALaValidation);
  return (
    <Card className="p-6">
      <SectionHeading
        title={tr("parametres.politiqueTitre")}
        subtitle={tr("parametres.politiqueSousTitre")}
        action={<Badge tone={actif ? "emerald" : "slate"}>{actif ? tr("parametres.exigee") : tr("parametres.nonExigee")}</Badge>}
      />
      <label className="flex items-start gap-3 text-sm text-slate-700">
        <input
          type="checkbox"
          className="mt-0.5 h-4 w-4 rounded"
          checked={actif}
          onChange={(e) => {
            const r = setExigerTiersCabinet(org.id, e.target.checked);
            toast(r.ok ? (e.target.checked ? tr("parametres.politiqueExigeToast") : tr("parametres.politiqueLeveToast")) : r.error, undefined, r.ok ? "success" : "danger");
          }}
        />
        <span>
          <span className="font-semibold text-slate-800">{tr("parametres.politiqueCase")}</span>
          <span className="block text-xs text-slate-500">
            {heritiers.length} {tr("parametres.politiqueCompte")} {surcharges} {tr("parametres.politiqueRegle")}{" "}
            {tr("parametres.politiqueRefus")}
          </span>
        </span>
      </label>
    </Card>
  );
}

export function Settings() {
  const db = useDB();
  const { user } = useAuth();
  const langue = db.preferences.langue;
  const tr = texteur(langue);
  const [tab, choisirOnglet] = useOngletUrl(ONGLETS, ONGLETS_DEFAUT);
  // P12 — une réinitialisation ne se demande pas dans un `confirm()` natif, qui
  // ne dit ni ce qui est effacé ni ce qui est conservé.
  const [confirmReset, setConfirmReset] = useState(false);
  const [importOuvert, setImportOuvert] = useState(false);
  const [jsonImport, setJsonImport] = useState("");
  const [remplacementOccupe, setRemplacementOccupe] = useState(false);
  const verrouRemplacement = useRef(false);
  const org = db.organizations.find((o) => o.id === user?.organizationId);
  if (!user) return null;
  const autoriseRemplacement = () => {
    const current=getDB();
    const acteur=current.users.find(u=>u.id===user.id && u.id===current.session.userId && u.active);
    return !!acteur && hasPermission(acteur.role,"settings.manage") && !contientOriginauxSession();
  };
  const remplacer = async (mode:"import"|"reset") => {
    if (verrouRemplacement.current) return;
    if (contientOriginauxSession()) { toast(tr("parametres.originauxBloquants"), undefined, "danger"); return; }
    verrouRemplacement.current=true; setRemplacementOccupe(true);
    try {
      const ok=mode==="import" ? await importDBAvecVerrou(jsonImport,autoriseRemplacement) : await resetDBAvecVerrou(autoriseRemplacement);
      if (ok) {
        setImportOuvert(false); setJsonImport(""); setConfirmReset(false);
        toast(tr(mode==="import"?"parametres.importReussi":"parametres.donneesRestaurees"), undefined, "success");
      } else toast(tr(contientOriginauxSession()?"parametres.originauxBloquants":"parametres.remplacementRefuse"), undefined, "danger");
    } finally { verrouRemplacement.current=false; setRemplacementOccupe(false); }
  };
  return (
    <Page>
      <div className="mb-5">
        <h2 className="text-xl font-black tracking-tight text-slate-900">{tr("parametres.titre")}</h2>
        <p className="text-sm text-slate-500">{tr("parametres.sousTitre")}</p>
      </div>
      {/* LOT 5 — l'entreprise peut changer ses coordonnées de connexion elle-même */}
      <div className="mb-6">
        <Tabs
          active={tab}
          onChange={choisirOnglet}
          tabs={[
            { id: "profile", label: tr("parametres.ongletProfil") },
            { id: "security", label: tr("parametres.ongletSecurite"), icon: <KeyRound size={15} /> },
            { id: "org", label: tr("parametres.ongletOrganisation") },
            { id: "data", label: tr("parametres.ongletDonnees") },
          ]}
        />
      </div>
      {tab === "profile" && (
        <Card className="p-6">
          <SectionHeading title={tr("parametres.profilTitre")} />
          <div className="flex items-center gap-4">
            <Avatar name={`${user.firstName} ${user.lastName}`} color={user.avatarColor} size={64} />
            <div>
              <p className="text-lg font-bold text-slate-900">{user.firstName} {user.lastName}</p>
              <p className="text-sm text-slate-500">{user.email}</p>
              <Badge tone="indigo">{libelleRole(user.role, langue)}</Badge>
            </div>
          </div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <Info label={tr("parametres.typeCompte")} value={user.userType} />
            <Info label={tr("parametres.derniereConnexion")} value={formatDate(user.lastLoginAt)} />
            <Info label={tr("parametres.deuxFA")} value={user.twoFactorEnabled ? tr("parametres.activee") : tr("parametres.desactivee")} />
            <Info label={tr("parametres.statut")} value={user.active ? tr("parametres.actif") : tr("parametres.inactif")} />
          </div>
        </Card>
      )}
      {tab === "security" && user && <SecurityPanel userId={user.id} email={user.email} langue={db.preferences.langue} />}
      {tab === "org" && org && (
        <div className="space-y-6">
          {org.type === "cabinet" && <PolitiqueCabinetCard org={org} />}
          <Card className="p-6">
            <SectionHeading
              title={tr("parametres.ongletOrganisation")}
              subtitle={org.type === "cabinet" ? tr("parametres.cabinetComptable") : tr("parametres.plateforme")}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Info label={tr("parametres.nom")} value={org.name} />
              <Info label={tr("parametres.formeJuridique")} value={org.legalForm || "—"} />
              <Info label={tr("parametres.nif")} value={org.nif || "—"} />
              <Info label={tr("parametres.email")} value={org.email} />
              <Info label={tr("parametres.ville")} value={org.city || "—"} />
              <Info label={tr("parametres.pays")} value={org.country} />
              <Info label={tr("parametres.planActuel")} value={org.plan} />
              <Info label={tr("parametres.creeLe")} value={formatDate(org.createdAt)} />
            </div>
          </Card>
        </div>
      )}
      {tab === "data" && (
        <div className="space-y-6">
          <Card className="p-6">
            <SectionHeading title={tr("parametres.sauvegardeTitre")} subtitle={tr("parametres.sauvegardeSousTitre")} />
            <div className="grid gap-3 sm:grid-cols-3">
              <Button
                variant="outline"
                onClick={() => {
                  const blob = new Blob([exportDB()], { type: "application/json" });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = "fimaac-backup.json";
                  a.click();
                  URL.revokeObjectURL(url);
                }}
              >
                <Download size={15} /> {tr("parametres.exporter")}
              </Button>
              <Can permission="settings.manage"><Button variant="outline" onClick={() => setImportOuvert(true)} disabled={remplacementOccupe}><Upload size={15} /> {tr("parametres.importer")}</Button></Can>
              {/* M2 — la réinitialisation du dossier n'est pas offerte à tous les rôles */}
              <Can permission="settings.manage">
                <Button variant="danger" disabled={remplacementOccupe} onClick={() => setConfirmReset(true)}><RotateCcw size={15} /> {tr("parametres.reinitialiser")}</Button>
              </Can>
            </div>
          </Card>
          <Modal open={confirmReset} onClose={() => setConfirmReset(false)} title={tr("parametres.resetTitre")} size="sm">
            <p className="text-sm text-slate-600">
              {tr("parametres.resetTexte")} <strong>{tr("parametres.resetPerdu")}</strong>.
            </p>
            <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-700">{tr("parametres.resetAstuce")}</p>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setConfirmReset(false)}>{tr("parametres.annuler")}</Button>
              <Button
                variant="danger"
                disabled={remplacementOccupe}
                onClick={() => { void remplacer("reset"); }}
              >
                <RotateCcw size={15} /> {tr("parametres.effacerRestaurer")}
              </Button>
            </div>
          </Modal>
          <Modal open={importOuvert} onClose={() => { if (!remplacementOccupe) { setImportOuvert(false); setJsonImport(""); } }} title={tr("parametres.importTitre")} size="sm">
            <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{tr("parametres.importAvertissement")}</p>
            <label className="mt-3 block text-sm font-medium">{tr("parametres.importJson")}
              <textarea value={jsonImport} onChange={e => setJsonImport(e.target.value)} disabled={remplacementOccupe} rows={7} className="mt-1 block w-full rounded border p-2" />
            </label>
            <div className="mt-4 flex justify-end gap-2"><Button variant="outline" disabled={remplacementOccupe} onClick={() => { setImportOuvert(false); setJsonImport(""); }}>{tr("parametres.annuler")}</Button><Button variant="danger" disabled={remplacementOccupe || !jsonImport.trim()} onClick={() => { void remplacer("import"); }}>{tr("parametres.importConfirmer")}</Button></div>
          </Modal>
          <Card className="p-6">
            <div className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-700">
              <AlertTriangle size={14} className="mt-0.5 shrink-0" /> {tr("parametres.avertissement")}
            </div>
          </Card>
        </div>
      )}
    </Page>
  );
}

export function Billing() {
  const db = useDB();
  const { user } = useAuth();
  const langue = db.preferences.langue;
  const tr = texteur(langue);
  const org = db.organizations.find((o) => o.id === user?.organizationId);
  const sub = db.subscriptions.find((s) => s.organizationId === user?.organizationId);
  const invoices = db.invoices.filter((i) => i.organizationId === user?.organizationId);
  if (!org) return null;
  return (
    <Page>
      <div className="mb-5">
        <h2 className="text-xl font-black tracking-tight text-slate-900">{tr("facturation.titre")}</h2>
        <p className="text-sm text-slate-500">{org.name}</p>
      </div>
      <div className="mb-4 flex items-start gap-2 rounded-xl bg-sky-50 px-3 py-2 text-xs text-sky-700">
        <CreditCard size={14} className="mt-0.5 shrink-0" /> {tr("facturation.paiementEn")} <b>{tr("facturation.modeSimulation")}</b>{" "}
        {tr("facturation.bandeauReste")}
      </div>
      <Card className="mb-6 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm text-slate-500">{tr("facturation.abonnementActuel")}</p>
            <p className="text-2xl font-black capitalize text-slate-900">{sub?.plan || org.plan}</p>
            <p className="text-sm text-slate-500">
              {sub?.status === "trialing" ? tr("facturation.essai") : tr("parametres.actif")} · {sub?.seats} {tr("facturation.sieges")} ·{" "}
              {fcfa(sub?.monthlyAmount || 0)}{tr("facturation.parMois")}
            </p>
          </div>
          <Badge tone={sub?.status === "trialing" ? "violet" : "emerald"}><StatusBadge status={sub?.status || "active"} langue={langue} /></Badge>
        </div>
      </Card>
      <SectionHeading title={tr("facturation.plansDisponibles")} />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {PLANS.map((p) => (
          <Card key={p.id} hover className={`p-5 ${org.plan === p.id ? "ring-2 ring-indigo-500" : ""}`}>
            <p className="text-sm font-bold uppercase text-indigo-600">{tr(p.nom)}</p>
            <p className="mt-2 text-2xl font-black text-slate-900">
              {fcfa(p.price)}<span className="text-xs font-normal text-slate-500">{tr("facturation.parMois")}</span>
            </p>
            <ul className="mt-3 space-y-1.5">
              {p.features.map((f) => (
                <li key={f} className="flex items-center gap-1.5 text-xs text-slate-600"><Check size={13} className="text-emerald-700" /> {tr(f)}</li>
              ))}
            </ul>
            <Button
              className="mt-4 w-full"
              size="sm"
              variant={org.plan === p.id ? "outline" : "primary"}
              disabled={org.plan === p.id}
              onClick={() => changePlan(org.id, p.id)}
            >
              {org.plan === p.id ? tr("parametres.planActuel") : tr("facturation.choisir")}
            </Button>
          </Card>
        ))}
      </div>
      <Card className="p-5">
        <SectionHeading title={tr("facturation.factures")} />
        {invoices.length === 0 ? (
          <p className="text-sm text-slate-500">{tr("facturation.aucuneFacture")}</p>
        ) : (
          <div className="space-y-2">
            {invoices.map((inv) => (
              <div key={inv.id} className="flex items-center justify-between rounded-xl border border-slate-100 px-4 py-3">
                <div>
                  <p className="font-semibold text-slate-800">{inv.number}</p>
                  <p className="text-xs text-slate-500">{inv.plan} · {formatDate(inv.issuedAt)}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-bold tabular-nums text-slate-800">{fcfa(inv.amount)}</span>
                  {inv.status === "paid"
                    ? <Badge tone="emerald"><CheckCircle2 size={11} /> {tr("facturation.payee")}</Badge>
                    : <Button size="sm" onClick={() => payInvoice(inv.id)}>{tr("facturation.payerSim")}</Button>}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </Page>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-0.5 font-semibold capitalize text-slate-800">{value}</p>
    </div>
  );
}

/**
 * LOT 5 — L'entreprise change elle-même ses coordonnées de connexion
 * (mot de passe + e-mail). « Les coordonnées peuvent être changées par après. »
 */
function SecurityPanel({ userId, email, langue }: { userId: string; email: string; langue: Langue }) {
  const db = useDB();
  const tr = texteur(langue);
  const u = db.users.find((x) => x.id === userId);
  const [pwd, setPwd] = useState({ old: "", next: "", confirm: "" });
  const [mail, setMail] = useState({ next: "", password: "" });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const doPassword = () => {
    if (pwd.next !== pwd.confirm) {
      setMsg({ ok: false, text: tr("parametres.mdpDifferent") });
      return;
    }
    const r = changeOwnPassword(pwd.old, pwd.next);
    setMsg({ ok: r.ok, text: r.ok ? tr("parametres.mdpModifie") : r.error || tr("parametres.erreur") });
    if (r.ok) setPwd({ old: "", next: "", confirm: "" });
  };
  const doEmail = () => {
    const r = changeOwnEmail(mail.next, mail.password);
    setMsg({ ok: r.ok, text: r.ok ? `${tr("parametres.emailMisAJour")} ${mail.next}` : r.error || tr("parametres.erreur") });
    if (r.ok) setMail({ next: "", password: "" });
  };

  return (
    <div className="space-y-6">
      {msg && <div className={`rounded-xl px-4 py-3 text-sm font-medium ${msg.ok ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>{msg.text}</div>}
      {u?.mustChangePassword && (
        <div className="flex items-start gap-2 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-700">
          <AlertTriangle size={15} className="mt-0.5 shrink-0" />
          <span>{tr("parametres.identifiantsGeneres")} <b>{tr("parametres.changezMdp")}</b> {tr("parametres.ciDessous")}</span>
        </div>
      )}
      <Card className="p-6">
        <SectionHeading title={tr("parametres.changerMdp")} subtitle={tr("parametres.changerMdpSous")} />
        <div className="grid max-w-md gap-4">
          <Field label={tr("parametres.ancienMdp")} required><Input type="password" value={pwd.old} onChange={(e) => setPwd({ ...pwd, old: e.target.value })} /></Field>
          <Field label={tr("parametres.nouveauMdp")} required><Input type="password" value={pwd.next} onChange={(e) => setPwd({ ...pwd, next: e.target.value })} /></Field>
          <Field label={tr("parametres.confirmerMdp")} required><Input type="password" value={pwd.confirm} onChange={(e) => setPwd({ ...pwd, confirm: e.target.value })} /></Field>
          <Button onClick={doPassword} disabled={!pwd.old || !pwd.next || !pwd.confirm}><KeyRound size={15} /> {tr("parametres.modifierMdp")}</Button>
        </div>
      </Card>
      <Card className="p-6">
        <SectionHeading title={tr("parametres.changerEmail")} subtitle={tr("parametres.changerEmailSous")} />
        <div className="grid max-w-md gap-4">
          <Field label={tr("parametres.emailActuel")}><Input value={email} disabled /></Field>
          <Field label={tr("parametres.nouvelEmail")} required><Input type="email" value={mail.next} onChange={(e) => setMail({ ...mail, next: e.target.value })} /></Field>
          <Field label={tr("parametres.mdpActuel")} required hint={tr("parametres.mdpActuelHint")}><Input type="password" value={mail.password} onChange={(e) => setMail({ ...mail, password: e.target.value })} /></Field>
          <Button onClick={doEmail} disabled={!mail.next || !mail.password}><Mail size={15} /> {tr("parametres.modifierEmail")}</Button>
        </div>
      </Card>
    </div>
  );
}
