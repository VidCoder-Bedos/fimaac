/**
 * P38 — Le pays d'un tiers, et ce qu'il permet de voir.
 *
 * La P35 savait autoliquider un achat, mais seulement si la ligne portait un
 * code `AUTOLIQ` : la base ne connaissait aucun pays, donc un achat
 * intracommunautaire ne se distinguait pas d'un achat local. Ce lot apporte la
 * donnée (pays de la fiche) et la **question** qu'elle permet de poser — jamais
 * une écriture automatique.
 */
import { describe, it, expect, beforeEach } from "vitest";
import {
  PAYS,
  PAYS_DEFAUT,
  normalizePays,
  paysDe,
  paysCode,
  paysLabel,
  paysInfo,
  zoneDe,
  regimeTvaTiers,
  regimeTvaLabel,
  tiersEtranger,
  espaceTva,
  paysDossierDe,
} from "../pays";
import { achatsEtrangersSansAutoliquidation } from "../autoliquidation";
import { ventilateVat } from "../tvaVentilation";
import { addThirdParty, setCompanyCountry, updateThirdParty } from "../actions";
import { getDB, resetDB } from "../store";
import { seedDatabase } from "../seed";
import type { JournalEntry } from "../types";

type Line = Partial<JournalEntry["lines"][number]>;

const entry = (number: string, lines: Line[]): JournalEntry =>
  ({
    id: number, number, journalId: "j", companyId: "c", date: "2026-03-31", label: number,
    reference: number, status: "validated", updatedAt: "2026-03-31T00:00:00Z",
    lines: lines.map((l, i) => ({
      id: `${number}-${i}`, accountId: "601", label: "", debit: 0, credit: 0,
      taxCode: null, thirdPartyId: null, analytic: null, ...l,
    })),
  }) as unknown as JournalEntry;

const sleep = (ms = 150) => new Promise((r) => setTimeout(r, ms));

describe("P38 > catalogue de pays", () => {
  it("le Togo est le pays du dossier et le seul « national »", () => {
    expect(PAYS_DEFAUT).toBe("TG");
    expect(regimeTvaTiers({ country: "TG" })).toBe("national");
    expect(zoneDe("TG")).toBe("UEMOA");
  });

  it("un tiers sans pays est réputé national, jamais étranger par défaut", () => {
    expect(paysDe({})).toBe("TG");
    expect(paysDe({ country: "" })).toBe("TG");
    expect(paysDe(null)).toBe("TG");
    expect(tiersEtranger({})).toBe(false);
    expect(regimeTvaTiers(undefined)).toBe("national");
  });

  it("normalise la saisie : casse, espaces, code hors catalogue", () => {
    expect(normalizePays(" sn ")).toBe("SN");
    expect(normalizePays("fr")).toBe("FR");
    expect(normalizePays("ZZ")).toBe("");
    expect(paysCode({ country: " ci " })).toBe("CI");
    expect(paysLabel("SN")).toBe("Sénégal");
    expect(paysLabel("ZZ")).toBe("ZZ (hors catalogue)");
    expect(paysInfo("SN")?.zone).toBe("UEMOA");
    expect(paysInfo("ZZ")).toBeNull();
  });

  it("trois régimes : national, intracommunautaire (UEMOA), import", () => {
    expect(regimeTvaTiers({ country: "SN" })).toBe("intracommunautaire");
    expect(regimeTvaTiers({ country: "CI" })).toBe("intracommunautaire");
    expect(regimeTvaTiers({ country: "FR" })).toBe("import");
    expect(regimeTvaTiers({ country: "CM" })).toBe("import"); // CEMAC : autre zone
    // Un code saisi hors catalogue n'est pas le pays du dossier : on ne suppose
    // pas d'autoliquidation, on demande une vérification.
    expect(regimeTvaTiers({ country: "ZZ" })).toBe("import");
    expect(tiersEtranger({ country: "ZZ" })).toBe(true);
  });

  it("chaque régime porte une phrase, et aucun libellé ne se répète", () => {
    const labels = (["national", "intracommunautaire", "import"] as const).map(regimeTvaLabel);
    expect(labels.every((l) => l.length > 25)).toBe(true);
    expect(new Set(labels).size).toBe(3);
    expect(labels[1]).toContain("AUTOLIQ");
  });

  it("le catalogue est cohérent : codes uniques, zones connues, UEMOA complète", () => {
    expect(new Set(PAYS.map((p) => p.code)).size).toBe(PAYS.length);
    for (const p of PAYS) {
      expect(p.code).toMatch(/^[A-Z]{2}$/);
      expect(["UEMOA", "CEMAC", "UE", "AUTRE"]).toContain(p.zone);
      expect(p.label.length).toBeGreaterThan(2);
    }
    const uemoa = PAYS.filter((p) => p.zone === "UEMOA").map((p) => p.code).sort();
    expect(uemoa).toEqual(["BF", "BJ", "CI", "GW", "ML", "NE", "SN", "TG"]);
  });
});

