import { useEffect, useRef, useState } from 'react';
import type { creerAuthSupabase } from './auth';

type Auth = ReturnType<typeof creerAuthSupabase>;
/** Export partiel à la demande. Ne prétend pas sauvegarder ou restaurer l'application. */
export default function ExportConsultatif({ auth, companyId, bloque }: { auth: Auth; companyId: string; bloque: boolean }) {
  const actif = useRef(false);
  useEffect(() => { actif.current = true; return () => { actif.current = false; }; }, []);
  const [charge, setCharge] = useState(false);
  const [avis, setAvis] = useState('');
  async function exporter() {
    if (bloque || charge || !companyId) return;
    setCharge(true); setAvis('');
    try {
      const resultat = await auth.exportConsultatif(companyId);
      if (!actif.current) return;
      if (!resultat.ok) { setAvis("Export indisponible, non autorisé ou trop volumineux. Aucun fichier n'a été créé."); return; }
      const url = URL.createObjectURL(new Blob([resultat.contenu], { type: 'application/json;charset=utf-8' }));
      try {
        const a = document.createElement('a'); a.href = url; a.download = 'fimaac-export-consultatif.json'; a.hidden = true; document.body.appendChild(a);
        try { a.click(); } finally { a.remove(); }
        setAvis("Téléchargement demandé : vérifiez qu'une copie a bien été enregistrée.");
      } finally { setTimeout(() => URL.revokeObjectURL(url), 60_000); }
    } catch { if (actif.current) setAvis("Export non confirmé. Vérifiez votre navigateur et réessayez."); }
    finally { if (actif.current) setCharge(false); }
  }
  return <section aria-label="Export consultatif" className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950 space-y-3">
    <h2 className="font-semibold">Export consultatif du dossier</h2>
    <p>Copie JSON partielle des journaux, brouillons, lignes et métadonnées des documents. Elle ne contient pas les originaux ni les autres modules ; elle ne permet pas de restaurer le dossier. Le fichier n'est pas chiffré : protégez son accès.</p>
    <button type="button" disabled={bloque || charge || !companyId} onClick={exporter} className="rounded border border-amber-800 px-3 py-2 font-semibold disabled:opacity-50">Exporter les données consultatives</button>
    {avis && <p role="status">{avis}</p>}
  </section>;
}
