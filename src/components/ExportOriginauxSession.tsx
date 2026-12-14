import { useEffect, useRef, useState } from "react";
import { Download } from "lucide-react";
import { Button } from "./ui";
import { exporterOriginauxSession } from "../lib/exportOriginauxSession";
import { getDocumentFile, restaurerDocumentFiles } from "../lib/documentStore";
import { preparerOriginauxSession, type OriginalPrepare } from "../lib/importOriginauxSession";
import { messagesExportOriginaux as texte } from "../lib/messagesExportOriginaux";
import { canAccessCompany } from "../lib/scope";
import { hasPermission } from "../lib/permissions";
import { getDB, useDB } from "../lib/store";
import { texteur } from "../lib/i18n";
import type { User } from "../lib/types";

/** Outil de secours du prototype local, pas une sauvegarde du cloud. */
export function ExportOriginauxSession({ companyId, user, secoursUniquement = false }: { companyId: string; user: User | null; secoursUniquement?: boolean }) {
  const tr = texteur(useDB().preferences.langue);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const verrou = useRef(false);
  const actif = useRef(false);
  const [preparation, setPreparation] = useState<{originaux:OriginalPrepare[]; absents:number; acteur:string} | null>(null);
  useEffect(() => { actif.current = true; return () => { actif.current = false; }; }, []);
  if (!user || !hasPermission(user.role, "documents.read")) return null;
  async function exporter() {
    if (verrou.current) return;
    const db = getDB();
    if (!user || !canAccessCompany(db, user, companyId) || !hasPermission(user.role, "documents.read")) { setMessage(texte.refus); return; }
    verrou.current = true; setBusy(true); setMessage("");
    try {
      const result = await exporterOriginauxSession(companyId, db.documents.filter((d) => d.companyId === companyId), getDocumentFile);
      if (!result.archive) { setMessage(texte.absent(result.absents)); return; }
      const url = URL.createObjectURL(new Blob([result.archive as BlobPart], { type: "application/zip" }));
      try { const a = document.createElement("a"); a.href = url; a.download = "fimaac-originaux-session.zip"; a.click(); }
      finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
      setMessage(texte.inclus(result.inclus, result.absents));
    } catch (error) { setMessage(error instanceof Error ? error.message : texte.erreur); }
    finally { verrou.current = false; setBusy(false); }
  }
  function autoriseRestauration(acteur: string) {
    const db=getDB();
    const courant=db.users.find(u=>u.id===acteur && u.id===db.session.userId);
    return !!courant && hasPermission(courant.role,"documents.read") && hasPermission(courant.role,"documents.upload") && canAccessCompany(db,courant,companyId);
  }
  async function analyser(fichier:File | undefined) {
    if (!fichier || verrou.current) return;
    setPreparation(null); setMessage("");
    if (!user || !autoriseRestauration(user.id)) { setMessage(texte.refus); return; }
    const acteur=user.id;
    verrou.current=true; setBusy(true);
    try {
      const docs=getDB().documents.filter(d=>d.companyId===companyId);
      const resultat=await preparerOriginauxSession(fichier,companyId,docs);
      if (!actif.current) return;
      if (!autoriseRestauration(acteur)) { setMessage(texte.refus); return; }
      setPreparation({...resultat,acteur});
    } catch { if(actif.current)setMessage(tr("secours.invalide")); }
    finally { verrou.current=false; if(actif.current)setBusy(false); }
  }
  function restaurer() {
    if (!preparation || verrou.current) return;
    if (!autoriseRestauration(preparation.acteur)) { setPreparation(null); setMessage(texte.refus); return; }
    const docs=getDB().documents.filter(d=>d.companyId===companyId);
    const valide=preparation.originaux.every(o=>docs.some(d=>d.id===o.id&&d.name===o.nom&&d.size===o.taille));
    if (!valide || !restaurerDocumentFiles(preparation.originaux)) {
      setPreparation(null); setMessage(tr("secours.conflit")); return;
    }
    const nombre=preparation.originaux.length, absents=preparation.absents;
    setPreparation(null); setMessage(tr("secours.succes",{nombre,absents}));
  }
  return <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
    <p>{texte.avertissement}</p>
    <Button variant="outline" onClick={exporter} disabled={busy}><Download size={15} /> {busy ? texte.preparation : texte.exporter}</Button>
    {!secoursUniquement && hasPermission(user.role,"documents.upload") && <div className="mt-3 space-y-2 border-t border-amber-200 pt-3">
      <p>{tr("secours.introduction")}</p>
      <label className="block font-medium">{tr("secours.choisir")}<input type="file" accept=".zip,application/zip" disabled={busy} className="mt-1 block max-w-full text-sm" onChange={e=>{const f=e.currentTarget.files?.[0]; e.currentTarget.value=""; void analyser(f);}} /></label>
      {preparation && <div className="space-y-2"><p role="status">{tr("secours.preview",{nombre:preparation.originaux.length,absents:preparation.absents})}</p><Button variant="outline" onClick={restaurer} disabled={busy}>{tr("secours.confirmer")}</Button>{" "}<Button variant="outline" onClick={()=>setPreparation(null)} disabled={busy}>{tr("documents.annuler")}</Button></div>}
    </div>}
    {message && <p role="status" className="mt-2">{message}</p>}
  </div>;
}
