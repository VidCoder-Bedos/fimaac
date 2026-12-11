export function comparerRestauration(reference: string, restaure: string): Promise<{
  conformes: number;
  absents: number;
  supplementaires: number;
  differents: number;
  octetsReference: number;
  octetsRestaures: number;
}>;
