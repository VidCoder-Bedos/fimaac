import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import { loadEnv } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import { configurerApercuCloud } from "./backend/supabase/previewConfig";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  configurerApercuCloud(process.env);
  const cloud = loadEnv(mode, process.cwd(), "VITE_").VITE_FIMAAC_MODE === "supabase";
  return {
  plugins: [react(), tailwindcss(), {
    name: "polices-locales-mode-supabase",
    transformIndexHtml(html) {
      return cloud ? html.replace(/<link\b(?=[^>]*\bhref="https:\/\/fonts\.(?:googleapis|gstatic)\.com)[^>]*>\s*/g, "") : html;
    },
  }, viteSingleFile()],
  // Arena previews use a proxied host rather than localhost.
  server: { allowedHosts: [".e2b.app"] },
  /**
   * P192 — un test qui échoue au hasard n'apprend rien.
   *
   * Le défaut par défaut de Vitest est 5 s par test. Sur un runner partagé, un
   * test qui lit 180 fichiers ou lance un script Node peut dépasser ce délai
   * sans être faux : mesuré deux fois (P189, P191), `verify` est passé rouge en
   * CI puis vert à la relance, sans qu'une ligne change. Le délai est donc porté
   * à 20 s — assez pour un runner lent, trop court pour masquer une vraie
   * boucle infinie.
   */
  test: {
    testTimeout: 20_000,
    hookTimeout: 20_000,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  };
});
