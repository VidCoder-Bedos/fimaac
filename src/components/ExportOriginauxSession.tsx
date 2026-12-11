import { useRef, useState } from "react";
import { Download } from "lucide-react";
import { Button } from "./ui";
import { exporterOriginauxSession } from "../lib/exportOriginauxSession";
import { getDocumentFile } from "../lib/documentStore";
import { messagesExportOriginaux as texte } from "../lib/messagesExportOriginaux";
import { canAccessCompany } from "../lib/scope";
import { hasPermission } from "../lib/permissions";
import { getDB } from "../lib/store";
import type { User } from "../lib/types";

/** Outil de secours du prototype local, pas une sauvegarde du cloud. */
export function ExportOriginauxSession({ companyId, user }: { companyId: string; user: User | null }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const verrou = useRef(false);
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
  return <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
    <p>{texte.avertissement}</p>
    <Button variant="outline" onClick={exporter} disabled={busy}><Download size={15} /> {busy ? texte.preparation : texte.exporter}</Button>
    {message && <p role="status" className="mt-2">{message}</p>}
  </div>;
}
