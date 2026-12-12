import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";

async function demarrer() {
  const mode = import.meta.env.VITE_FIMAAC_MODE;
  // Ne jamais charger le store et les comptes locaux en mode Supabase.
  if (mode && mode !== "local" && mode !== "supabase") {
    createRoot(document.getElementById("root")!).render(<p role="alert">Configuration du mode invalide.</p>);
    return;
  }
  const App = mode === "supabase"
    ? (await import("../backend/supabase/client/CloudApp")).default
    : (await import("./StockageLocalGate")).default;
  createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
}
void demarrer();
