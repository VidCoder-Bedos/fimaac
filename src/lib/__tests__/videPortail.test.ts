/**
 * P121 — Le portail client dit la vérité, y compris quand il n'a rien à montrer.
 *
 * Défauts mesurés avant ce lot :
 *   · six vides à un ou deux mots (« Aucune entreprise associée » ×4, « Aucun
 *     document », « Aucune demande en attente », « Aucune demande ») ;
 *   · **l'écran Factures ne lisait jamais `db.invoices`** : il affichait l'état
 *     vide inconditionnellement, alors que le magasin contient une facture.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  raisonSansEntreprisePortail,
  raisonVideDemandesCabinet,
  raisonVideDocumentsPortail,
  raisonVideFactures,
  raisonVideMesDemandes,
} from "../videPortail";
import { seedDatabase } from "../seed";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

describe("P121 > le compte portail sans dossier", () => {
  it("nomme la cause (le rattachement appartient au cabinet) et n'invente pas de geste", () => {
    const r = raisonSansEntreprisePortail();
    expect(r.titre).toBe("Compte portail non rattaché");
    expect(r.description).toContain("c'est le cabinet qui le relie");
    expect(r.description).toContain("Demandez-lui le rattachement");
    expect(r.geste).toBeNull();
  });
});

describe("P121 > les documents déposés par le client", () => {
  it("le vide renvoie à la zone de dépôt, pas à un écran lointain", () => {
    const r = raisonVideDocumentsPortail();
    expect(r.titre).toBe("Aucun document déposé");
    expect(r.description).toContain("zone ci-dessus");
    expect(r.description).toContain("PDF");
    expect(r.geste).toBe("Téléverser");
  });
});

describe("P121 > les deux demandes ne disent pas la même chose", () => {
  it("celles du cabinet n'ont pas de geste côté client", () => {
    const r = raisonVideDemandesCabinet();
    expect(r.titre).toBe("Votre cabinet ne vous a rien demandé");
    expect(r.geste).toBeNull();
    expect(r.description).toContain("Fournir");
  });

  it("celles du client en ont un, et la phrase explique ce qu'est une demande", () => {
    const r = raisonVideMesDemandes();
    expect(r.titre).toBe("Aucune demande");
    expect(r.geste).toBe("Nouvelle demande");
    expect(r.description).toContain("formalité");
    expect(r.description).toContain("messages");
  });

  it("les deux titres diffèrent : ce n'est pas le même vide", () => {
    expect(raisonVideDemandesCabinet().titre).not.toBe(raisonVideMesDemandes().titre);
  });
});

describe("P121 > une facture en brouillon n'est pas une facture émise", () => {
  it("sans émission, le brouillon est compté et nommé", () => {
    const r = raisonVideFactures(0, 1)!;
    expect(r.titre).toBe("Aucune facture émise");
    expect(r.description).toContain("1 facture(s) en brouillon");
    expect(r.description).toContain("n'apparaît ici qu'une fois émis");
    expect(r.geste).toBeNull();
  });

  it("sans rien du tout, la phrase reste vraie et sobre", () => {
    const r = raisonVideFactures(0, 0)!;
    expect(r.description).toBe("Le cabinet n'a pas encore émis de facture d'honoraires pour ce dossier.");
  });

  it("des factures émises ne produisent aucune raison (la liste parle)", () => {
    expect(raisonVideFactures(2, 3)).toBeNull();
  });
});

describe("P121 > l'écran Factures lit enfin les factures", () => {
  const source = lire("src/pages/Portal.tsx");

  it("les factures sont lues et filtrées par organisation", () => {
    expect(source).toContain("const factures = db.invoices.filter((i) => i.organizationId === company?.organizationId);");
    expect(source).toContain('const emises = factures.filter((i) => i.status !== "draft")');
  });

  it("les brouillons sont comptés à part et exclus de la liste", () => {
    expect(source).toContain("const brouillons = factures.length - emises.length;");
    // P196 — le vide des factures se demande dans la langue du dossier.
    expect(source).toContain("raisonVideFactures(emises.length, brouillons, langue)");
  });

  it("le titre d'une facture émise porte son numéro, son plan, son montant et son statut", () => {
    expect(source).toContain("{f.number} · {f.plan}");
    expect(source).toContain("{fcfa(f.amount)}");
    // P196 — les étiquettes de statut sont des clés, pas des mots : l'anglais
    // lit « Paid », « Overdue », « Draft ».
    expect(source).toContain('const LIBELLE_FACTURE: Record<string, Cle> = { paid: "portail.payee", overdue: "portail.enRetard", draft: "portail.brouillon" };');
  });

  it("sur la démo, la facture existante est un brouillon : elle ne s'affiche pas au client, et c'est dit", () => {
    const db = seedDatabase();
    expect(db.invoices.length).toBeGreaterThan(0);
    const org = db.organizations.find((o) => o.id === "org-cabinet-demo")!;
    const factures = db.invoices.filter((i) => i.organizationId === org.id);
    const emises = factures.filter((i) => i.status !== "draft");
    expect(emises).toHaveLength(0);
    const r = raisonVideFactures(emises.length, factures.length - emises.length)!;
    expect(r.description).toContain("brouillon");
  });
});

describe("P121 > les vides de l'écran passent par ces fonctions (garde de source)", () => {
  const source = lire("src/pages/Portal.tsx");

  it("les quatre gardes d'entreprise passent par la même raison", () => {
    const usages = source.split("raisonSansEntreprisePortail(").length - 1;
    expect(usages).toBe(4);
    expect(source).not.toContain('title="Aucune entreprise associée"');
    expect(source).not.toContain('title="Aucune entreprise"');
  });

  it("documents, demandes et factures sont pilotés par leur raison", () => {
    expect(source).toContain("const videDocs = raisonVideDocumentsPortail(langue);");
    expect(source).toContain("title={videDocs.titre}");
    expect(source).toContain("action={videDocs.geste ?");
    expect(source).toContain("const videCabinet = raisonVideDemandesCabinet(langue);");
    expect(source).toContain("title={videCabinet.titre}");
    expect(source).toContain("const videMesDemandes = raisonVideMesDemandes(langue);");
    expect(source).toContain("title={videMesDemandes.titre}");
    expect(source).toContain("title={videFactures?.titre");
    expect(source).not.toContain('title="Aucun document"');
    expect(source).not.toContain('title="Aucune demande en attente"');
  });

  it("le geste de « Mes demandes » ouvre l'onglet de création", () => {
    expect(source).toContain('onClick={() => choisirOnglet("new")}');
  });
});