describe("P38 > achats étrangers sans autoliquidation", () => {
  const tiers = [
    { id: "t-sn", name: "Dakar Fournitures", country: "SN" },
    { id: "t-tg", name: "Lomé Négoce", country: "TG" },
    { id: "t-fr", name: "Paris Matières", country: "FR" },
  ];

  it("signale un achat UEMOA sans code AUTOLIQ, avec sa base", () => {
    const e = entry("AC-1", [
      { accountId: "601", debit: 1_000_000, thirdPartyId: "t-sn" },
      { accountId: "4011", credit: 1_000_000, thirdPartyId: "t-sn" },
    ]);
    const found = achatsEtrangersSansAutoliquidation([e], tiers);
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ number: "AC-1", tiersNom: "Dakar Fournitures", pays: "SN", paysNom: "Sénégal", regime: "intracommunautaire", base: 1_000_000 });
  });

  it("ne signale rien pour un fournisseur national, ni pour un achat déjà autoliquidé", () => {
    const national = entry("AC-2", [{ accountId: "601", debit: 500_000, thirdPartyId: "t-tg" }]);
    const declared = entry("AC-3", [{ accountId: "601", debit: 800_000, thirdPartyId: "t-sn", taxCode: "AUTOLIQ" }]);
    expect(achatsEtrangersSansAutoliquidation([national, declared], tiers)).toEqual([]);
  });

  it("classe du plus gros au plus petit et nomme le régime d'import", () => {
    const small = entry("AC-4", [{ accountId: "601", debit: 120_000, thirdPartyId: "t-fr" }]);
    const big = entry("AC-5", [{ accountId: "601", debit: 900_000, thirdPartyId: "t-sn" }]);
    const found = achatsEtrangersSansAutoliquidation([small, big], tiers);
    expect(found.map((a) => a.number)).toEqual(["AC-5", "AC-4"]);
    expect(found[1].regime).toBe("import");
    expect(found[1].paysNom).toBe("France");
  });

  it("ignore un tiers inconnu du référentiel : on ne suppose pas un pays", () => {
    const e = entry("AC-6", [{ accountId: "601", debit: 700_000, thirdPartyId: "absent" }]);
    expect(achatsEtrangersSansAutoliquidation([e], tiers)).toEqual([]);
  });
});

describe("P38 > le contrôle TVA", () => {
  it("passe en avertissement et nomme les écritures", () => {
    const e = entry("AC-10", [{ accountId: "601", debit: 1_500_000, thirdPartyId: "t-sn" }]);
    const vent = ventilateVat([e], [], { tiers: [{ id: "t-sn", name: "Dakar Fournitures", country: "SN" }] });
    const control = vent.controls.find((c) => c.id === "achatsEtrangers")!;
    expect(control.level).toBe("warning");
    expect(control.detail).toContain("AC-10");
    expect(control.detail).toContain("Dakar Fournitures");
    expect(control.detail).toContain(new Intl.NumberFormat("fr-FR").format(1_500_000));
    expect(vent.achatsEtrangers).toHaveLength(1);
    expect(vent.warningCount).toBeGreaterThan(0);
  });

  it("reste vert quand le pays est national, et le dit quand il ne sait pas", () => {
    const e = entry("AC-11", [{ accountId: "601", debit: 400_000, thirdPartyId: "t-tg" }]);
    const withTiers = ventilateVat([e], [], { tiers: [{ id: "t-tg", name: "Lomé Négoce", country: "TG" }] });
    expect(withTiers.controls.find((c) => c.id === "achatsEtrangers")!.level).toBe("ok");

    const withoutTiers = ventilateVat([e], []);
    const control = withoutTiers.controls.find((c) => c.id === "achatsEtrangers")!;
    expect(control.level).toBe("ok");
    expect(control.detail).toContain("non exécuté");
  });
});

