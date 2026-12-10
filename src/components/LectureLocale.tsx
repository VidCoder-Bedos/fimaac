import { useEffect, useRef, useState } from "react";
import { getDocumentFile } from "../lib/documentStore";
import { lireDocumentLocal, TEXTES_LECTURE_LOCALE as t } from "../lib/lectureLocale";
import { Button } from "./ui";

type Result = Awaited<ReturnType<typeof lireDocumentLocal>>;
export function LectureLocale({ docId }: { docId: string }) {
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const run = async () => {
    const file = getDocumentFile(docId);
    if (!file) { setMessage(t.absent); return; }
    setBusy(true); setResult(null); setMessage(t.attente);
    try {
      const r = await lireDocumentLocal(file, (p) => { if (alive.current) setMessage(p); });
      if (alive.current) { setResult(r); setMessage(""); }
    } catch { if (alive.current) setMessage(t.erreur); }
    finally { if (alive.current) setBusy(false); }
  };
  return <section className="mt-4 rounded-xl border border-slate-200 p-4" aria-label={t.titre}>
    <h3 className="font-bold text-slate-800">{t.titre}</h3>
    <p className="mt-1 text-xs text-slate-600">{t.aide}</p><p className="mt-1 text-xs text-amber-800">{t.avertissement}</p>
    <Button className="mt-3" size="sm" variant="outline" disabled={busy} onClick={run}>{busy ? t.attente : t.action}</Button>
    {message && <p className="mt-2 text-sm" role="status">{message}</p>}
    {result && <div className="mt-3 space-y-3">{result.tronque && <p className="text-xs text-amber-800">{t.tronque}</p>}{result.texteTronque && <p className="text-xs text-amber-800">{t.texteTronque}</p>}{result.pages.map((page) => <div key={page.numero} className="rounded-lg bg-slate-50 p-3"><h4 className="text-sm font-semibold">{page.methode === "word" ? t.document : `${t.page} ${page.numero}`} — {page.methode === "ocr" ? t.ocr : page.methode === "word" ? t.word : t.texte}</h4>{page.methode === "word" && <p className="mt-1 text-xs text-amber-800">{t.wordLimite}</p>}<p className="mt-1 max-h-64 overflow-auto whitespace-pre-wrap text-sm text-slate-700">{page.erreur || page.texte || t.vide}</p></div>)}</div>}
  </section>;
}
