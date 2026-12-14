import { useEffect, useRef, useState } from 'react';
import type { creerAuthSupabase } from './auth';

type Auth = ReturnType<typeof creerAuthSupabase>;
type Resultat = Awaited<ReturnType<Auth['balanceConsultative']>>;
export default function BalanceConsultative({ auth, companyId, bloque }: { auth: Auth; companyId: string; bloque: boolean }) {
  const [du, setDu] = useState(''); const [au, setAu] = useState('');
  const [resultat, setResultat] = useState<Resultat | null>(null);
  const [charge, setCharge] = useState(false); const actif = useRef(false); const version = useRef(0);
  useEffect(() => { actif.current = true; return () => { actif.current = false; version.current++; }; }, []);
  function changer(set: (v: string) => void, value: string) { version.current++; set(value); setResultat(null); }
  async function consulter(event: React.FormEvent) {
    event.preventDefault(); if (charge || bloque || !companyId) return;
    const courant = ++version.current; setResultat(null); setCharge(true);
    try { const r = await auth.balanceConsultative(companyId, du, au); if (actif.current && version.current === courant) setResultat(r); }
    finally { if (actif.current) setCharge(false); }
  }
  return <section aria-label="Balance consultative" className="space-y-3 rounded-lg border border-slate-200 p-4">
    <h3 className="font-semibold">Balance consultative</h3>
    <p className="text-sm text-slate-600">Totaux des seules écritures comptabilisées sur les dates choisies, en unités mineures. Aucun solde d'ouverture, contrôle fiscal ni validation ne sont inclus.</p>
    <form onSubmit={consulter} className="flex flex-wrap items-end gap-3"><label className="text-sm">Du<input type="date" required value={du} onChange={e => changer(setDu,e.target.value)} disabled={charge || bloque} className="block rounded border p-2" /></label><label className="text-sm">Au<input type="date" required value={au} onChange={e => changer(setAu,e.target.value)} disabled={charge || bloque} className="block rounded border p-2" /></label><button disabled={charge || bloque || !companyId} type="submit" className="rounded border px-3 py-2 disabled:opacity-50">Consulter</button></form>
    {resultat && !resultat.ok && <p role="alert">Consultation impossible ou non autorisée. Aucun total ne peut être déduit.</p>}
    {resultat?.ok && (resultat.lignes.length ? <div className="overflow-x-auto"><table className="w-full text-left text-sm"><caption>Totaux sur la période sélectionnée, en unités mineures</caption><thead><tr><th scope="col">Compte</th><th scope="col">Débit</th><th scope="col">Crédit</th><th scope="col">Net débit</th></tr></thead><tbody>{resultat.lignes.map(l => <tr key={l.compte}><th scope="row">{l.compte}</th><td>{l.debit}</td><td>{l.credit}</td><td>{l.netDebit}</td></tr>)}</tbody></table></div> : <p>Aucune écriture visible sur cette période. Cela ne prouve pas que les données sont complètes.</p>)}
  </section>;
}