describe("P38 > la fiche tiers porte le pays, et le changement est tracé", () => {
  beforeEach(() => { resetDB(); });

  it("crée un tiers avec le pays du dossier par défaut", async () => {
    addThirdParty(getDB().companies[0].id, { name: "Nouveau fournisseur", type: "supplier" });
    await sleep();
    const tiers = getDB().tiers.find((t) => t.name === "Nouveau fournisseur")!;
    expect(tiers.country).toBe("TG");
  });

  it("enregistre le pays normalisé et audit le passage TG → SN", async () => {
    const companyId = getDB().companies[0].id;
    addThirdParty(companyId, { name: "Transitaire Sud", type: "supplier", country: "sn" });
    await sleep();
    const tiers = getDB().tiers.find((t) => t.name === "Transitaire Sud")!;
    expect(tiers.country).toBe("SN");

    updateThirdParty(tiers.id, { country: "CI" });
    await sleep();
    expect(getDB().tiers.find((t) => t.id === tiers.id)!.country).toBe("CI");
    const trace = getDB().auditLogs.filter((a) => a.action === "TIER_PAYS").at(-1)!;
    expect(trace.after).toContain("Sénégal → Côte d'Ivoire");
    expect(trace.after).toContain("intracommunautaire");
    expect(trace.entity).toBe("ThirdParty");
  });

  it("ne trace rien quand le pays ne change pas", async () => {
    const companyId = getDB().companies[0].id;
    addThirdParty(companyId, { name: "Client Stable", type: "customer", country: "TG" });
    await sleep();
    const tiers = getDB().tiers.find((t) => t.name === "Client Stable")!;
    const before = getDB().auditLogs.filter((a) => a.action === "TIER_PAYS").length;
    updateThirdParty(tiers.id, { city: "Kara", country: "TG" });
    await sleep();
    expect(getDB().auditLogs.filter((a) => a.action === "TIER_PAYS")).toHaveLength(before);
  });
});

describe("P40 > le pays du dossier décide de ce qui est national", () => {
  it("le pays du dossier se lit sur la société, Togo par défaut", () => {
    expect(paysDossierDe({})).toBe("TG");
    expect(paysDossierDe({ country: " sn " })).toBe("SN");
    expect(paysDossierDe({ country: "ZZ" })).toBe("TG"); // hors catalogue : on retombe sur le défaut
  });

  it("dossier sénégalais : un fournisseur togolais devient intracommunautaire", () => {
    expect(regimeTvaTiers({ country: "TG" }, "SN")).toBe("intracommunautaire");
    expect(regimeTvaTiers({ country: "SN" }, "SN")).toBe("national");
    expect(regimeTvaTiers({ country: "FR" }, "SN")).toBe("import");
    expect(tiersEtranger({ country: "TG" }, "SN")).toBe(true);
    expect(tiersEtranger({ country: "SN" }, "SN")).toBe(false);
  });

  it("l'espace fiscal distingue l'UE d'un pays isolé", () => {
    expect(espaceTva("FR")).toBe("UE");
    expect(espaceTva("DE")).toBe("UE");
    expect(espaceTva("SN")).toBe("UEMOA");
    expect(espaceTva("CN")).not.toBe(espaceTva("FR"));
    // Dossier français : l'Allemagne est intracommunautaire, la Chine importée.
    expect(regimeTvaTiers({ country: "DE" }, "FR")).toBe("intracommunautaire");
    expect(regimeTvaTiers({ country: "CN" }, "FR")).toBe("import");
    expect(regimeTvaTiers({ country: "FR" }, "FR")).toBe("national");
  });

  it("le contrôle des achats étrangers suit le pays du dossier", () => {
    const tiers = [
      { id: "t-tg", name: "Lomé Négoce", country: "TG" },
      { id: "t-sn", name: "Dakar Fournitures", country: "SN" },
    ];
    const achat = entry("AC-20", [{ accountId: "601", debit: 800_000, thirdPartyId: "t-tg" }]);
    expect(achatsEtrangersSansAutoliquidation([achat], tiers)).toEqual([]); // dossier TG
    const depuisDakar = achatsEtrangersSansAutoliquidation([achat], tiers, "SN");
    expect(depuisDakar).toHaveLength(1);
    expect(depuisDakar[0]).toMatchObject({ tiersNom: "Lomé Négoce", paysNom: "Togo", regime: "intracommunautaire" });

    const control = ventilateVat([achat], [], { tiers, paysDossier: "SN" }).controls.find((c) => c.id === "achatsEtrangers")!;
    expect(control.level).toBe("warning");
    expect(control.detail).toContain("Lomé Négoce");
  });

  it("changer le pays du dossier est tracé et compte les tiers devenus étrangers", async () => {
    resetDB();
    seedDatabase();
    const companyId = getDB().companies[0].id;
    addThirdParty(companyId, { name: "Fournisseur Togolais", type: "supplier", country: "TG" });
    await sleep();
    expect(getDB().companies[0].country).toBeUndefined();

    const r = setCompanyCountry(companyId, "sn");
    expect(r.ok).toBe(true);
    await sleep();
    expect(getDB().companies[0].country).toBe("SN");
    const trace = getDB().auditLogs.filter((a) => a.action === "COMPANY_PAYS").at(-1)!;
    expect(trace.after).toContain("Togo → Sénégal");
    expect(trace.after).toContain("tiers désormais étrangers");

    // Un pays hors catalogue est refusé, sans rien changer.
    const bad = setCompanyCountry(companyId, "ZZ");
    expect(bad.ok).toBe(false);
    expect(bad.error).toContain("catalogue");
    await sleep();
    expect(getDB().companies[0].country).toBe("SN");
  });
});
