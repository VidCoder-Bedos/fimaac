import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Adaptateur préparatoire isolé du prototype local. Il n'ouvre aucune route et
 * ne donne pas accès aux pages existantes. Aucun compte local de secours.
 * La session Supabase reste uniquement en mémoire de l'instance.
 */
export function creerAuthSupabase(url: string, clePublique: string, transport?: typeof fetch) {
  let endpoint: URL;
  try { endpoint = new URL(url); } catch { throw new Error("Configuration Supabase invalide."); }
  if (endpoint.protocol !== "https:" || !/^[a-z0-9]+\.supabase\.co$/.test(endpoint.hostname)
    || endpoint.port || endpoint.username || endpoint.password || endpoint.search || endpoint.hash
    || !["", "/"].includes(endpoint.pathname)
    || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(clePublique)) {
    throw new Error("Configuration Supabase invalide.");
  }
  const client: SupabaseClient = createClient(endpoint.origin, clePublique, {
    auth: { persistSession: false, autoRefreshToken: true, detectSessionInUrl: false },
    ...(transport ? { global: { fetch: transport } } : {}),
  });

  let autorise = false;
  let generation = 0;
  let connexionEnCours = false;
  return {
    async connecter(email: string, motDePasse: string): Promise<boolean> {
      if (connexionEnCours) return false;
      connexionEnCours = true;
      autorise = false;
      const tentative = ++generation;
      try {
        const { data, error } = await client.auth.signInWithPassword({ email: email.trim(), password: motDePasse });
        autorise = tentative === generation && !error && !!data.user && !!data.session;
        return autorise;
      } catch { return false; }
      finally { connexionEnCours = false; }
    },
    async utilisateur(): Promise<{ id: string; email: string | null } | null> {
      if (!autorise) return null;
      const courant = generation;
      try {
        // getUser vérifie le jeton auprès d'Auth ; ne pas se fier à une session locale.
        const { data, error } = await client.auth.getUser();
        if (courant !== generation || !autorise || error || !data.user) return null;
        return { id: data.user.id, email: data.user.email ?? null };
      } catch { return null; }
    },
    async deconnecter(): Promise<boolean> {
      autorise = false;
      generation++;
      try { const { error } = await client.auth.signOut(); return !error; }
      catch { return false; }
    },
  };
}
