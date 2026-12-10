import { CONSEIL_JOURNAL as texte } from "../lib/vision/textes";
import { useState } from "react";
import { useDB } from "../lib/store";
import { adviseJournal, type Operation } from "../lib/vision/journalAdvice";
import { Field, Input, Select } from "./ui";

/** Diagnostic consultatif : ne crée ni journal ni écriture. */
export function JournalAdvice({ companyId }: { companyId: string }) {
  const db = useDB();
  const [operation, setOperation] = useState<Operation>("unknown");
  const [date, setDate] = useState("");
  const advice = adviseJournal({ companyId, operation, date, journals: db.journals, fiscalYears: db.fiscalYears, periods: db.periods });
  return (
    <section aria-labelledby="conseil-journal" className="mt-5 rounded-xl border border-indigo-100 bg-indigo-50/40 p-4">
      <h3 id="conseil-journal" className="font-bold text-slate-800">{texte.titre}</h3>
      <p className="mt-1 text-xs text-slate-600">{texte.avertissement}</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Field label={texte.nature}><Select aria-label={texte.nature} value={operation} onChange={(e) => setOperation(e.target.value as Operation)}>
          <option value="unknown">{texte.inconnu}</option><option value="purchase_invoice">{texte.achat}</option><option value="sales_invoice">{texte.vente}</option><option value="bank_settlement">{texte.banque}</option><option value="cash_settlement">{texte.caisse}</option><option value="bank_fee">{texte.frais}</option><option value="payroll">{texte.paie}</option><option value="depreciation">{texte.amortissement}</option><option value="adjustment">{texte.regularisation}</option>
        </Select></Field>
        <Field label={texte.date}><Input aria-label={texte.date} type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      </div>
      <p className="mt-3 text-sm text-slate-700">{advice.explanation}</p>
      {advice.candidates.length > 0 && <div className="mt-2"><p className="text-xs font-semibold text-slate-700">{texte.journaux}</p><ul className="mt-1 list-inside list-disc text-sm text-slate-700">{advice.candidates.map((j) => <li key={j.id}>{j.code} — {j.name}</li>)}</ul></div>}
      {advice.dateOk && <p className="mt-2 text-xs text-emerald-700">{texte.dateOk}</p>}
      {advice.warnings.length > 0 && <ul className="mt-2 space-y-1 text-xs text-amber-800">{advice.warnings.map((w) => <li key={w}>{w}</li>)}</ul>}
      <p className="mt-2 text-xs text-slate-600">{texte.limites}</p>
    </section>
  );
}
