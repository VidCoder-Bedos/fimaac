import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { CATALOGUE, type Cle } from "../i18n";
import { texteMotifAudit } from "../texteAuditChaine";
import { sealLog, verifyAuditChain } from "../auditChain";
import { getDB } from "../store";

const state = vi.hoisted(() => ({ result: null as unknown, calls: 0 }));
vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  return { ...actual, useState: (initial: unknown) => {
    if (state.result && ++state.calls === 2 && initial === null) return [state.result, () => {}];
    return actual.useState(initial);
  } };
});
vi.mock("../../components/Layout", () => ({ Page: ({ children }: { children: ReactNode }) => children }));
import { AdminAudit } from "../../pages/AdminPages";

const src = readFileSync(resolve(__dirname, "../../pages/AdminPages.tsx"), "utf8");
const keys = Object.keys(CATALOGUE.fr).filter((k) => k.startsWith("adminAudit.")) as Cle[];

describe("P220 > journal d'audit bilingue", () => {
  it("couvre le catalogue, les paramètres et la vérification existante", () => {
    expect(keys).toHaveLength(16);
    for (const key of keys) {
      expect(src).toContain(`"${key}"`);
      const params = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
      expect(params(CATALOGUE.en[key]), key).toEqual(params(CATALOGUE.fr[key]));
      expect(CATALOGUE.en[key].trim()).toBeTruthy();
    }
    expect(src).toContain('setVerif(verifyAuditChain(db.auditLogs))');
    expect(src).toContain('libelleActionAudit(l.action, langue), libelleActionAudit(l.action)');
  });
  it("traduit les motifs réels sans modifier le contrôle ni les motifs inconnus", () => {
    const db = getDB(); const base = sealLog(db.auditLogs[0], null);
    const cas = [
      [{ ...base, seq: 12 }, "unexpected sequence number (12 instead of 0)"],
      [{ ...base, prevHash: "invalid" }, "previous link does not match"],
      [{ ...base, after: "contenu modifié" }, "hash differs from content"],
    ] as const;
    for (const [log, fragment] of cas) {
      const result = verifyAuditChain([log]);
      expect(result.ok).toBe(false); expect(result.brokenAt).toBe(1);
      expect(texteMotifAudit(result.reason, "en")).toContain(fragment);
      expect(texteMotifAudit(result.reason)).toBe(result.reason);
    }
    expect(texteMotifAudit("motif externe", "en")).toBe("motif externe");
    expect(texteMotifAudit(null, "en")).toBeNull();
  });
  it("rend les états de chaîne et la recherche en deux langues sans écrire", () => {
    const db = getDB(), langue = db.preferences.langue;
    const before = JSON.stringify(db.auditLogs);
    try {
      db.preferences.langue = "en";
      state.result = null;
      const en = renderToStaticMarkup(createElement(AdminAudit));
      expect(en).toContain('aria-label="Audit log"'); expect(en).toContain('aria-label="Search for an action"');
      expect(en).toContain("Verify integrity"); expect(en).toContain("does not prevent it");
      const base = sealLog(db.auditLogs[0], null);
      state.result = verifyAuditChain([{ ...base, seq: 12 }]); state.calls = 0;
      expect(renderToStaticMarkup(createElement(AdminAudit))).toContain("Break at entry 1: unexpected sequence number (12 instead of 0)");
      state.result = { ...verifyAuditChain([base]), unsealed: 3 }; state.calls = 0;
      const intact = renderToStaticMarkup(createElement(AdminAudit));
      expect(intact).toContain("Chain intact: 1 sealed entries verified"); expect(intact).toContain("3 predating sealing");
      state.result = null; db.preferences.langue = "fr";
      expect(renderToStaticMarkup(createElement(AdminAudit))).toContain("Journal d&#x27;audit");
      expect(JSON.stringify(db.auditLogs)).toBe(before);
    } finally { db.preferences.langue = langue; state.result = null; }
  });
});
