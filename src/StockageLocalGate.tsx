import { useSyncExternalStore } from 'react';
import App from "./App";
import { abonnerIncidentStockage, getDB, incidentStockageLocal } from './lib/store';
import { contientOriginauxSession } from './lib/documentStore';
import { ExportOriginauxSession } from './components/ExportOriginauxSession';
import { canAccessCompany } from './lib/scope';
import { hasPermission } from './lib/permissions';

/** Ne présente jamais une base de démonstration à la place d'une source illisible. */
export default function StockageLocalGate() {
  const incident=useSyncExternalStore(abonnerIncidentStockage,incidentStockageLocal,incidentStockageLocal);
  if(!incident)return <App />;
  const db=getDB();
  const user=db.users.find(u=>u.id===db.session.userId && u.active) ?? null;
  const dossiers=user && hasPermission(user.role, "documents.read") ? db.companies.filter(c=>canAccessCompany(db,user,c.id) && db.documents.some(d=>d.companyId===c.id)) : [];
  function telecharger(copie:string, nom:string) {
    const url=URL.createObjectURL(new Blob([copie],{type:'text/plain;charset=utf-8'}));
    try {const a=document.createElement('a');a.href=url;a.download=nom;a.click();}
    finally {setTimeout(()=>URL.revokeObjectURL(url),1000);}
  }
  return <main className="mx-auto max-w-2xl space-y-4 p-6 text-slate-900">
    <h1 className="text-xl font-bold">Stockage local protégé / Local storage protected</h1>
    <p role="alert">{incident.raison==='version' ? "Les données semblent provenir d’une version plus récente. Cette version ne peut pas les ouvrir." : incident.raison==='verrou' ? "Le verrou de stockage local n’a pas pu être obtenu. L’action en attente n’a pas été appliquée." : incident.raison==='conflit' ? "Le stockage local a changé dans un autre onglet ou pendant l’initialisation. Les écritures sont bloquées." : incident.raison==='supprime' ? "Le stockage local a été supprimé dans un autre onglet." : incident.raison==='indisponible' ? "Le stockage local du navigateur est inaccessible." : "Les données locales sont illisibles ou incomplètes."}</p>
    <p>FIMAAC a arrêté l’accès local et bloque ses écritures pour éviter de remplacer les données existantes. Ne videz pas le stockage du navigateur. Si une copie brute est disponible, téléchargez-la et conservez-la en lieu sûr avant toute intervention : elle peut contenir des données sensibles et n’inclut pas les fichiers originaux.</p>
    <p>Local access and writes are blocked to avoid overwriting existing data. Do not clear browser storage. If available, save the raw copy securely before taking action; it may contain sensitive data and does not include original files.</p>
    {incident.copie!==null && <button type="button" className="rounded border border-slate-600 px-3 py-2 font-semibold" onClick={()=>telecharger(incident.copie!, 'fimaac-stockage-local-brut.txt')}>Télécharger la copie brute / Download raw copy</button>}
    {incident.copieMemoire!==undefined && <div className="space-y-2"><p>Une copie distincte de l’état en mémoire de cet onglet est disponible. Elle peut être incomplète, ne comprend pas les mutations en attente ni les fichiers originaux et n’est pas une sauvegarde vérifiée. A separate memory copy is available; it may be incomplete and excludes pending changes and original files.</p><button type="button" className="rounded border border-slate-600 px-3 py-2 font-semibold" onClick={()=>telecharger(incident.copieMemoire!, 'fimaac-travail-memoire.json')}>Télécharger l’état en mémoire / Download memory copy</button></div>}
    {contientOriginauxSession() && <section className="space-y-3" aria-label="Secours des originaux / Original files recovery">
      <h2 className="text-lg font-bold">Originaux de cet onglet / Originals in this tab</h2>
      <p>Ne rechargez pas encore : les fichiers en mémoire seraient perdus. Exportez et vérifiez les archives de chaque dossier accessible ci-dessous. Les fichiers sans métadonnées dans l’état en mémoire, ou hors de vos droits, ne sont pas inclus. Les archives ne sont pas chiffrées.</p>
      <p>Do not reload yet: in-memory files would be lost. Export and verify each accessible company archive below. Files without metadata in the memory state or outside your permissions are not included. Archives are not encrypted.</p>
      {dossiers.map(c=><div key={c.id}><h3 className="font-semibold">{c.name}</h3><ExportOriginauxSession companyId={c.id} user={user} secoursUniquement /></div>)}
      {dossiers.length===0 && <p>Aucun dossier accessible pour cet utilisateur dans l’état en mémoire. / No company is accessible to this user in the memory state.</p>}
    </section>}
    <p>La copie brute peut être incomplète ou inutilisable. Cette page ne la corrige pas et ne la transmet pas. Rétablissez l’accès ou utilisez une sauvegarde vérifiée dans un environnement sûr avant de réessayer.</p>
  </main>;
}
