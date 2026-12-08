/**
 * P199 — Les libellés de données parlent la langue du dossier.
 *
 * P196–P198 avaient traduit les mots **écrits dans les écrans**. Restaient les
 * mots que les écrans ne portent pas : les **statuts** et les **rôles**.
 *
 * Défaut mesuré : `ui.tsx` gardait une table unique code → couleur → libellé
 * français, lue par `StatusBadge` dans six écrans. Traduire un écran ne
 * pouvait donc rien y changer : le badge disait « Validée » au milieu d'un
 * écran anglais. Même chose pour `ROLE_LABELS` (13 rôles) et pour les six états
 * d'une demande client (`clientCatalog`).
 *
 * La couleur reste une présentation (`ui.tsx`, `clientCatalog`) ; le mot devient
 * une donnée traduite (`libellesStatut.ts`, `permissions.ts`, `clientCatalog`).
 * Un code inconnu s'affiche **tel qu'il est enregistré**, jamais un badge vide.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { libelleStatut } from "../libellesStatut";
import { libelleRole } from "../permissions";
import { STATUS_TONES, libelleStatutDemande } from "../clientCatalog";
import type { UserRole } from "../types";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");
const sansCommentaires = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

/** Les 25 codes de la table, écrits une fois : c'est la garde, pas le produit. */
const CODES = [
  "draft", "in_review", "validated", "rejected", "cancelled", "pending", "in_progress",
  "ready", "submitted", "paid", "overdue", "not_applicable", "todo", "done", "review",
  "open", "closed", "answered", "trialing", "active", "past_due", "uploaded", "processing",
  "extracted", "archived",
];

describe("P199 > un statut se dit dans la langue du dossier", () => {
  it("le français reste le défaut", () => {
    expect(libelleStatut("validated")).toBe("Validée");
    expect(libelleStatut("draft", "fr")).toBe("Brouillon");
    expect(libelleStatut("not_applicable")).toBe("N/A");
  });

  it("l'anglais dit ses mots, pas les nôtres", () => {
    expect(libelleStatut("validated", "en")).toBe("Validated");
    expect(libelleStatut("submitted", "en")).toBe("Filed");
    expect(libelleStatut("past_due", "en")).toBe("Past due");
  });

  it("un code inconnu s'affiche tel qu'il est enregistré, dans les deux langues", () => {
    expect(libelleStatut("en_attente_de_piece")).toBe("en_attente_de_piece");
    expect(libelleStatut("en_attente_de_piece", "en")).toBe("en_attente_de_piece");
  });

  it("chaque code a deux libellés non vides, et l'anglais n'est pas du français", () => {
    const marquesFrancaises = /[éèêëàâçùûôîïœ]|\b(d'|l'|une|des|du|aux?|d'un|d'une)\b/i;
    for (const code of CODES) {
      expect(libelleStatut(code, "fr").trim(), code).not.toBe("");
      expect(libelleStatut(code, "en").trim(), code).not.toBe("");
      expect(libelleStatut(code, "en"), `${code} : anglais en français`).not.toMatch(marquesFrancaises);
    }
  });

  it("la couleur et le libellé parlent des mêmes codes (deux tables, une liste)", () => {
    const ui = sansCommentaires(lire("src/components/ui.tsx"));
    const bloc = ui.slice(ui.indexOf("const STATUS_TONES"), ui.indexOf("};", ui.indexOf("const STATUS_TONES")));
    const couleurs = [...bloc.matchAll(/^ {2}([a-z_]+): "/gm)].map((m) => m[1]);
    expect(couleurs.sort()).toEqual([...CODES].sort());
    const libelles = [...sansCommentaires(lire("src/lib/libellesStatut.ts")).matchAll(/^ {2}([a-z_]+): \{ fr: /gm)].map((m) => m[1]);
    expect(libelles.sort()).toEqual([...CODES].sort());
  });

  it("`ui.tsx` ne garde plus aucun mot français", () => {
    const restes = [...sansCommentaires(lire("src/components/ui.tsx")).matchAll(/[À-ÿ]/g)].length;
    expect(restes).toBe(0);
    // Et le badge passe bien la langue reçue.
    expect(lire("src/components/ui.tsx")).toContain("export function StatusBadge({ status, langue = \"fr\" }");
  });

  it("les écrans traduits passent leur langue au badge", () => {
    expect(lire("src/pages/Missions.tsx")).toContain("<StatusBadge status={m.status} langue={langue} />");
    expect(lire("src/pages/Settings.tsx")).toContain('<StatusBadge status={sub?.status || "active"} langue={langue} />');
  });
});

describe("P199 > un rôle se dit dans la langue du dossier", () => {
  const ROLES: UserRole[] = [
    "super_admin", "cabinet_admin", "partner", "director", "manager", "accountant",
    "tax_specialist", "payroll_manager", "assistant", "auditor",
    "client_admin", "client_accountant", "client_user",
  ];

  it("les treize rôles ont deux libellés, non vides", () => {
    for (const role of ROLES) {
      expect(libelleRole(role, "fr").trim(), role).not.toBe("");
      expect(libelleRole(role, "en").trim(), role).not.toBe("");
    }
    expect(libelleRole("cabinet_admin")).toBe("Administrateur cabinet");
    expect(libelleRole("cabinet_admin", "en")).toBe("Firm administrator");
    expect(libelleRole("manager", "en")).toBe("Engagement manager");
  });

  it("la table française n'est plus exportée : le libellé se lit par la fonction", () => {
    expect(lire("src/lib/permissions.ts")).toContain("const ROLE_LABELS: Record<UserRole, string> = {");
    expect(lire("src/lib/permissions.ts")).toContain("export function libelleRole(");
    expect(lire("src/lib/permissions.ts")).not.toContain("export const ROLE_LABELS");
  });

  it("chaque écran qui affiche un rôle lit la langue du dossier", () => {
    expect(lire("src/pages/Settings.tsx")).toContain("libelleRole(user.role, langue)");
    expect(lire("src/pages/AdminPages.tsx")).toContain("libelleRole(u.role, db.preferences.langue)");
    expect(lire("src/components/AppLayout.tsx")).toContain('libelleRole(user?.role || "assistant", db.preferences.langue)');
  });
});

describe("P199 > une demande client se dit dans la langue du dossier", () => {
  it("six états, deux langues, jamais un badge vide", () => {
    expect(libelleStatutDemande("soumise")).toBe("Soumise");
    expect(libelleStatutDemande("soumise", "en")).toBe("Submitted");
    expect(libelleStatutDemande("livree", "en")).toBe("Delivered");
    expect(libelleStatutDemande("etat_inconnu", "en")).toBe("etat_inconnu");
    expect(Object.keys(STATUS_TONES).sort()).toEqual(
      ["archivee", "en_traitement", "livree", "prise_en_charge", "rejetee", "soumise"].sort(),
    );
  });

  it("le portail et les demandes lisent la fonction, plus la table", () => {
    for (const page of ["src/pages/Portal.tsx", "src/pages/Requests.tsx"]) {
      const src = lire(page);
      expect(src, page).toContain("libelleStatutDemande(");
      expect(src, page).not.toMatch(/\bSTATUS_LABELS\[/);
    }
  });
});
