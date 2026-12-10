import { describe, expect, it } from "vitest";
import { etapesAgentComptable } from "../agentComptable";
import { seedDatabase } from "../seed";
import type { DocumentItem, User } from "../types";

const user = (role: User["role"], companyId: string): User => ({ id: "u", role, userType: "client", companyId, organizationId: null, active: true } as User);

describe("suivi comptable du dossier", () => {
  it("limite les résultats au dossier accessible et ne modifie pas les données", () => {
    const db = seedDatabase();
    const id = db.companies[0].id;
    const docs = [
      { id: "1", companyId: id, docStatus: "non_classe", status: "uploaded", folder: null, extraction: null },
      { id: "2", companyId: "autre", docStatus: "non_classe", status: "uploaded", folder: null, extraction: null },
      { id: "3", companyId: id, docStatus: "archive", status: "archived", folder: null, extraction: null },
    ] as DocumentItem[];
    db.documents = docs;
    const avant = JSON.stringify(db);
    const result = etapesAgentComptable(db, user("client_accountant", id), id);
    expect(result.find((x) => x.id === "classement")?.nombre).toBe(1);
    expect(result.find((x) => x.id === "lecture")?.nombre).toBe(1);
    expect(result.some((x) => x.id === "fiscalite")).toBe(false);
    expect(JSON.stringify(db)).toBe(avant);
    expect(etapesAgentComptable(db, user("client_accountant", id), "autre")).toEqual([]);
    expect(etapesAgentComptable(db, null, id)).toEqual([]);
  });

  it("respecte les droits et distingue transactions non rapprochées et impayés", () => {
    const db = seedDatabase();
    const id = db.companies[0].id;
    const onlyDocs = etapesAgentComptable(db, user("client_user", id), id);
    expect(onlyDocs.map((x) => x.id)).toEqual(["classement", "lecture"]);
    const admin = { ...user("super_admin", id), userType: "admin" as const };
    const result = etapesAgentComptable(db, admin, id);
    expect(result.find((x) => x.id === "reglements")?.detail).toContain("pas nécessairement impayées");
    expect(result.find((x) => x.id === "fiscalite")?.detail).toContain("ne détecte pas les déclarations manquantes");
  });
});
