export function comparerRestauration(reference: string, restaure: string): Promise<{
  conformes: number;
  absents: number;
  supplementaires: number;
  differents: number;
  octetsReference: number;
  octetsRestaures: number;
}>;
export function creerInventaireRestauration(dossier: string): Promise<{
  version: 1;
  documents: { id: string; taille: number; sha256: string }[];
}>;
export function verifierInventaireRestauration(inventaire: unknown, dossier: string): Promise<{
  conformes: number;
  absents: number;
  supplementaires: number;
  differents: number;
  octetsAttendus: number;
  octetsLus: number;
}>;
