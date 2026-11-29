/**
 * P61 — La périodicité TVA se compare au chiffre d'affaires, sans basculer seule.
 *
 * La périodicité est une donnée du dossier (P48) et le calendrier la suit (P49),
 * mais rien ne signalait qu'elle pouvait être **la mauvaise** : un contribuable
 * qui dépasse le seuil de la trimestrialité continue de déposer quatre fois par
 * an. Le seuil est une source OTR : il reste paramétrable et **non vérifié**,
 * et la recommandation ne modifie jamais le dossier.
 */
import { describe, expect, it, beforeEach } from "vitest";
import { recommanderPeriodiciteTva, SEUIL_TRIMESTRIEL_DEFAUT } from "../tvaPeriodicite";
import { seedDatabase } from "../seed";
import { getDB, resetDB } from "../store";
import { setCompanyTvaPeriodicite } from "../actions";

const sleep = (ms = 120) => new Promise((r) => setTimeout(r, ms));

describe("recommandation de périodicité TVA (P61)", () => {
  it("trimestrielle au-dessus du seuil : passer en mensuelle, écart chiffré", () => {
    const r = recommanderPeriodiciteTva({ periodicite: "trimestrielle", caAnnuel: 60_000_000 });
    expect(r.conforme).toBe(false);
    expect(r.action).toBe("passer_mensuelle");
    expect(r.ecartAuSeuil).toBe(10_000_000);
    expect(r.message).toContain("60000000");
    expect(r.message).toContain("50000000");
    expect(r.message).toContain("à confirmer"); // le seuil n'est pas présenté comme certain
  });

  it("trimestrielle sous le seuil : conforme, aucune action", () => {
    const r = recommanderPeriodiciteTva({ periodicite: "trimestrielle", caAnnuel: 20_190_000 });
    expect(r.conforme).toBe(true);
    expect(r.action).toBeNull();
    expect(r.message).toContain("cohérente");
  });

  it("mensuelle au-dessus du seuil : conforme, aucune action", () => {
    const r = recommanderPeriodiciteTva({ periodicite: "mensuelle", caAnnuel: 60_000_000 });
    expect(r.conforme).toBe(true);
    expect(r.action).toBeNull();
  });

  it("mensuelle sous le seuil : conforme, mais la question est posée (jamais tranchée)", () => {
    const r = recommanderPeriodiciteTva({ periodicite: "mensuelle", caAnnuel: 20_190_000 });
    expect(r.conforme).toBe(true);
    expect(r.action).toBe("verifier_trimestrielle");
    expect(r.message).toContain("peut-être ouverte");
  });

  it("borne incluse : CA exactement au seuil → pas d'alerte", () => {
    const r = recommanderPeriodiciteTva({ periodicite: "trimestrielle", caAnnuel: SEUIL_TRIMESTRIEL_DEFAUT });
    expect(r.conforme).toBe(true);
    expect(r.action).toBeNull();
    expect(r.ecartAuSeuil).toBe(0);
  });

  it("le seuil est paramétrable", () => {
    const bas = recommanderPeriodiciteTva({ periodicite: "trimestrielle", caAnnuel: 20_190_000, seuil: 10_000_000 });
    expect(bas.conforme).toBe(false);
    expect(bas.action).toBe("passer_mensuelle");
    expect(bas.ecartAuSeuil).toBe(10_190_000);
    const haut = recommanderPeriodiciteTva({ periodicite: "trimestrielle", caAnnuel: 20_190_000, seuil: 100_000_000 });
    expect(haut.conforme).toBe(true);
  });

  it("ne modifie jamais le dossier : la bascule passe par l'action auditée", async () => {
    resetDB();
    seedDatabase();
    const cid = getDB().companies[0].id;
    expect(getDB().companies[0].tvaPeriodicity ?? "mensuelle").toBe("mensuelle");

    // Une recommandation, même défavorable, n'écrit rien.
    recommanderPeriodiciteTva({ periodicite: "trimestrielle", caAnnuel: 60_000_000 });
    await sleep();
    expect(getDB().companies[0].tvaPeriodicity ?? "mensuelle").toBe("mensuelle");

    // La bascule est une action explicite, tracée.
    setCompanyTvaPeriodicite(cid, "trimestrielle");
    await sleep();
    expect(getDB().companies[0].tvaPeriodicity).toBe("trimestrielle");
    const log = getDB().auditLogs.filter((l) => l.action === "COMPANY_TVA_PERIODICITE").at(-1)!;
    expect(JSON.stringify(log.after)).toContain("mensuelle → trimestrielle");
  });

  it("le dossier de démonstration (CA 20 190 000) reste mensuel sans alerte bloquante", () => {
    const r = recommanderPeriodiciteTva({ periodicite: "mensuelle", caAnnuel: 20_190_000 });
    expect(r.conforme).toBe(true);
    expect(r.action).not.toBe("passer_mensuelle");
    expect(SEUIL_TRIMESTRIEL_DEFAUT).toBe(50_000_000);
  });
});
