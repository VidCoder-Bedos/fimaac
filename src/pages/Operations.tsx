import { useState } from "react";
import { useIntention } from "../lib/useOngletUrl";
import { Landmark, Boxes, Users, Plus, Check, AlertTriangle, Calculator, X, Wand2, FileText, Trash2 } from "lucide-react";
import { useDB } from "../lib/store";
import { useCompanyScope, Page } from "../components/Layout";
import { Card, Button, Badge, EmptyState, SectionHeading, Modal, Field, Input, Select, StatCard } from "../components/ui";
import { missingFor } from "../lib/emptyStates";
import {
  addBankTransaction, toggleReconcile, addFixedAsset, depreciationSchedule, generateDepreciationEntry,
  autoReconcile, addReconRule, deleteReconRule, addStockItem, adjustStock, deleteStockItem,
  runPayroll, updatePayrollConfig, pointAll,
} from "../lib/actions";
import { accountSituation } from "../lib/accounting";
import { fcfa, formatDate } from "../lib/format";
import { toast } from "../lib/toast";
import { texteur } from "../lib/i18n";

/* ============ BANQUE (rapprochement pro) ============ */
export function Bank() {
  const db = useDB();
  const tr = texteur(db.preferences.langue);
  const { id: companyId } = useCompanyScope();
  const company = db.companies.find((c) => c.id === companyId);
  const accounts = db.bankAccounts.filter((a) => a.companyId === companyId);
  const txs = db.bankTransactions.filter((t) => t.companyId === companyId).sort((a, b) => +new Date(b.date) - +new Date(a.date));
  const rules = db.reconRules.filter((r) => r.organizationId === company?.organizationId);
  const [open, setOpen] = useState(false);
  const [ruleOpen, setRuleOpen] = useState(false);
  const [form, setForm] = useState({ date: new Date().toISOString().slice(0, 10), label: "", amount: "" });
  const [rule, setRule] = useState({ label: "", pattern: "", accountId: "62" });
  // P102 — intentions de la palette : saisir une transaction, régler les règles.
  useIntention("saisir", () => setOpen(true));
  useIntention("regles", () => setRuleOpen(true));
  const expenseAccounts = db.accounts.filter((a) => a.postable && a.classNumber === 6).slice(0, 12);
  if (!company) return <Page><EmptyState icon={<Landmark />} title={tr("operations.selectionnerEntreprise")} /></Page>;
  const unreconciled = txs.filter((t) => !t.reconciled).length;
  const balance = accounts.reduce((s, a) => s + a.openingBalance, 0) + txs.reduce((s, t) => s + t.amount, 0);
  const doAuto = () => { const r = autoReconcile(company.id); if (r.matched) toast(tr("operations.toast.rapprochees", { n: r.matched })); else toast(tr("operations.toast.aucuneCorrespondance")); };
  const c521 = accountSituation(db.entries.filter((e) => e.companyId === company.id), "5211", db.journals);
  const soldeCompta = c521.solde;
  const opening = accounts.reduce((s, a) => s + a.openingBalance, 0);
  const soldeReleve = opening + txs.reduce((s, t) => s + t.amount, 0);
  const np = txs.filter((t) => !t.reconciled);
  const encNP = np.filter((t) => t.amount > 0).reduce((s, t) => s + t.amount, 0);
  const decNP = np.filter((t) => t.amount < 0).reduce((s, t) => s + t.amount, 0);
  const soldeRapproche = soldeCompta + encNP + decNP;
  const ecart = soldeRapproche - soldeReleve;
  return (
    <Page>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-black tracking-tight text-slate-900">{tr("operations.banque.titre")}</h2><p className="text-sm text-slate-500">{company.tradeName || company.name}</p></div><div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => setRuleOpen(true)}><Wand2 size={15} /> {tr("operations.banque.regles")}</Button><Button size="sm" variant="outline" onClick={() => { const n = pointAll(company.id); toast(n ? tr("operations.toast.pointees", { n }) : tr("operations.toast.rienAPointer")); }}>{tr("operations.banque.pointerParLot")}</Button><Button size="sm" variant="outline" onClick={doAuto}>{tr("operations.banque.rapprochementAuto")}</Button><Button size="sm" onClick={() => setOpen(true)}><Plus size={15} /> {tr("operations.banque.transaction")}</Button></div></div>
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-3">
        <StatCard title={tr("operations.banque.soldeCalcule")} value={fcfa(balance)} icon={<Landmark size={18} />} tone="indigo" />
        <StatCard title={tr("operations.banque.transactions")} value={String(txs.length)} icon={<Calculator size={18} />} tone="sky" />
        <StatCard title={tr("operations.banque.nonRapprochees")} value={String(unreconciled)} icon={<AlertTriangle size={18} />} tone="amber" />
      </div>
      <Card className="p-5">
        <SectionHeading title={tr("operations.banque.relevePointage")} subtitle={tr("operations.banque.relevePointageDetail")} />
        {txs.length === 0 ? <EmptyState icon={<Landmark />} title={tr("operations.banque.aucuneTransaction")} description={tr("operations.banque.aucuneTransactionDetail")} next={missingFor("banque", db, companyId) ?? undefined} /> : (
          <div className="overflow-x-auto"><table className="w-full text-sm" aria-label={tr("operations.banque.tableTransactions")}>
            <thead><tr className="border-b border-slate-100 text-left text-xs font-semibold uppercase text-slate-500"><th scope="col" className="px-3 py-2">{tr("operations.date")}</th><th scope="col" className="px-3 py-2">{tr("operations.libelle")}</th><th scope="col" className="px-3 py-2 text-right">{tr("operations.montant")}</th><th scope="col" className="px-3 py-2">{tr("operations.lettre")}</th><th scope="col" className="px-3 py-2 text-right">{tr("operations.pointage")}</th></tr></thead>
            <tbody>{txs.map((t) => (
              <tr key={t.id} className="border-b border-slate-50"><td className="px-3 py-2.5 text-slate-500">{formatDate(t.date)}</td><td className="px-3 py-2.5 text-slate-700">{t.label}</td><td className={`px-3 py-2.5 text-right font-semibold tabular-nums ${t.amount >= 0 ? "text-emerald-700" : "text-rose-700"}`}>{t.amount >= 0 ? "+" : ""}{fcfa(t.amount)}</td><td className="px-3 py-2.5">{t.reconciled ? <Badge tone="emerald"><Check size={11} /> {tr("operations.lettre")}</Badge> : <Badge tone="amber">{tr("operations.aPointer")}</Badge>}</td><td className="px-3 py-2.5 text-right"><Button size="sm" variant={t.reconciled ? "outline" : "primary"} onClick={() => toggleReconcile(t.id)}>{t.reconciled ? tr("operations.depointer") : tr("operations.pointer")}</Button></td></tr>
            ))}</tbody>
          </table></div>
        )}
      </Card>
      <Card className="mt-6 p-5">
        <SectionHeading title={tr("operations.etatRapprochement")} subtitle={tr("operations.etatRapprochementDetail")} />
        <div className="grid gap-6 lg:grid-cols-2">
          <div>
            <p className="mb-2 text-xs font-bold uppercase text-slate-500">{tr("operations.selonComptabilite")}</p>
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between rounded-lg bg-slate-50 px-3 py-1.5"><span className="text-slate-500">{tr("operations.solde521")}</span><span className="font-semibold tabular-nums text-slate-800">{fcfa(soldeCompta)}</span></div>
              <div className="flex justify-between rounded-lg bg-slate-50 px-3 py-1.5"><span className="text-slate-500">{tr("operations.encaissementsNonPointes")}</span><span className="font-semibold tabular-nums text-emerald-700">{fcfa(encNP)}</span></div>
              <div className="flex justify-between rounded-lg bg-slate-50 px-3 py-1.5"><span className="text-slate-500">{tr("operations.decaissementsNonPointes")}</span><span className="font-semibold tabular-nums text-rose-700">{fcfa(-decNP)}</span></div>
              <div className="flex justify-between rounded-lg bg-indigo-50 px-3 py-2"><span className="font-bold text-slate-700">{tr("operations.soldeRapproche")}</span><span className="font-bold tabular-nums text-indigo-700">{fcfa(soldeRapproche)}</span></div>
            </div>
          </div>
          <div>
            <p className="mb-2 text-xs font-bold uppercase text-slate-500">{tr("operations.selonReleve")}</p>
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between rounded-lg bg-slate-50 px-3 py-1.5"><span className="text-slate-500">{tr("operations.soldeDepart")}</span><span className="font-semibold tabular-nums text-slate-800">{fcfa(opening)}</span></div>
              <div className="flex justify-between rounded-lg bg-slate-50 px-3 py-1.5"><span className="text-slate-500">{tr("operations.mouvementsReleve")}</span><span className="font-semibold tabular-nums text-slate-800">{fcfa(txs.reduce((s, t) => s + t.amount, 0))}</span></div>
              <div className="flex justify-between rounded-lg bg-slate-50 px-3 py-2"><span className="font-bold text-slate-700">{tr("operations.soldeFinalReleve")}</span><span className="font-bold tabular-nums text-slate-800">{fcfa(soldeReleve)}</span></div>
              <div className={`flex justify-between rounded-lg px-3 py-2 ${Math.abs(ecart) < 1 ? "bg-emerald-50" : "bg-amber-50"}`}><span className="font-bold text-slate-700">{tr("operations.ecartRapprochement")}</span><span className={`font-bold tabular-nums ${Math.abs(ecart) < 1 ? "text-emerald-700" : "text-amber-700"}`}>{fcfa(ecart)}</span></div>
            </div>
          </div>
        </div>
        <div className="mt-5 grid gap-6 lg:grid-cols-2">
          <div>
            <p className="mb-2 text-xs font-bold uppercase text-slate-500">{tr("operations.releve", { n: txs.length })}</p>
            <div className="max-h-52 overflow-auto rounded-xl border border-slate-100"><table className="w-full text-xs" aria-label={tr("operations.tableReleve")}><thead><tr><th scope="col" className="sr-only">{tr("operations.date")}</th><th scope="col" className="sr-only">{tr("operations.libelle")}</th><th scope="col" className="sr-only">{tr("operations.montant")}</th><th scope="col" className="sr-only">{tr("operations.pointe")}</th></tr></thead><tbody>{txs.map((t) => <tr key={t.id} className="border-b border-slate-50"><td className="px-3 py-1.5 text-slate-500">{formatDate(t.date)}</td><td className="px-3 py-1.5 text-slate-700">{t.label}</td><td className={`px-3 py-1.5 text-right tabular-nums ${t.amount >= 0 ? "text-emerald-700" : "text-rose-700"}`}>{fcfa(t.amount)}</td><td className="px-2 py-1.5">{t.reconciled ? <Badge tone="emerald">✓</Badge> : <span className="text-slate-500">•</span>}</td></tr>)}</tbody></table></div>
          </div>
          <div>
            <p className="mb-2 text-xs font-bold uppercase text-slate-500">{tr("operations.compta521", { n: c521.lines.length })}</p>
            <div className="max-h-52 overflow-auto rounded-xl border border-slate-100"><table className="w-full text-xs" aria-label={tr("operations.tableCompta521")}><thead><tr><th scope="col" className="sr-only">{tr("operations.date")}</th><th scope="col" className="sr-only">{tr("operations.libelle")}</th><th scope="col" className="sr-only">{tr("operations.montant")}</th></tr></thead><tbody>{c521.lines.map((l, i) => <tr key={i} className="border-b border-slate-50"><td className="px-3 py-1.5 text-slate-500">{formatDate(l.date)}</td><td className="px-3 py-1.5 text-slate-700">{l.label}</td><td className="px-3 py-1.5 text-right tabular-nums text-slate-800">{fcfa(l.debit - l.credit)}</td></tr>)}</tbody></table></div>
          </div>
        </div>
      </Card>
      <Modal open={open} onClose={() => setOpen(false)} title={tr("operations.nouvelleTransaction")}>
        <div className="space-y-4">
          <Field label="Date"><Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
          <Field label={tr("operations.libelle")}><Input value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} /></Field>
          <Field label={tr("operations.montantFcfa")} hint={tr("operations.montantHint")}><Input value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} inputMode="numeric" /></Field>
          <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setOpen(false)}>{tr("operations.annuler")}</Button><Button onClick={() => { if (accounts[0] && form.label) { addBankTransaction(accounts[0].id, company.id, form.date, form.label, parseInt(form.amount || "0", 10)); setOpen(false); } }}>{tr("operations.ajouter")}</Button></div>
        </div>
      </Modal>
      <Modal open={ruleOpen} onClose={() => setRuleOpen(false)} title={tr("operations.reglesAuto")}>
        <div className="space-y-3">
          {rules.length > 0 && <div className="space-y-1">{rules.map((r) => <div key={r.id} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm"><span>{r.label} <span className="text-xs text-slate-500">« {r.pattern} » → {r.accountId}</span></span><button onClick={() => deleteReconRule(r.id)} aria-label={tr("operations.supprimerRegle", { nom: r.label })} className="text-slate-500 hover:text-rose-700"><Trash2 size={14} /></button></div>)}</div>}
          <Field label={tr("operations.libelle")}><Input value={rule.label} onChange={(e) => setRule({ ...rule, label: e.target.value })} placeholder={tr("operations.placeholderPrelevement")} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={tr("operations.motCle")}><Input value={rule.pattern} onChange={(e) => setRule({ ...rule, pattern: e.target.value })} placeholder="SDE" /></Field>
            <Field label={tr("operations.compte")}><Select value={rule.accountId} onChange={(e) => setRule({ ...rule, accountId: e.target.value })}>{expenseAccounts.map((a) => <option key={a.code} value={a.code}>{a.code} · {a.label}</option>)}</Select></Field>
          </div>
          <Button onClick={() => { if (rule.label && rule.pattern) { addReconRule(rule); setRule({ label: "", pattern: "", accountId: "62" }); } }}>{tr("operations.ajouterRegle")}</Button>
        </div>
      </Modal>
    </Page>
  );
}
/* ============ IMMOBILISATIONS ============ */
export function FixedAssets() {
  const db = useDB();
  const tr = texteur(db.preferences.langue);
  const { id: companyId } = useCompanyScope();
  const company = db.companies.find((c) => c.id === companyId);
  const assets = db.fixedAssets.filter((a) => a.companyId === companyId);
  const accounts = db.accounts.filter((a) => a.postable && a.classNumber === 2).slice(0, 10);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", accountCode: "218", cost: "", usefulLifeYears: "5", residualValue: "0", acquisitionDate: new Date().toISOString().slice(0, 10) });
  // P102 — « Nouvelle immobilisation » depuis la palette.
  useIntention("nouvelle", () => setOpen(true));
  if (!company) return <Page><EmptyState icon={<Boxes />} title={tr("operations.selectionnerEntreprise")} /></Page>;
  const total = assets.reduce((s, a) => s + a.cost, 0);
  return (
    <Page>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-black tracking-tight text-slate-900">{tr("operations.immo.titre")}</h2><p className="text-sm text-slate-500">{tr("operations.immo.sousTitre")}</p></div><Button size="sm" onClick={() => setOpen(true)}><Plus size={15} /> {tr("operations.immo.immobilisation")}</Button></div>
      <div className="mb-6 grid grid-cols-2 gap-4"><StatCard title={tr("operations.immo.valeurBrute")} value={fcfa(total)} icon={<Boxes size={18} />} tone="indigo" /><StatCard title={tr("operations.immo.actifs")} value={String(assets.length)} icon={<Calculator size={18} />} tone="sky" /></div>
      {assets.length === 0 ? <EmptyState icon={<Boxes />} title={tr("operations.immo.aucune")} /> : (
        <div className="grid gap-4 lg:grid-cols-2">{assets.map((a) => {
          const sched = depreciationSchedule(a.cost, a.residualValue, a.usefulLifeYears);
          const cumul = sched[0]?.cumulative || 0;
          return (
            <Card key={a.id} className="p-5">
              <div className="flex items-center justify-between"><div><p className="font-bold text-slate-800">{a.name}</p><p className="text-xs text-slate-500">{tr("operations.immo.acquisLe", { compte: a.accountCode, date: formatDate(a.acquisitionDate) })}</p></div><Badge tone="indigo">{a.method}</Badge></div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center"><div><p className="text-xs text-slate-500">{tr("operations.cout")}</p><p className="font-bold text-slate-800">{fcfa(a.cost)}</p></div><div><p className="text-xs text-slate-500">{tr("operations.immo.duree")}</p><p className="font-bold text-slate-800">{tr("operations.immo.annees", { n: a.usefulLifeYears })}</p></div><div><p className="text-xs text-slate-500">{tr("operations.immo.cumul")}</p><p className="font-bold text-slate-800">{fcfa(cumul)}</p></div></div>
              <div className="mt-3 max-h-32 overflow-y-auto rounded-lg border border-slate-100"><table className="w-full text-xs" aria-label={tr("operations.immo.table")}><thead><tr className="bg-slate-50 text-slate-500 sticky top-0"><th scope="col" className="px-2 py-1.5 text-left">{tr("operations.annee")}</th><th scope="col" className="px-2 py-1.5 text-right">{tr("operations.immo.annuite")}</th><th scope="col" className="px-2 py-1.5 text-right">{tr("operations.immo.vnc")}</th></tr></thead><tbody>{sched.map((s) => <tr key={s.year} className="border-t border-slate-50"><td className="px-2 py-1.5">{s.year}</td><td className="px-2 py-1.5 text-right tabular-nums">{fcfa(s.annuity)}</td><td className="px-2 py-1.5 text-right tabular-nums">{fcfa(s.netBookValue)}</td></tr>)}</tbody></table></div>
              <Button className="mt-3 w-full" size="sm" variant="outline" onClick={() => generateDepreciationEntry(company.id, a.id)}><FileText size={14} /> {tr("operations.immo.genererEcriture")}</Button>
            </Card>
          );
        })}</div>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title={tr("operations.immo.nouvelle")}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={tr("operations.designation")} required><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label={tr("operations.compte")}><Select value={form.accountCode} onChange={(e) => setForm({ ...form, accountCode: e.target.value })}>{accounts.map((a) => <option key={a.code} value={a.code}>{a.code} · {a.label}</option>)}</Select></Field>
          <Field label={tr("operations.coutFcfa")} required><Input value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} inputMode="numeric" /></Field>
          <Field label={tr("operations.dureeAns")}><Input value={form.usefulLifeYears} onChange={(e) => setForm({ ...form, usefulLifeYears: e.target.value })} inputMode="numeric" /></Field>
          <Field label={tr("operations.valeurResiduelle")}><Input value={form.residualValue} onChange={(e) => setForm({ ...form, residualValue: e.target.value })} inputMode="numeric" /></Field>
          <Field label={tr("operations.dateAcquisition")}><Input type="date" value={form.acquisitionDate} onChange={(e) => setForm({ ...form, acquisitionDate: e.target.value })} /></Field>
        </div>
        <div className="mt-5 flex justify-end gap-2"><Button variant="outline" onClick={() => setOpen(false)}>{tr("operations.annuler")}</Button><Button onClick={() => { if (form.name && form.cost) { addFixedAsset(company.id, { name: form.name, accountCode: form.accountCode, cost: parseInt(form.cost, 10), usefulLifeYears: parseInt(form.usefulLifeYears, 10), residualValue: parseInt(form.residualValue, 10), acquisitionDate: form.acquisitionDate }); setOpen(false); } }}>{tr("operations.creer")}</Button></div>
      </Modal>
    </Page>
  );
}
/* ============ STOCKS (persistés) ============ */
export function Inventory() {
  const db = useDB();
  const tr = texteur(db.preferences.langue);
  const { id: companyId } = useCompanyScope();
  const company = db.companies.find((c) => c.id === companyId);
  const items = db.stockItems.filter((i) => i.companyId === companyId);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", category: "Fournitures", qty: "", unitPrice: "", warehouse: "Lomé" });
  // P102 — « Nouvel article » depuis la palette.
  useIntention("nouveau", () => setOpen(true));
  if (!company) return <Page><EmptyState icon={<Boxes />} title={tr("operations.selectionnerEntreprise")} /></Page>;
  const total = items.reduce((s, i) => s + i.qty * i.unitPrice, 0);
  return (
    <Page>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-black tracking-tight text-slate-900">{tr("operations.stocks.titre")}</h2><p className="text-sm text-slate-500">{tr("operations.stocks.sousTitre")}</p></div><Button size="sm" onClick={() => setOpen(true)}><Plus size={15} /> {tr("operations.stocks.article")}</Button></div>
      <div className="mb-6 grid grid-cols-2 gap-4"><StatCard title={tr("operations.stocks.articles")} value={String(items.length)} icon={<Boxes size={18} />} tone="indigo" /><StatCard title={tr("operations.stocks.valeurStock")} value={fcfa(total)} icon={<Calculator size={18} />} tone="emerald" /></div>
      {items.length === 0 ? <EmptyState icon={<Boxes />} title={tr("operations.stocks.aucunArticle")} /> : (
        <Card className="overflow-x-auto p-5"><table className="w-full text-sm" aria-label={tr("operations.stocks.table")}>
          <thead><tr className="border-b border-slate-100 text-left text-xs font-semibold uppercase text-slate-500"><th scope="col" className="px-3 py-2">{tr("operations.designation")}</th><th scope="col" className="px-3 py-2">{tr("operations.categorie")}</th><th scope="col" className="px-3 py-2 text-right">{tr("operations.stocks.qte")}</th><th scope="col" className="px-3 py-2 text-right">{tr("operations.stocks.pu")}</th><th scope="col" className="px-3 py-2 text-right">{tr("operations.stocks.valeur")}</th><th scope="col" className="px-3 py-2 text-right">{tr("operations.stocks.mouvements")}</th><th scope="col" className="px-3 py-2"></th></tr></thead>
          <tbody>{items.map((i) => (
            <tr key={i.id} className="border-b border-slate-50"><td className="px-3 py-2.5 font-medium text-slate-800">{i.name}</td><td className="px-3 py-2.5 text-slate-500">{i.category}</td><td className="px-3 py-2.5 text-right tabular-nums">{i.qty}</td><td className="px-3 py-2.5 text-right tabular-nums">{fcfa(i.unitPrice)}</td><td className="px-3 py-2.5 text-right font-semibold tabular-nums text-slate-800">{fcfa(i.qty * i.unitPrice)}</td>
              <td className="px-3 py-2.5 text-right"><div className="flex justify-end gap-1"><button onClick={() => adjustStock(i.id, 1)} aria-label={tr("operations.stocks.augmenter", { nom: i.name })} className="rounded bg-emerald-50 px-1.5 text-emerald-700 hover:bg-emerald-100">+</button><button onClick={() => adjustStock(i.id, -1)} aria-label={tr("operations.stocks.diminuer", { nom: i.name })} className="rounded bg-rose-50 px-1.5 text-rose-700 hover:bg-rose-100">−</button></div></td>
              <td className="px-3 py-2.5 text-right"><button onClick={() => deleteStockItem(i.id)} aria-label={tr("operations.stocks.supprimer", { nom: i.name })} className="text-slate-500 hover:text-rose-700"><X size={15} /></button></td></tr>
          ))}</tbody>
        </table></Card>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title={tr("operations.stocks.nouvelArticle")}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={tr("operations.designation")} required><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label={tr("operations.categorie")}><Input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /></Field>
          <Field label={tr("operations.quantite")}><Input value={form.qty} onChange={(e) => setForm({ ...form, qty: e.target.value })} inputMode="numeric" /></Field>
          <Field label={tr("operations.prixUnitaire")}><Input value={form.unitPrice} onChange={(e) => setForm({ ...form, unitPrice: e.target.value })} inputMode="numeric" /></Field>
        </div>
        <div className="mt-5 flex justify-end gap-2"><Button variant="outline" onClick={() => setOpen(false)}>{tr("operations.annuler")}</Button><Button onClick={() => { if (form.name) { addStockItem(company.id, { name: form.name, category: form.category, qty: parseInt(form.qty || "0", 10), unitPrice: parseInt(form.unitPrice || "0", 10), warehouse: form.warehouse }); setOpen(false); } }}>{tr("operations.creer")}</Button></div>
      </Modal>
    </Page>
  );
}
/* ============ PAIE (complète) ============ */
export function Payroll() {
  const db = useDB();
  const tr = texteur(db.preferences.langue);
  const { id: companyId } = useCompanyScope();
  const company = db.companies.find((c) => c.id === companyId);
  const employees = db.employees.filter((e) => e.companyId === companyId);
  const payslips = db.payslips.filter((p) => p.companyId === companyId).sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
  const cfg = db.payrollConfig;
  const [period, setPeriod] = useState(new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" }).format(new Date()));
  const [edit, setEdit] = useState(false);
  const [rates, setRates] = useState({
    cnssEmployeeRate: String(cfg.cnssEmployeeRate), cnssEmployerRate: String(cfg.cnssEmployerRate),
    cnssPlafond: String(cfg.cnssPlafond), withholdingRate: String(cfg.withholdingRate),
    amuEmployeeRate: String(cfg.amuEmployeeRate), amuEmployerRate: String(cfg.amuEmployerRate),
    amuPlafond: String(cfg.amuPlafond),
  });
  const irppTranches = db.taxBrackets.filter((b) => b.taxCode === "IRPP").length;
  // P102 — « Paramétrer les taux » depuis la palette.
  useIntention("taux", () => setEdit(true));
  if (!company) return <Page><EmptyState icon={<Users />} title={tr("operations.selectionnerEntreprise")} /></Page>;
  const totalGross = employees.reduce((s, e) => s + e.grossSalary, 0);
  const totalNet = payslips.filter((p) => p.periodLabel === period).reduce((s, p) => s + p.net, 0);
  return (
    <Page>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-black tracking-tight text-slate-900">{tr("operations.paie.titre")}</h2><p className="text-sm text-slate-500">{company.tradeName || company.name}</p></div><Button size="sm" variant="outline" onClick={() => setEdit(true)}><Calculator size={15} /> {tr("operations.paie.taux")}</Button></div>
      <div className="mb-4 flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-700"><AlertTriangle size={14} className="mt-0.5 shrink-0" /> {tr("operations.paie.avertissement", {
            statut: tr(cfg.verified ? "operations.paie.verifie" : "operations.paie.nonVerifie"),
            calcul: irppTranches > 0 ? tr("operations.paie.calculIrpp", { n: irppTranches }) : tr("operations.paie.calculForfait"),
          })}</div>
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard title={tr("operations.paie.employes")} value={String(employees.length)} icon={<Users size={18} />} tone="indigo" />
        <StatCard title={tr("operations.paie.masseBrute")} value={fcfa(totalGross)} icon={<Calculator size={18} />} tone="amber" />
        <StatCard title={tr("operations.paie.bulletins")} value={String(payslips.length)} icon={<FileText size={18} />} tone="sky" />
        <StatCard title={tr("operations.paie.net", { periode: period })} value={fcfa(totalNet)} icon={<Check size={18} />} tone="emerald" />
      </div>
      <Card className="mb-6 p-5"><SectionHeading title={tr("operations.paie.lancer")} subtitle={tr("operations.paie.lancerDetail")} />
        <div className="flex flex-wrap items-end gap-3">
          <Field label={tr("operations.periode")}><Input value={period} onChange={(e) => setPeriod(e.target.value)} className="w-56" /></Field>
          <Button onClick={() => {
            const r = runPayroll(company.id, period);
            const base = r.entryCreated
              ? tr("operations.paie.toastOk", { periode: period, n: r.slips })
              : tr("operations.paie.toastSansJournal", { periode: period, n: r.slips });
            toast(r.alertes?.length ? `${base}\n\nAttention : ${r.alertes.join("\nAttention : ")}` : base);
          }}><Calculator size={15} /> {tr("operations.paie.calculer")}</Button>
        </div>
      </Card>
      {payslips.length > 0 && (
        <Card className="mb-6 p-5"><SectionHeading title={tr("operations.paie.derniersBulletins")} />
          <div className="overflow-x-auto"><table className="w-full text-sm" aria-label={tr("operations.paie.tableBulletins")}><thead><tr className="border-b border-slate-100 text-left text-xs font-semibold uppercase text-slate-500"><th scope="col" className="px-3 py-2">{tr("operations.paie.employe")}</th><th scope="col" className="px-3 py-2">{tr("operations.periode")}</th><th scope="col" className="px-3 py-2 text-right">{tr("operations.paie.brut")}</th><th scope="col" className="px-3 py-2 text-right">{tr("operations.paie.cnssSal")}</th><th scope="col" className="px-3 py-2 text-right">{tr("operations.paie.amuSal")}</th><th scope="col" className="px-3 py-2 text-right">IRPP</th><th scope="col" className="px-3 py-2 text-right">Net</th></tr></thead>
            <tbody>{payslips.slice(0, 12).map((p) => { const emp = employees.find((e) => e.id === p.employeeId); return (
              <tr key={p.id} className="border-b border-slate-50"><td className="px-3 py-2.5 font-medium text-slate-800">{emp ? `${emp.firstName} ${emp.lastName}` : "—"}</td><td className="px-3 py-2.5 text-slate-500">{p.periodLabel}</td><td className="px-3 py-2.5 text-right tabular-nums">{fcfa(p.gross)}</td><td className="px-3 py-2.5 text-right tabular-nums text-rose-700">{fcfa(p.cnssEmployee)}</td><td className="px-3 py-2.5 text-right tabular-nums text-rose-700">{fcfa(p.amuEmployee ?? 0)}</td><td className="px-3 py-2.5 text-right tabular-nums text-rose-700">{fcfa(p.irpp ?? p.withholding)}</td><td className="px-3 py-2.5 text-right font-bold tabular-nums text-emerald-700">{fcfa(p.net)}</td></tr>
            ); })}</tbody>
          </table></div>
        </Card>
      )}
      <Card className="p-5"><SectionHeading title={tr("operations.paie.effectifs")} />
        {employees.length === 0 ? <EmptyState icon={<Users />} title={tr("operations.paie.aucunEmploye")} description={tr("operations.paie.aucunEmployeDetail")} next={missingFor("paie", db, companyId) ?? undefined} /> : (
          <div className="overflow-x-auto"><table className="w-full text-sm" aria-label={tr("operations.paie.employes")}><thead><tr className="border-b border-slate-100 text-left text-xs font-semibold uppercase text-slate-500"><th scope="col" className="px-3 py-2">{tr("operations.paie.employe")}</th><th scope="col" className="px-3 py-2">{tr("operations.paie.poste")}</th><th scope="col" className="px-3 py-2">{tr("operations.paie.contrat")}</th><th scope="col" className="px-3 py-2 text-right">{tr("operations.paie.salaireBrut")}</th></tr></thead>
            <tbody>{employees.map((e) => <tr key={e.id} className="border-b border-slate-50"><td className="px-3 py-2.5 font-medium text-slate-800">{e.firstName} {e.lastName}</td><td className="px-3 py-2.5 text-slate-600">{e.position}</td><td className="px-3 py-2.5"><Badge tone="sky">{e.contractType.toUpperCase()}</Badge></td><td className="px-3 py-2.5 text-right font-semibold tabular-nums text-slate-800">{fcfa(e.grossSalary)}</td></tr>)}</tbody>
          </table></div>
        )}
      </Card>
      <Modal open={edit} onClose={() => setEdit(false)} title={tr("operations.paie.tauxTitre")}>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label={tr("operations.paie.cnssSalarie")}><Input value={rates.cnssEmployeeRate} onChange={(e) => setRates({ ...rates, cnssEmployeeRate: e.target.value })} inputMode="numeric" /></Field>
            <Field label={tr("operations.paie.cnssEmployeur")}><Input value={rates.cnssEmployerRate} onChange={(e) => setRates({ ...rates, cnssEmployerRate: e.target.value })} inputMode="numeric" /></Field>
            <Field label={tr("operations.paie.plafondCnss")}><Input value={rates.cnssPlafond} onChange={(e) => setRates({ ...rates, cnssPlafond: e.target.value })} inputMode="numeric" /></Field>
            <Field label={tr("operations.paie.amuSalarie")}><Input value={rates.amuEmployeeRate} onChange={(e) => setRates({ ...rates, amuEmployeeRate: e.target.value })} inputMode="numeric" /></Field>
            <Field label={tr("operations.paie.amuEmployeur")}><Input value={rates.amuEmployerRate} onChange={(e) => setRates({ ...rates, amuEmployerRate: e.target.value })} inputMode="numeric" /></Field>
            <Field label={tr("operations.paie.plafondAmu")}><Input value={rates.amuPlafond} onChange={(e) => setRates({ ...rates, amuPlafond: e.target.value })} inputMode="numeric" /></Field>
            <Field label={tr("operations.paie.forfaitRepli")}><Input value={rates.withholdingRate} onChange={(e) => setRates({ ...rates, withholdingRate: e.target.value })} inputMode="numeric" /></Field>
          </div>
          <p className="rounded-xl bg-sky-50 px-3 py-2 text-xs text-sky-700">{irppTranches > 0 ? tr("operations.paie.noteIrpp", { n: irppTranches }) : tr("operations.paie.noteForfait")}</p>
          <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setEdit(false)}>{tr("operations.annuler")}</Button><Button onClick={() => { updatePayrollConfig({ cnssEmployeeRate: parseFloat(rates.cnssEmployeeRate) || 0, cnssEmployerRate: parseFloat(rates.cnssEmployerRate) || 0, cnssPlafond: parseInt(rates.cnssPlafond, 10) || 0, amuEmployeeRate: parseFloat(rates.amuEmployeeRate) || 0, amuEmployerRate: parseFloat(rates.amuEmployerRate) || 0, amuPlafond: parseInt(rates.amuPlafond, 10) || 0, withholdingRate: parseFloat(rates.withholdingRate) || 0 }); setEdit(false); }}>{tr("operations.enregistrer")}</Button></div>
        </div>
      </Modal>
    </Page>
  );
}
