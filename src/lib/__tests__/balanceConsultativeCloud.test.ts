import { describe, expect, it } from 'vitest';
import { dateValide, validerBalance } from '../../../backend/supabase/client/balanceConsultative';
const ligne = () => ({ account_code: '401', debit_minor: '0', credit_minor: '18446744073709551614', net_debit_minor: '-18446744073709551614' });
describe('Balance cloud consultative', () => {
  it('conserve les très grands montants signés sans arrondi', () => {
    expect(validerBalance([ligne()])).toEqual([{ compte: '401', debit: '0', credit: '18446744073709551614', netDebit: '-18446744073709551614' }]);
    expect(validerBalance([])).toEqual([]);
  });
  it('refuse erreur, doublons, incohérence et dépassement de limite', () => {
    expect(validerBalance(null)).toBeNull(); expect(validerBalance([ligne(), ligne()])).toBeNull();
    expect(validerBalance([{ ...ligne(), net_debit_minor: '0' }])).toBeNull();
    expect(validerBalance([{ ...ligne(), debit_minor: '-1' }])).toBeNull();
    expect(validerBalance([{ ...ligne(), net_debit_minor: '-0' }])).toBeNull();
    expect(validerBalance(Array.from({length:1001}, (_, i) => ({...ligne(), account_code: String(i)})))).toBeNull();
  });
  it('valide les dates de calendrier sans normalisation silencieuse', () => {
    expect(dateValide('2024-02-29')).toBe(true); expect(dateValide('2025-02-29')).toBe(false);
    expect(dateValide('1899-12-31')).toBe(false); expect(dateValide('2026-13-01')).toBe(false);
  });
});
