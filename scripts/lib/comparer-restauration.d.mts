export function comparerRestauration(reference: string, restaure: string): Promise<{
  conformes: number;
  absents: number;
  supplementaires: number;
  differents: number;
  octetsReference: number;
  octetsRestaures: number;
}>;
export function verifierInventaireRestauration(inventaire: unknown, dossier: string): Promise<{
  conformes: number;
  absents: number;
  supplementaires: number;
  differents: number;
  octetsAttendus: number;
  octetsLus: number;
}>;
