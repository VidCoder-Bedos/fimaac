import { useEffect, useRef, useState } from "react";
import { getDocumentFile } from "../lib/documentStore";
import { lireImageLocale, type ScanResult } from "../lib/vision/scan";
import { LECTURE_SCAN as t } from "../lib/vision/textes";
import { Button } from "./ui";

/** Les lignes et leurs coordonnées ne vivent que dans ce composant, jamais dans les écritures. */
export function LectureScan({ docId, imageUrl }: { docId: string; imageUrl: string }) {
  const [result, setResult] = useState<ScanResult | null>(null);
  const [selection, setSelection] = useState<number | null>(null);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const run = async () => {
    const file = getDocumentFile(docId);
    if (!file) { setError(t.erreur); return; }
    setBusy(true); setError(""); setResult(null); setSelection(null); setProgress(0);
    try {
      const res = await lireImageLocale(file, (n) => { if (alive.current) setProgress(n); });
      if (alive.current) setResult(res);
    } catch { if (alive.current) setError(t.erreur); }
    finally { if (alive.current) setBusy(false); }
  };
  const box = selection === null ? null : result?.lines[selection]?.bbox;
  return <section className="mt-4 rounded-xl border border-slate-200 p-4" aria-label={t.titre}>
    <h3 className="font-bold text-slate-800">{t.titre}</h3>
    <p className="mt-1 text-xs text-slate-600">{t.aide}</p>
    <Button className="mt-3" size="sm" variant="outline" onClick={run} disabled={busy}>{busy ? `${t.enCours} ${progress} %` : t.lancer}</Button>
    {error && <p role="alert" className="mt-2 text-sm text-rose-700">{error}</p>}
    {result && <div className="mt-4 grid gap-4 lg:grid-cols-2">
      <div className="relative self-start overflow-hidden rounded-lg border border-slate-200">
        <img src={imageUrl} alt={t.selection} className="block h-auto w-full" onLoad={(e) => setDimensions({ width: e.currentTarget.naturalWidth, height: e.currentTarget.naturalHeight })} />
        {box && dimensions.width > 0 && dimensions.height > 0 && <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" viewBox={`0 0 ${dimensions.width} ${dimensions.height}`} preserveAspectRatio="none"><rect x={box.x0} y={box.y0} width={Math.max(0, box.x1 - box.x0)} height={Math.max(0, box.y1 - box.y0)} fill="rgba(245,158,11,0.22)" stroke="#d97706" strokeWidth={Math.max(2, dimensions.width / 400)} /></svg>}
      </div>
      <div><h4 className="text-sm font-semibold">{t.lignes}</h4>
        <p className="mt-1 text-xs text-slate-500">{t.limites}</p>
        {result.lines.length === 0 ? <p className="mt-2 text-sm">{t.vide}</p> : <div className="mt-2 max-h-96 space-y-1 overflow-auto">{result.lines.map((line, i) => <button type="button" key={i} onClick={() => setSelection(i)} aria-pressed={selection === i} className={`block w-full rounded-lg border px-3 py-2 text-left text-sm ${selection === i ? "border-amber-500 bg-amber-50" : "border-slate-200 hover:bg-slate-50"}`}><span className="block whitespace-pre-wrap">{line.text}</span><span className="text-xs text-slate-500">{t.score(line.confidence)}</span></button>)}</div>}
      </div>
    </div>}
  </section>;
}
