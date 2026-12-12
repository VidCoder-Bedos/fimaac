import { describe, expect, it } from "vitest";
import { configurerApercuCloud } from "../../../backend/supabase/previewConfig";

describe("Configuration de l'aperçu cloud", () => {
  it("ne modifie ni la production ni une autre branche", () => {
    for (const env of [
      { VERCEL_ENV: "production", VERCEL_GIT_COMMIT_REF: "arena/2d4b47d6-fimaac" },
      { VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: "autre" },
      {},
    ]) {
      const copy = { ...env }; configurerApercuCloud(copy); expect(copy).toEqual(env);
    }
  });
  it("active uniquement l'aperçu de test, sans ouvrir les écritures et sans clé secrète", () => {
    const env: NodeJS.ProcessEnv = { VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: "arena/2d4b47d6-fimaac" };
    configurerApercuCloud(env);
    expect(env.VITE_FIMAAC_MODE).toBe("supabase");
    expect(env.VITE_SUPABASE_URL).toBe("https://lzrpxldcxtsxolwpfwxc.supabase.co");
    expect(env.VITE_SUPABASE_PUBLISHABLE_KEY).toMatch(/^sb_publishable_/);
    expect(env.VITE_SUPABASE_EMAIL_REDIRECT_URL).toBeUndefined();
    expect(env.VITE_SUPABASE_DOSSIERS_WRITE).toBeUndefined();
    expect(env.VITE_SUPABASE_BROUILLONS_WRITE).toBeUndefined();
    expect(env.VITE_SUPABASE_JOURNAUX_WRITE).toBeUndefined();
    expect(env.VITE_SUPABASE_EXPORT_CONSULTATIF).toBeUndefined();
    expect(env.VITE_SUPABASE_BALANCE_READ).toBeUndefined();
    expect(env.VITE_SUPABASE_COMPTES_TEST).toBeUndefined();
    expect(env.VITE_SUPABASE_VALIDATION_TEST).toBeUndefined();
    expect(env.VITE_SUPABASE_PERIODES_TEST).toBeUndefined();
    expect(env.VITE_SUPABASE_ECRITURES_TEST).toBeUndefined();
    expect(env.VITE_SUPABASE_CONTREPASSATION_TEST).toBeUndefined();
    expect(JSON.stringify(env)).not.toMatch(/sb_secret_|service_role/);
  });
  it("respecte une configuration explicite", () => {
    const env: NodeJS.ProcessEnv = { VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: "arena/2d4b47d6-fimaac", VITE_FIMAAC_MODE: "local", VITE_SUPABASE_EMAIL_REDIRECT_URL: "" };
    configurerApercuCloud(env); expect(env.VITE_FIMAAC_MODE).toBe("local"); expect(env.VITE_SUPABASE_EMAIL_REDIRECT_URL).toBe("");
  });
});
