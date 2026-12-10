import { useState } from "react";
import { useDB } from "../lib/store";
import { exactDuplicates, type DuplicateResult } from "../lib/vision/doublons";
import { DOUBLONS as t } from "../lib/vision/textes";
import type { DocumentItem } from "../lib/types";
import { Button } from "./ui";

export function DoublonsPiece({ doc }: { doc: DocumentItem }) {
  const db = useDB();
  const [result, setResult] = useState<DuplicateResult | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try { setResult(await exactDuplicates(doc, db.documents)); }
    finally { setBusy(false); }
  };
  const error = result?.state === "source_missing" ? t.sourceAbsente : result?.state === "source_too_large" ? t.tropGrand : result?.state === "unsupported" ? t.nonPrisEnCharge : result?.state === "source_error" ? t.erreur : null;
  return <section className="mt-5 rounded-xl border border-slate-200 p-4" aria-label={t.titre}>
    <h3 className="font-bold text-slate-800">{t.titre}</h3>
    <p className="mt-1 text-xs text-slate-600">{t.explication}</p>
    <Button className="mt-3" variant="outline" size="sm" disabled={busy} onClick={run}>{busy ? t.attente : t.action}</Button>
    {result && <div role="status" className="mt-3 text-sm text-slate-700">
      {error ? <p>{error}</p> : <>
        <p>{result.matches.length ? t.trouves : t.vide}</p>
        {result.matches.length > 0 && <ul className="list-inside list-disc">{result.matches.map((d) => <li key={d.id}>{d.name}</li>)}</ul>}
        <p className="mt-1 text-xs">{t.bilan(result.compared, result.unavailable, result.ignoredLarge, result.failed)}</p>
        <p className="mt-1 text-xs">{t.limite}</p>
      </>}
    </div>}
  </section>;
}
