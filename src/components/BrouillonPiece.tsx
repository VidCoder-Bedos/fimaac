import { journalUniquePourOperation } from "../lib/vision/journalAdvice";
import { useState } from "react";
import { useDB } from "../lib/store";
import { creerBrouillonPiece, type BrouillonPieceInput } from "../lib/actions";
import { BROUILLON_VENTE as venteTexte, BROUILLON as t } from "../lib/vision/textes";
import { Button, Field, Input, Select } from "./ui";

/** Saisie manuelle bornée aux factures simples en XOF. */
export function BrouillonPiece({ docId, companyId, nature, successText }: { docId: string; companyId: string; nature: "achat" | "vente"; successText: string }) {
  const db = useDB();
  const vente = nature === "vente";
  const [form, setForm] = useState({ date: "", reference: "", libelle: "", journalId: "", tierId: "", compteCharge: "", compteTva: "", compteTiers: "", ht: "", tva: "", ttc: "" });
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  const set = (key: keyof typeof form, value: string) => { setConfirmed(false); setForm((p) => ({ ...p, [key]: value })); };
  const uniqueJournal = journalUniquePourOperation(companyId, vente ? "sales_invoice" : "purchase_invoice", db.journals);
  const journalId = form.journalId || uniqueJournal?.id || "";
  const accounts = db.accounts.filter((a) => a.postable);
  const options = (prefixes: string[]) => accounts.filter((a) => prefixes.some((p) => a.code.startsWith(p))).map((a) => <option key={a.code} value={a.code}>{a.code} — {a.label}</option>);
  const submit = async () => {
    if (![form.ht, form.tva, form.ttc].every((v) => /^\d+$/.test(v) && Number.isSafeInteger(Number(v)))) { setMessage(t.erreurMontants); return; }
    setBusy(true);
    const input: BrouillonPieceInput = { ...form, journalId, docId, companyId, nature, ht: Number(form.ht), tva: Number(form.tva), ttc: Number(form.ttc) };
    const result = await creerBrouillonPiece(input);
    setMessage(result.ok ? [successText, result.warning].filter(Boolean).join(" ") : result.error || "Erreur");
    setDone(result.ok);
    setBusy(false);
  };
  const input = (key: "date" | "reference" | "libelle" | "ht" | "tva" | "ttc", label: string, type = "text") => <Field label={label}><Input aria-label={label} type={type} value={form[key]} onChange={(e) => set(key, e.target.value)} /></Field>;
  const select = (key: "journalId" | "tierId" | "compteCharge" | "compteTva" | "compteTiers", label: string, children: React.ReactNode) => <Field label={label}><Select aria-label={label} value={key === "journalId" ? journalId : form[key]} onChange={(e) => set(key, e.target.value)}><option value="">{t.choisir}</option>{children}</Select></Field>;
  return <section className="mt-5 rounded-xl border border-slate-200 p-4" aria-label={vente ? venteTexte.titre : t.titre}>
    <h3 className="font-bold text-slate-800">{vente ? venteTexte.titre : t.titre}</h3><p className="mt-1 text-xs text-amber-800">{vente ? venteTexte.avertissement : t.avertissement}</p>
    {!done && <><div className="mt-3 grid gap-3 sm:grid-cols-2">
      {input("date", t.date, "date")}{input("reference", t.reference)}{input("libelle", t.libelle)}
      {select("journalId", vente ? venteTexte.journal : t.journal, db.journals.filter((j) => j.companyId === companyId && j.type === (vente ? "sales" : "purchases")).map((j) => <option key={j.id} value={j.id}>{j.code} — {j.name}</option>))}
      {select("tierId", vente ? venteTexte.tiers : t.fournisseur, db.tiers.filter((x) => x.companyId === companyId && x.type === (vente ? "customer" : "supplier")).map((x) => <option key={x.id} value={x.id}>{x.code} — {x.name}</option>))}
      {select("compteCharge", vente ? venteTexte.compte : t.charge, options(vente ? ["7"] : ["2", "6", "8"]))}{select("compteTva", t.tvaCompte, options(["4"]))}{select("compteTiers", vente ? venteTexte.tiersCompte : t.tiersCompte, options([vente ? "41" : "40"]))}
      {input("ht", t.ht)}{input("tva", t.tva)}{input("ttc", t.ttc)}
    </div>{form.compteCharge && form.compteTiers && /^\d+$/.test(form.ht) && /^\d+$/.test(form.tva) && /^\d+$/.test(form.ttc) && <div className="mt-3 rounded-lg bg-slate-50 p-3 text-sm"><p className="font-semibold">{t.apercu}</p><p>{form.compteCharge} — {vente ? t.credit : t.debit} : {form.ht}</p>{Number(form.tva) > 0 && <p>{form.compteTva || t.choisir} — {vente ? t.credit : t.debit} : {form.tva}</p>}<p>{form.compteTiers} — {vente ? t.debit : t.credit} : {form.ttc}</p></div>}<p className="mt-2 text-xs text-slate-600">{uniqueJournal && !form.journalId ? (vente ? venteTexte.journalUnique : t.journalUnique) : t.journalVerifier}</p><label className="mt-3 flex items-start gap-2 text-xs text-slate-700"><input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />{t.confirmation}</label>
    <Button className="mt-3" disabled={!confirmed || busy} onClick={submit}>{busy ? t.attente : t.action}</Button></>}
    {message && <p role="status" className="mt-3 text-sm text-slate-700">{message}</p>}
  </section>;
}
