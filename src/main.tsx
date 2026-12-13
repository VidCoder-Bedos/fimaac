import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { retirerLienAuthEnModeLocal } from "./lib/lienAuthModeLocal";

async function demarrer() {
  const mode = import.meta.env.VITE_FIMAAC_MODE;
  // Ne jamais charger le store et les comptes locaux en mode Supabase.
  if (mode && mode !== "local" && mode !== "supabase") {
    createRoot(document.getElementById("root")!).render(<p role="alert">Configuration du mode invalide.</p>);
    return;
  }
  // Éviter de démarrer le store local sur un lien destiné à Supabase.
  if (mode !== "supabase" && retirerLienAuthEnModeLocal(window.location, window.history)) {
    createRoot(document.getElementById("root")!).render(<main role="alert"><h1>Lien de connexion indisponible</h1><p>Cette version locale ne peut pas utiliser ce lien. Fermez cette page et demandez un nouveau lien lorsque l’accès cloud sera disponible.</p></main>);
    return;
  }
  const App = mode === "supabase"
    ? (await import("../backend/supabase/client/CloudApp")).default
    : (await import("./StockageLocalGate")).default;
  createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
}
void demarrer();
