/**
 * P149 — Un seul calcul d'encours, deux présentations.
 *
 * Reste noté depuis la P134 : « balance âgée **et** échéancier : deux calculs
 * subsistent ». Les deux parcouraient les écritures, filtraient les lignes non
 * lettrées, compensaient, puis chacun projetait le résultat à sa façon. Les
 * règles étaient les mêmes — mais recopiées : la P132 (échéance des conditions du
 * tiers) et la P133 (compensation FIFO) ont dû être écrites **deux fois**, et
 * rien ne garantissait que les deux écrans tombent sur le même total.
 *
 * Ici : **un** calcul. Il rend, par tiers, les pièces encore ouvertes avec leur
 * identité (`entryId`, `lineId`, numéro, libellé), leur échéance, leur reste
 * signé et leur retard. La balance âgée en fait des tranches, l'échéancier une
 * liste datée — les deux ne peuvent plus diverger, parce qu'ils ne calculent
 * plus.
 *
 * Le reste d'une pièce est **signé** : positif = à recevoir (facture), négatif =
 * à payer ou avance (règlement non affecté). Les deux écrans ont besoin de ce
 * signe : l'échéancier pour choisir « à payer » ou « à recevoir », la balance
 * âgée pour vieillir une avance comme une avance.
 */
import type { JournalEntry, ThirdParty } from "./types";
import { echeanceDuTiers, joursDeRetard } from "./ageBalance";
import { compenserOuverts } from "./compensationOuverts";
import { montantOuvert } from "./lettragePartiel";

/** Une pièce encore ouverte, telle que les deux écrans la lisent. */
interface PieceOuverte {
  /** Identité stable : `entryId:lineId` (c'est ce que la compensation rend). */
  ref: string;
  entryId: string;
  lineId: string;
  /** Numéro de l'écriture et libellé de la ligne — ce que l'écran affiche. */
  number: string;
  label: string;
  /** Date de la pièce (ISO). */
  date: string;
  /** Échéance (ISO) : conditions du tiers, P132. */
  due: string;
  /** Reste ouvert, signé : positif = débit (facture), négatif = crédit (règlement, avance). */
  montant: number;
  /** Jours de retard à la date d'observation (négatif = échéance à venir). */
  retard: number;
}

interface EncoursTiers {
  tier: ThirdParty;
  pieces: PieceOuverte[];
  /** Somme des restes : 0 signifie « rien d'ouvert », et non « soldé par lettrage ». */
  total: number;
}

/**
 * Les encours de chaque tiers à une date donnée.
 *
 * Seules les lignes **validées** et portant un montant **encore ouvert** entrent
 * dans le calcul : le lettrage explicite a déjà dit ce qui était réglé — en
 * entier (P96) ou **en partie** (P150, la ligne reste ouverte de son reste) — et
 * la compensation FIFO (P133) s'applique à tout le reste.
 */
export function encoursParTiers(
  entries: readonly JournalEntry[],
  tiers: readonly ThirdParty[],
  now: Date = new Date(),
): EncoursTiers[] {
  return tiers.map((tier) => {
    const pieces: { ouvert: { date: string; due: string; montant: number; ref: string }; number: string; label: string; entryId: string; lineId: string }[] = [];
    for (const e of entries) {
      if (e.status !== "validated") continue;
      for (const l of e.lines) {
        if (l.thirdPartyId !== tier.id || l.accountId !== tier.collective) continue;
        // P150 — une ligne lettrée en entier ne pèse plus ; lettrée en partie,
        // elle reste ouverte de son reste (le montant du lettrage est déclaré).
        const montant = montantOuvert(l);
        if (!montant) continue;
        pieces.push({
          ouvert: { date: e.date, due: echeanceDuTiers(e.date, tier.paymentTerms), montant, ref: `${e.id}:${l.id}` },
          number: e.number,
          label: l.label,
          entryId: e.id,
          lineId: l.id,
        });
      }
    }
    const restes = compenserOuverts(pieces.map((p) => p.ouvert));
    const ouvertes: PieceOuverte[] = [];
    for (const reste of restes) {
      const piece = pieces.find((p) => p.ouvert.ref === reste.ref);
      if (!piece) continue;
      ouvertes.push({
        ref: reste.ref || piece.ouvert.ref,
        entryId: piece.entryId,
        lineId: piece.lineId,
        number: piece.number,
        label: piece.label,
        date: reste.date,
        due: reste.due,
        montant: reste.montant,
        retard: joursDeRetard(reste.due, now),
      });
    }
    return { tier, pieces: ouvertes, total: ouvertes.reduce((s, p) => s + p.montant, 0) };
  });
}
