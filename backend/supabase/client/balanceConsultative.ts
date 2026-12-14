export type LigneBalance = { compte: string; debit: string; credit: string; netDebit: string };
const entierPositif = (x: unknown): x is string => typeof x === 'string' && /^(0|[1-9][0-9]{0,30})$/.test(x);
const entierSigne = (x: unknown): x is string => typeof x === 'string' && /^(0|-?[1-9][0-9]{0,30})$/.test(x);
export function validerBalance(data: unknown): LigneBalance[] | null {
  if (!Array.isArray(data) || data.length > 1000) return null;
  const comptes = new Set<string>(); const result: LigneBalance[] = [];
  for (const l of data) {
    if (!l || typeof l !== 'object' || typeof l.account_code !== 'string' || !l.account_code.trim() || l.account_code.length > 30 || comptes.has(l.account_code) ||
      !entierPositif(l.debit_minor) || !entierPositif(l.credit_minor) || !entierSigne(l.net_debit_minor) ||
      BigInt(l.debit_minor) - BigInt(l.credit_minor) !== BigInt(l.net_debit_minor)) return null;
    comptes.add(l.account_code); result.push({ compte: l.account_code, debit: l.debit_minor, credit: l.credit_minor, netDebit: l.net_debit_minor });
  }
  return result;
}
export function dateValide(x: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(x) || x < '1900-01-01' || x > '9999-12-31') return false;
  const d = new Date(`${x}T00:00:00Z`); return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10) === x;
}
