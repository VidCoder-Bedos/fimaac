import { useEffect, useRef, useState } from "react";
import { getDocumentFile } from "../lib/documentStore";
import { analyserFactureIA } from "../lib/vision/iaFacture";
import { IA_FACTURE as t } from "../lib/vision/textes";
import { Button } from "./ui";

/** Les propositions restent isolées de la comptabilité jusqu'à leur vérification humaine. */
export function LectureIAFacture({ docId }: { docId: string }) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [answer, setAnswer] = useState("");
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const run = async () => {
    const file = getDocumentFile(docId);
    if (!file) { setError(t.absent); return; }
    setBusy(true); setStatus(""); setError(""); setAnswer("");
    try {
      const response = await analyserFactureIA(file, (s) => { if (alive.current) setStatus(s); });
      if (alive.current) setAnswer(response);
    } catch (e) { if (alive.current) setError(e instanceof Error ? e.message : t.erreur); }
    finally { if (alive.current) { setBusy(false); setStatus(""); } }
  };
  return <section className="mt-4 rounded-xl border border-indigo-100 bg-indigo-50/40 p-4" aria-label={t.titre}>
    <h3 className="font-bold text-slate-800">{t.titre}</h3>
    <p className="mt-1 text-xs text-slate-700">{t.aide}</p>
    <p className="mt-1 text-xs text-amber-800">{t.avertissement}</p>
    <Button className="mt-3" size="sm" variant="outline" onClick={run} disabled={busy}>{busy ? t.enCours : t.lancer}</Button>
    {status && <p role="status" className="mt-2 text-xs text-slate-600">{status}</p>}
    {error && <p role="alert" className="mt-2 text-sm text-rose-700">{t.erreur} {error}</p>}
    {answer && <div className="mt-3 rounded-lg bg-white p-3"><p className="text-xs font-semibold text-amber-800">{t.verification}</p><p className="mt-2 whitespace-pre-wrap text-sm text-slate-800">{answer}</p></div>}
  </section>;
}
