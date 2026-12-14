import { afterEach, describe, expect, it, vi } from "vitest";
import { creerAuthSupabase as creerAuthSupabaseBrut, urlConfirmationPermise } from "../../../backend/supabase/client/auth";

const endpoint = "https://testprojet.supabase.co";
const cle = "sb_publishable_test_key";
const jwt = () => [
  Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url"),
  Buffer.from(JSON.stringify({ sub: "user-test", exp: Math.floor(Date.now() / 1000) + 3600, session_id: "s" })).toString("base64url"),
  "test",
].join(".");
const user = { id: "user-test", email: "test@example.invalid", aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" };

// Les tests métier ci-dessous simulent explicitement un compte sans facteur ;
// les scénarios MFA utilisent l'adaptateur brut et ses réponses dédiées.
function creerAuthSupabase(url: string, key: string, transport?: typeof fetch) {
  let listeEnCours = false;
  const simulation: typeof fetch | undefined = transport && (async (input, init) => {
    if (listeEnCours && new URL(String(input)).pathname === "/auth/v1/user")
      return new Response(JSON.stringify({ ...user, factors: [] }), { status: 200, headers: { "content-type": "application/json" } });
    return transport(input, init);
  });
  const auth = creerAuthSupabaseBrut(url, key, simulation);
  return { ...auth, async connecter(email: string, password: string) {
    const ok = await auth.connecter(email, password);
    if (!ok) return false;
    listeEnCours = true;
    try { const verification = await auth.preparerSecondFacteur(); return verification.ok && verification.facteurs.length === 0; }
    finally { listeEnCours = false; }
  } };
}

afterEach(() => { vi.unstubAllGlobals(); });

describe("Adaptateur Auth Supabase isolé", () => {
  it("refuse les hôtes non fiables, clés secrètes et configurations incorrectes", () => {
    for (const [url, key] of [
      ["http://testprojet.supabase.co", cle], ["https://testprojet.supabase.co.attacker.example", cle],
      ["https://testprojet.supabase.co/path", cle], [endpoint, "sb_secret_ne_pas_exposer"], [endpoint, ""],
    ]) expect(() => creerAuthSupabase(url, key)).toThrow("Configuration Supabase invalide");
  });
  it("utilise Auth distant sans persister de jeton dans le navigateur", async () => {
    const store = { getItem: vi.fn(), setItem: vi.fn(), removeItem: vi.fn() };
    vi.stubGlobal("localStorage", store);
    const calls: string[] = [];
    const transport: typeof fetch = async (input) => {
      const url = String(input); calls.push(url);
      if (url.includes("/token")) return new Response(JSON.stringify({ access_token: jwt(), token_type: "bearer", expires_in: 3600, refresh_token: "refresh-test", user }), { status: 200, headers: { "content-type": "application/json" } });
      if (url.includes("/user")) return new Response(JSON.stringify(user), { status: 200, headers: { "content-type": "application/json" } });
      if (url.includes("/logout")) return new Response(null, { status: 204 });
      return new Response("Not found", { status: 404 });
    };
    const auth = creerAuthSupabase(endpoint, cle, transport);
    expect(await auth.connecter(" test@example.invalid ", "mot-de-passe-test")).toBe(true);
    expect(await auth.utilisateur()).toEqual({ id: "user-test", email: "test@example.invalid" });
    expect(await auth.deconnecter()).toBe(true);
    expect(await auth.utilisateur()).toBeNull();
    expect(calls.some((url) => url.startsWith(endpoint + "/auth/v1/token"))).toBe(true);
    expect(calls.some((url) => url.startsWith(endpoint + "/auth/v1/user"))).toBe(true);
    expect(store.setItem).not.toHaveBeenCalled();
  });
  it("ne donne pas accès à un compte MFA sans second facteur vérifié", async () => {
    const mfaUser = { ...user, factors: [{ id: "factor-test", factor_type: "totp", status: "verified", created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z" }] };
    const transport: typeof fetch = async (input) => {
      if (String(input).includes("/token")) return new Response(JSON.stringify({ access_token: jwt(), token_type: "bearer", expires_in: 3600, refresh_token: "refresh-test", user: mfaUser }), { status: 200, headers: { "content-type": "application/json" } });
      if (String(input).includes("/user")) return new Response(JSON.stringify(mfaUser), { status: 200, headers: { "content-type": "application/json" } });
      return new Response(null, { status: 204 });
    };
    const auth = creerAuthSupabaseBrut(endpoint, cle, transport);
    expect(await auth.connecter("test@example.invalid", "test")).toBe(true);
    expect(await auth.utilisateur()).toBeNull();
    expect(await auth.dossiers()).toEqual({ ok: false });
    await auth.deconnecter();
  });
  it("exige le code TOTP et une session AAL2 avant de charger les données", async () => {
    const factorId = "33333333-3333-4333-8333-333333333333";
    const factor = { id: factorId, factor_type: "totp", status: "verified", friendly_name: "Téléphone", created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z" };
    const mfaUser = { ...user, factors: [factor] };
    const token = (aal: string) => [Buffer.from('{"alg":"none","typ":"JWT"}').toString("base64url"), Buffer.from(JSON.stringify({ sub: "user-test", exp: Math.floor(Date.now() / 1000) + 3600, session_id: "s", aal })).toString("base64url"), "test"].join(".");
    let verifyCalls = 0;
    const transport: typeof fetch = async (input, init) => {
      const url = String(input);
      const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });
      if (url.includes("/token")) return json({ access_token: token("aal1"), token_type: "bearer", expires_in: 3600, refresh_token: "refresh-test", user: mfaUser });
      if (url.includes("/user")) return json(mfaUser);
      if (url.endsWith("/challenge")) return json({ id: "challenge-test", type: "totp", expires_at: Math.floor(Date.now() / 1000) + 60 });
      if (url.endsWith("/verify")) {
        verifyCalls++;
        expect(JSON.parse(String(init?.body)).challenge_id).toBe("challenge-test");
        if (verifyCalls === 1) return json({ message: "Code incorrect" }, 400);
        return json({ access_token: token("aal2"), token_type: "bearer", expires_in: 3600, refresh_token: "refresh-test-2", user: mfaUser });
      }
      if (url.includes("/logout")) return new Response(null, { status: 204 });
      return json([]);
    };
    const auth = creerAuthSupabaseBrut(endpoint, cle, transport);
    expect(await auth.connecter("test@example.invalid", "test")).toBe(true);
    expect(await auth.preparerSecondFacteur()).toEqual({ ok: true, facteurs: [{ id: factorId, nom: "Téléphone" }] });
    expect(await auth.dossiers()).toEqual({ ok: false });
    expect(await auth.confirmerSecondFacteur("autre", "123456")).toBe(false);
    expect(await auth.confirmerSecondFacteur(factorId, "12")).toBe(false);
    expect(await auth.confirmerSecondFacteur(factorId, "000000")).toBe(false);
    expect(await auth.dossiers()).toEqual({ ok: false });
    expect(await auth.confirmerSecondFacteur(factorId, "123456")).toBe(true);
    expect(await auth.utilisateur()).toEqual({ id: "user-test", email: "test@example.invalid" });
    expect(await auth.dossiers()).toEqual({ ok: true, organisations: [], entreprises: [], organisationsSuivante: false, entreprisesSuivante: false });
    await auth.deconnecter();
    expect(await auth.confirmerSecondFacteur(factorId, "123456")).toBe(false);
  });
  it("enrôle un TOTP seulement après confirmation et n'expose plus la clé", async () => {
    const factorId = "33333333-3333-4333-8333-333333333333";
    const secret = "ABCDEFGHIJKLMNOP";
    const factor = { id: factorId, factor_type: "totp", status: "verified", friendly_name: "Test", created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z" };
    const token = (aal: string) => [Buffer.from('{"alg":"none","typ":"JWT"}').toString("base64url"), Buffer.from(JSON.stringify({ sub: "user-test", exp: Math.floor(Date.now() / 1000) + 3600, session_id: "s", aal })).toString("base64url"), "test"].join(".");
    let verified = false; let removed = false;
    const transport: typeof fetch = async (input, init) => {
      const url = String(input); const method = init?.method || "GET";
      const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });
      if (url.includes("/token")) return json({ access_token: token("aal1"), token_type: "bearer", expires_in: 3600, refresh_token: "refresh-test", user });
      if (url.includes("/user")) return json({ ...user, factors: verified ? [factor] : [] });
      if (url.endsWith("/factors") && method === "POST") return json({ id: factorId, type: "totp", totp: { secret, uri: "otpauth://totp/test", qr_code: "" } });
      if (url.endsWith("/challenge")) return json({ id: "challenge-test", type: "totp", expires_at: Math.floor(Date.now()/1000)+60 });
      if (url.endsWith("/verify")) {
        if (JSON.parse(String(init?.body)).code !== "123456") return json({ message: "Code incorrect" }, 400);
        verified = true; return json({ access_token: token("aal2"), token_type: "bearer", expires_in: 3600, refresh_token: "refresh-test-2", user: { ...user, factors: [factor] } });
      }
      if (url.endsWith('/' + factorId) && method === "DELETE") { removed = true; return json({ id: factorId }); }
      if (url.includes("/logout")) return new Response(null, { status: 204 });
      return json([]);
    };
    const auth = creerAuthSupabase(endpoint, cle, transport);
    expect(await auth.inscrireTotp()).toEqual({ ok: false });
    expect(await auth.connecter("test@example.invalid", "test")).toBe(true);
    expect(await auth.inscrireTotp()).toEqual({ ok: true, secret });
    expect(await auth.inscrireTotp()).toEqual({ ok: false });
    expect(await auth.annulerInscriptionTotp()).toBe(true);
    expect(removed).toBe(true);
    expect(await auth.inscrireTotp()).toEqual({ ok: true, secret });
    expect(await auth.confirmerInscriptionTotp("000000")).toBe("incorrect");
    expect(await auth.confirmerInscriptionTotp("123456")).toBe("ok");
    expect(await auth.inscrireTotp()).toEqual({ ok: false });
    expect(await auth.annulerInscriptionTotp()).toBe(false);
    await auth.deconnecter();
    expect(await auth.confirmerInscriptionTotp("123456")).toBe("incorrect");
  });
  it("ferme la session si l'activation du second facteur est incertaine", async () => {
    const facteur = "33333333-3333-4333-8333-333333333333";
    const transport: typeof fetch = async (input, init) => {
      const url = String(input);
      const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });
      if (url.includes("/token")) return json({ access_token: jwt(), token_type: "bearer", expires_in: 3600, refresh_token: "refresh-test", user });
      if (url.includes("/user")) return json({ ...user, factors: [] });
      if (url.endsWith("/factors") && init?.method === "POST") return json({ id: facteur, type: "totp", totp: { secret: "ABCDEFGHIJKLMNOP", uri: "otpauth://totp/test", qr_code: "" } });
      if (url.endsWith("/challenge")) return json({ id: "challenge-test", type: "totp", expires_at: Math.floor(Date.now()/1000)+60 });
      if (url.endsWith("/verify")) throw new Error("connexion interrompue");
      return json([]);
    };
    const auth = creerAuthSupabase(endpoint, cle, transport);
    expect(await auth.connecter("test@example.invalid", "test")).toBe(true);
    expect(await auth.inscrireTotp()).toEqual({ ok: true, secret: "ABCDEFGHIJKLMNOP" });
    expect(await auth.confirmerInscriptionTotp("123456")).toBe("inconnu");
    expect(await auth.dossiers()).toEqual({ ok: false });
    expect(await auth.inscrireTotp()).toEqual({ ok: false });
  });
  it("lit les dossiers distants et refuse tout accès après déconnexion", async () => {
    const requetes: string[] = [];
    const transport: typeof fetch = async (input) => {
      const url = String(input); requetes.push(url);
      let body: unknown = [];
      if (url.includes("/token")) body = { access_token: jwt(), token_type: "bearer", expires_in: 3600, refresh_token: "refresh-test", user };
      else if (url.includes("fimaac_organizations")) body = [{ id: "o", name: "Cabinet fictif", country_code: "TG" }];
      else if (url.includes("fimaac_companies")) body = [{ id: "c", name: "Entreprise fictive", organization_id: "o", country_code: "TG", currency_code: "XOF" }];
      else if (url.includes("/logout")) return new Response(null, { status: 204 });
      return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
    };
    const auth = creerAuthSupabase(endpoint, cle, transport);
    expect(await auth.dossiers()).toEqual({ ok: false });
    expect(requetes).toHaveLength(0);
    expect(await auth.connecter("test@example.invalid", "test")).toBe(true);
    expect(await auth.dossiers()).toEqual({ ok: true, organisations: [{ id: "o", name: "Cabinet fictif", country_code: "TG" }], entreprises: [{ id: "c", name: "Entreprise fictive", organization_id: "o", country_code: "TG", currency_code: "XOF" }], organisationsSuivante: false, entreprisesSuivante: false });
    expect(await auth.deconnecter()).toBe(true);
    const nb = requetes.length;
    expect(await auth.dossiers()).toEqual({ ok: false });
    expect(requetes).toHaveLength(nb);
  });
  it("ne transforme pas une erreur de base en liste vide", async () => {
    const transport: typeof fetch = async (input) => String(input).includes("/token")
      ? new Response(JSON.stringify({ access_token: jwt(), token_type: "bearer", expires_in: 3600, refresh_token: "refresh-test", user }), { status: 200, headers: { "content-type": "application/json" } })
      : new Response(JSON.stringify({ message: "indisponible" }), { status: 503, headers: { "content-type": "application/json" } });
    const auth = creerAuthSupabase(endpoint, cle, transport);
    expect(await auth.connecter("test@example.invalid", "test")).toBe(true);
    expect(await auth.dossiers()).toEqual({ ok: false });
  });
  it("lit les documents et brouillons uniquement pour une entreprise valide", async () => {
    const company = "11111111-1111-4111-8111-111111111111";
    const requetes: string[] = [];
    const transport: typeof fetch = async (input) => {
      const url = String(input); requetes.push(url);
      if (url.includes("/token")) return new Response(JSON.stringify({ access_token: jwt(), token_type: "bearer", expires_in: 3600, refresh_token: "refresh-test", user }), { status: 200, headers: { "content-type": "application/json" } });
      const data = url.includes("fimaac_documents") ? [{ id: "d", original_name: "test.pdf", size_bytes: 128, created_at: "2026-01-01T00:00:00Z" }] : [{ id: "b", entry_date: "2026-01-01", label: "Facture test" }];
      return new Response(JSON.stringify(data), { status: 200, headers: { "content-type": "application/json" } });
    };
    const auth = creerAuthSupabase(endpoint, cle, transport);
    expect(await auth.documents(company)).toEqual({ ok: false });
    expect(await auth.connecter("test@example.invalid", "test")).toBe(true);
    expect(await auth.documents("bad,or=(x)")).toEqual({ ok: false });
    expect(await auth.documents(company)).toEqual({ ok: true, suivante: false, items: [{ id: "d", original_name: "test.pdf", size_bytes: 128, created_at: "2026-01-01T00:00:00Z" }] });
    expect(await auth.brouillons(company)).toEqual({ ok: true, suivante: false, items: [{ id: "b", entry_date: "2026-01-01", label: "Facture test" }] });
    expect(requetes.filter((url) => url.includes("/rest/v1/")).every((url) => decodeURIComponent(url).includes("company_id=eq." + company))).toBe(true);
  });
  it("pagine les documents et brouillons avec un ordre stable et sans cacher les erreurs", async () => {
    const company = "11111111-1111-4111-8111-111111111111";
    const urls: URL[] = [];
    let erreur = false;
    const transport: typeof fetch = async (input) => {
      const url = new URL(String(input)); urls.push(url);
      if (url.pathname.includes("/token")) return new Response(JSON.stringify({ access_token: jwt(), token_type: "bearer", expires_in: 3600, refresh_token: "refresh-test", user }), { status: 200, headers: { "content-type": "application/json" } });
      if (erreur) return new Response(JSON.stringify({ message: "refus" }), { status: 403, headers: { "content-type": "application/json" } });
      const documents = url.pathname.endsWith("fimaac_documents");
      const count = url.searchParams.get("offset") === "25" ? 1 : 26;
      const data = Array.from({ length: count }, (_, i) => documents
        ? { id: String(i), original_name: "test.pdf", size_bytes: 100, created_at: "2026-01-01" }
        : { id: String(i), entry_date: "2026-01-01", label: "test" });
      return new Response(JSON.stringify(data), { status: 200, headers: { "content-type": "application/json" } });
    };
    const auth = creerAuthSupabase(endpoint, cle, transport);
    expect(await auth.connecter("test@example.invalid", "test")).toBe(true);
    for (const charger of [auth.documents, auth.brouillons]) {
      const first = await charger(company, 0);
      expect(first.ok && first.items.length).toBe(25);
      expect(first.ok && first.suivante).toBe(true);
      const second = await charger(company, 1);
      expect(second.ok && second.items.length).toBe(1);
      expect(second.ok && second.suivante).toBe(false);
      expect(urls.at(-1)!.searchParams.get("offset")).toBe("25");
      expect(urls.at(-1)!.searchParams.get("limit")).toBe("26");
      expect(urls.at(-1)!.searchParams.get("order")).toBe("created_at.desc,id.desc");
      const count = urls.length;
      expect(await charger(company, -1)).toEqual({ ok: false });
      expect(await charger(company, 1.2)).toEqual({ ok: false });
      expect(urls).toHaveLength(count);
    }
    erreur = true;
    expect(await auth.documents(company, 1)).toEqual({ ok: false });
  });
  it("consulte les lignes filtrées sans perdre la précision des montants", async () => {
    const company = "11111111-1111-4111-8111-111111111111";
    const entry = "22222222-2222-4222-8222-222222222222";
    const urls: string[] = [];
    let montant: string | number = "9007199254740993";
    const transport: typeof fetch = async (input) => {
      const url = String(input); urls.push(url);
      if (url.includes("/token")) return new Response(JSON.stringify({ access_token: jwt(), token_type: "bearer", expires_in: 3600, refresh_token: "refresh-test", user }), { status: 200, headers: { "content-type": "application/json" } });
      return new Response(JSON.stringify([{ id: "l", line_number: 1, account_code: "401", direction: "credit", amount_minor: montant }]), { status: 200, headers: { "content-type": "application/json" } });
    };
    const auth = creerAuthSupabase(endpoint, cle, transport);
    expect(await auth.lignesBrouillon(company, entry)).toEqual({ ok: false });
    expect(await auth.connecter("test@example.invalid", "test")).toBe(true);
    expect(await auth.lignesBrouillon(company, "invalide")).toEqual({ ok: false });
    expect(await auth.lignesBrouillon(company, entry)).toEqual({ ok: true, tronque: false, items: [{ id: "l", line_number: 1, account_code: "401", direction: "credit", amount_minor: "9007199254740993" }] });
    const query = new URL(urls.at(-1)!).searchParams;
    expect(query.get("company_id")).toBe("eq." + company);
    expect(query.get("entry_id")).toBe("eq." + entry);
    expect(query.get("select")).toContain("amount_minor::text");
    expect(query.get("limit")).toBe("101");
    montant = 9007199254740992;
    expect(await auth.lignesBrouillon(company, entry)).toEqual({ ok: false });
    await auth.deconnecter();
    expect(await auth.lignesBrouillon(company, entry)).toEqual({ ok: false });
  });
  it("ne présente un contrôle comme équilibré que sur une réponse serveur cohérente", async () => {
    const entry = "22222222-2222-4222-8222-222222222222";
    const appels: Array<{ url: string; body: string | null }> = [];
    let resultat: unknown = [{ line_count: 2, debit_minor: "9007199254740993", credit_minor: "9007199254740993", balanced: true }];
    const transport: typeof fetch = async (input, init) => {
      const url = String(input); appels.push({ url, body: typeof init?.body === "string" ? init.body : null });
      if (url.includes("/token")) return new Response(JSON.stringify({ access_token: jwt(), token_type: "bearer", expires_in: 3600, refresh_token: "refresh-test", user }), { status: 200, headers: { "content-type": "application/json" } });
      return new Response(JSON.stringify(resultat), { status: 200, headers: { "content-type": "application/json" } });
    };
    const auth = creerAuthSupabase(endpoint, cle, transport);
    expect(await auth.verifierBrouillon(entry)).toEqual({ ok: false });
    expect(await auth.connecter("test@example.invalid", "test")).toBe(true);
    expect(await auth.verifierBrouillon("incorrect")).toEqual({ ok: false });
    expect(await auth.verifierBrouillon(entry)).toEqual({ ok: true, line_count: 2, debit_minor: "9007199254740993", credit_minor: "9007199254740993", balanced: true });
    expect(JSON.parse(appels.at(-1)!.body!)).toEqual({ p_entry_id: entry });
    resultat = [{ line_count: 2, debit_minor: "10", credit_minor: "11", balanced: false }];
    expect(await auth.verifierBrouillon(entry)).toMatchObject({ ok: true, balanced: false });
    resultat = [{ line_count: 2, debit_minor: "10", credit_minor: "11", balanced: true }];
    expect(await auth.verifierBrouillon(entry)).toEqual({ ok: false });
    resultat = [];
    expect(await auth.verifierBrouillon(entry)).toEqual({ ok: false });
    resultat = [{ line_count: 2, debit_minor: 10, credit_minor: "10", balanced: true }];
    expect(await auth.verifierBrouillon(entry)).toEqual({ ok: false });
    await auth.deconnecter();
    expect(await auth.verifierBrouillon(entry)).toEqual({ ok: false });
  });
  it("ne réutilise pas la session précédente après une connexion refusée", async () => {
    let tentative = 0;
    const transport: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes("/token")) {
        tentative++;
        if (tentative > 1) return new Response(JSON.stringify({ msg: "invalid" }), { status: 400, headers: { "content-type": "application/json" } });
        return new Response(JSON.stringify({ access_token: jwt(), token_type: "bearer", expires_in: 3600, refresh_token: "refresh-test", user }), { status: 200, headers: { "content-type": "application/json" } });
      }
      return new Response(JSON.stringify(user), { status: 200, headers: { "content-type": "application/json" } });
    };
    const auth = creerAuthSupabase(endpoint, cle, transport);
    expect(await auth.connecter("test@example.invalid", "bon")).toBe(true);
    expect(await auth.connecter("autre@example.invalid", "mauvais")).toBe(false);
    expect(await auth.utilisateur()).toBeNull();
  });
  it("ne réactive pas une connexion terminée après une déconnexion", async () => {
    let repondre!: (response: Response) => void;
    let debut!: () => void;
    const demarree = new Promise<void>((resolve) => { debut = resolve; });
    const transport: typeof fetch = async (input) => {
      if (String(input).includes("/token")) {
        debut();
        return new Promise<Response>((resolve) => { repondre = resolve; });
      }
      return new Response(null, { status: 204 });
    };
    const auth = creerAuthSupabase(endpoint, cle, transport);
    const enCours = auth.connecter("test@example.invalid", "test");
    await demarree;
    expect(await auth.connecter("autre@example.invalid", "test")).toBe(false);
    await auth.deconnecter();
    repondre(new Response(JSON.stringify({ access_token: jwt(), token_type: "bearer", expires_in: 3600, refresh_token: "refresh-test", user }), { status: 200, headers: { "content-type": "application/json" } }));
    expect(await enCours).toBe(false);
    expect(await auth.utilisateur()).toBeNull();
  });
  it("échoue sans connexion et ne tente aucun compte local de secours", async () => {
    const transport: typeof fetch = async () => { throw new Error("réseau indisponible"); };
    const auth = creerAuthSupabase(endpoint, cle, transport);
    expect(await auth.connecter("demo@example.invalid", "incorrect")).toBe(false);
    expect(await auth.utilisateur()).toBeNull();
  });
});

describe("Préparation sécurisée d'un brouillon cloud", () => {
  const journalId = "11111111-1111-4111-8111-111111111111";
  const requestId = "22222222-2222-4222-8222-222222222222";
  const draftId = "33333333-3333-4333-8333-333333333333";
  const demande = () => ({ journalId, requestId, date: "2026-12-10", libelle: "Facture", lignes: [{ account_code: "601", direction: "debit" as const, amount_minor: "9007199254740993" }] });
  const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });
  it("gèle le contenu, partage les appels simultanés et conserve la clé après une réponse inconnue", async () => {
    const bodies: Array<Record<string, unknown>> = [];
    let calls = 0;
    const transport: typeof fetch = async (input, init) => {
      const url = String(input);
      if (url.includes("/token")) return json({ access_token: jwt(), token_type: "bearer", expires_in: 3600, refresh_token: "refresh-test", user });
      if (url.includes("/rpc/")) { bodies.push(JSON.parse(String(init?.body))); calls++; return calls === 1 ? json({ message: "indisponible" }, 503) : json(draftId); }
      return new Response(null, { status: 204 });
    };
    const auth = creerAuthSupabase(endpoint, cle, transport);
    expect(auth.preparerBrouillon(demande())).toBeNull();
    expect(await auth.connecter("test@example.invalid", "test")).toBe(true);
    const input = demande();
    const operation = auth.preparerBrouillon(input)!;
    input.libelle = "Autre"; input.lignes[0].amount_minor = "1";
    const [a, b] = await Promise.all([operation.envoyer(), operation.envoyer()]);
    expect(a).toEqual({ etat: "inconnu" }); expect(b).toEqual(a); expect(calls).toBe(1);
    expect(await operation.envoyer()).toEqual({ etat: "cree", id: draftId });
    expect(await operation.envoyer()).toEqual({ etat: "cree", id: draftId });
    expect(calls).toBe(2); expect(bodies[0]).toEqual(bodies[1]);
    expect(bodies[0]).toMatchObject({ p_request_id: requestId, p_label: "Facture", p_lines: [{ amount_minor: "9007199254740993" }] });
    await auth.deconnecter();
    expect(await operation.envoyer()).toEqual({ etat: "session_terminee" });
  });
  it("refuse les valeurs invalides avant tout envoi", async () => {
    const transport: typeof fetch = async (input) => String(input).includes("/token") ? json({ access_token: jwt(), token_type: "bearer", expires_in: 3600, refresh_token: "refresh-test", user }) : new Response(null, { status: 204 });
    const auth = creerAuthSupabase(endpoint, cle, transport); await auth.connecter("test@example.invalid", "test");
    expect(auth.preparerBrouillon({ ...demande(), date: "2026-02-30" })).toBeNull();
    expect(auth.preparerBrouillon({ ...demande(), requestId: "invalide" })).toBeNull();
    expect(auth.preparerBrouillon({ ...demande(), lignes: [{ account_code: "601", direction: "debit", amount_minor: "9223372036854775808" }] })).toBeNull();
    await auth.deconnecter();
  });
  it("ne présente pas une réponse tardive comme une confirmation après déconnexion", async () => {
    let repondre!: (response: Response) => void; let signal!: () => void;
    const commence = new Promise<void>((resolve) => { signal = resolve; });
    const transport: typeof fetch = async (input) => {
      if (String(input).includes("/token")) return json({ access_token: jwt(), token_type: "bearer", expires_in: 3600, refresh_token: "refresh-test", user });
      if (String(input).includes("/rpc/")) { signal(); return new Promise((resolve) => { repondre = resolve; }); }
      return new Response(null, { status: 204 });
    };
    const auth = creerAuthSupabase(endpoint, cle, transport); await auth.connecter("test@example.invalid", "test");
    const operation = auth.preparerBrouillon(demande())!; const pending = operation.envoyer();
    await commence; await auth.deconnecter(); repondre(json(draftId));
    expect(await pending).toEqual({ etat: "session_terminee" });
  });
});

describe("Consultation des journaux cloud", () => {
  it("borne et filtre les pages, sans masquer les erreurs ni renvoyer une réponse tardive", async () => {
    const company = "11111111-1111-4111-8111-111111111111";
    const urls: URL[] = []; let mode = "ok"; let release!: (r: Response) => void; let signal!: () => void;
    const started = new Promise<void>((resolve) => { signal = resolve; });
    const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { "content-type": "application/json" } });
    const transport: typeof fetch = async (input) => {
      const url = new URL(String(input));
      if (url.pathname.includes("/token")) return json({ access_token: jwt(), token_type: "bearer", expires_in: 3600, refresh_token: "refresh-test", user });
      if (url.pathname.includes("/fimaac_journals")) {
        urls.push(url);
        if (mode === "late") { signal(); return new Promise((resolve) => { release = resolve; }); }
        if (mode === "invalid") return json([{ id: 1, code: "AC", name: "Achats" }]);
        return json(Array.from({ length: 26 }, (_, i) => ({ id: String(i), code: `J${i}`, name: "Fictif" })));
      }
      return new Response(null, { status: 204 });
    };
    const auth = creerAuthSupabase(endpoint, cle, transport);
    expect(await auth.journaux(company)).toEqual({ ok: false });
    await auth.connecter("test@example.invalid", "test");
    expect(await auth.journaux("invalid")).toEqual({ ok: false });
    expect(await auth.journaux(company, -1)).toEqual({ ok: false });
    const result = await auth.journaux(company, 1);
    expect(result.ok && result.items.length).toBe(25); expect(result.ok && result.suivante).toBe(true);
    expect(urls[0].searchParams.get("company_id")).toBe(`eq.${company}`);
    expect(urls[0].searchParams.get("offset")).toBe("25"); expect(urls[0].searchParams.get("limit")).toBe("26");
    expect(urls[0].searchParams.get("order")).toBe("code.asc,id.asc");
    mode = "invalid"; expect(await auth.journaux(company)).toEqual({ ok: false });
    mode = "late"; const pending = auth.journaux(company); await started; await auth.deconnecter(); release(json([{ id: "id", code: "AC", name: "Test" }]));
    expect(await pending).toEqual({ ok: false });
  });
});

describe("Pagination indépendante des dossiers", () => {
  it("limite chaque liste, ordonne les homonymes et protège contre les réponses invalides ou tardives", async () => {
    const requetes: URL[] = []; let mode = "normal"; let release!: (r: Response) => void; let signal!: () => void;
    const started = new Promise<void>((resolve) => { signal = resolve; });
    const json = (v: unknown) => new Response(JSON.stringify(v), { status: 200, headers: { "content-type": "application/json" } });
    const transport: typeof fetch = async (input) => {
      const url = new URL(String(input));
      if (url.pathname.includes("/token")) return json({ access_token: jwt(), token_type: "bearer", expires_in: 3600, refresh_token: "refresh-test", user });
      if (url.pathname.includes("fimaac_organizations") || url.pathname.includes("fimaac_companies")) {
        requetes.push(url); const org = url.pathname.includes("organizations");
        if (mode === "late" && org) { signal(); return new Promise((resolve) => { release = resolve; }); }
        if (mode === "invalid" && org) return json([{ id: 4, name: "Invalide", country_code: "TG" }]);
        return json(Array.from({ length: org ? 26 : 2 }, (_, i) => org ? { id: `o${i}`, name: "Même nom", country_code: "TG" } : { id: `c${i}`, name: "Même nom", country_code: "TG", organization_id: "o", currency_code: "XOF" }));
      }
      return new Response(null, { status: 204 });
    };
    const auth = creerAuthSupabase(endpoint, cle, transport);
    await auth.connecter("test@example.invalid", "test");
    expect(await auth.dossiers(-1, 0)).toEqual({ ok: false }); expect(requetes).toHaveLength(0);
    const result = await auth.dossiers(1, 2);
    expect(result.ok && result.organisations.length).toBe(25);
    expect(result.ok && result.organisationsSuivante).toBe(true);
    expect(result.ok && result.entreprisesSuivante).toBe(false);
    const org = requetes.find((url) => url.pathname.endsWith("fimaac_organizations"))!;
    const entreprises = requetes.find((url) => url.pathname.endsWith("fimaac_companies"))!;
    expect(org.searchParams.get("order")).toBe("name.asc,id.asc"); expect(entreprises.searchParams.get("order")).toBe("name.asc,id.asc");
    expect(org.searchParams.get("offset")).toBe("25"); expect(entreprises.searchParams.get("offset")).toBe("50");
    expect(org.searchParams.get("limit")).toBe("26"); expect(entreprises.searchParams.get("limit")).toBe("26");
    mode = "invalid"; expect(await auth.dossiers()).toEqual({ ok: false });
    mode = "late"; const pending = auth.dossiers(); await started; await auth.deconnecter(); release(json([]));
    expect(await pending).toEqual({ ok: false });
  });
});

describe("Inscription cloud avec confirmation", () => {
  const origin = "https://app.example.invalid";
  const target = `${origin}/`;
  const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { "content-type": "application/json" } });
  it("n'accepte qu'une adresse HTTPS sur l'origine exacte, à la racine", () => {
    expect(urlConfirmationPermise(target, origin)).toBe(target);
    for (const url of ["", "http://app.example.invalid/", "https://autre.example.invalid/", "https://app.example.invalid.attacker.invalid/", `${target}?token=1`, `${target}#token`, `${target}ailleurs`, "https://user@app.example.invalid/"]) expect(urlConfirmationPermise(url, origin)).toBeNull();
  });
  it("envoie la demande sans ouvrir la session et ne persiste rien", async () => {
    const calls: Array<{ url: URL; body: unknown }> = [];
    const store = { getItem: vi.fn(), setItem: vi.fn(), removeItem: vi.fn() }; vi.stubGlobal("localStorage", store);
    const transport: typeof fetch = async (input, init) => { const url = new URL(String(input)); calls.push({ url, body: init?.body && JSON.parse(String(init.body)) }); return json({ user, session: null }); };
    const auth = creerAuthSupabase(endpoint, cle, transport);
    expect(await auth.inscrire(" test@example.invalid ", "motdepassefort123", target, origin)).toBe(true);
    expect(calls).toHaveLength(1); expect(calls[0].url.pathname).toBe("/auth/v1/signup");
    expect(calls[0].url.searchParams.get("redirect_to")).toBe(target);
    expect(calls[0].body).toMatchObject({ email: "test@example.invalid", password: "motdepassefort123" });
    expect(await auth.dossiers()).toEqual({ ok: false }); expect(store.setItem).not.toHaveBeenCalled();
    expect(await auth.inscrire("test@example.invalid", "court", target, origin)).toBe(false);
    expect(await auth.inscrire("test@example.invalid", "motdepassefort123", "https://autre.invalid/", origin)).toBe(false);
    expect(calls).toHaveLength(1);
  });
  it("refuse une session inattendue et la déconnecte", async () => {
    const paths: string[] = [];
    const transport: typeof fetch = async (input) => { const url = new URL(String(input)); paths.push(url.pathname); if (url.pathname.endsWith("/signup")) return json({ access_token: jwt(), token_type: "bearer", expires_in: 3600, refresh_token: "refresh-test", user }); return new Response(null, { status: 204 }); };
    const auth = creerAuthSupabase(endpoint, cle, transport);
    expect(await auth.inscrire("test@example.invalid", "motdepassefort123", target, origin)).toBe(false);
    expect(paths).toContain("/auth/v1/logout"); expect(await auth.dossiers()).toEqual({ ok: false });
  });
  it("ne lance pas de connexion en parallèle et ne confirme pas une inscription après fermeture", async () => {
    let signal!: () => void; let release!: (r: Response) => void;
    const started = new Promise<void>((resolve) => { signal = resolve; });
    const transport: typeof fetch = async (input) => {
      if (String(input).includes("/signup")) { signal(); return new Promise((resolve) => { release = resolve; }); }
      return new Response(null, { status: 204 });
    };
    const auth = creerAuthSupabase(endpoint, cle, transport);
    const pending = auth.inscrire("test@example.invalid", "motdepassefort123", target, origin); await started;
    expect(await auth.connecter("test@example.invalid", "motdepassefort123")).toBe(false);
    await auth.deconnecter(); release(json({ user, session: null })); expect(await pending).toBe(false);
  });
});

describe("Récupération du mot de passe cloud", () => {
  const origin = "https://app.example.invalid"; const target = `${origin}/`;
  const json = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status, headers: { "content-type": "application/json" } });
  it("demande le lien sur la même origine puis modifie le mot de passe sans ouvrir les dossiers", async () => {
    const calls: Array<{ url: URL; body: unknown; method: string }> = [];
    const transport: typeof fetch = async (input, init) => {
      const url = new URL(String(input)); const method = init?.method || "GET";
      calls.push({ url, method, body: init?.body && JSON.parse(String(init.body)) });
      if (url.pathname.endsWith("/recover")) return json({});
      if (url.pathname.endsWith("/user") && method === "PUT") return json(user);
      if (url.pathname.endsWith("/user")) return json({ ...user, factors: [] });
      if (url.pathname.endsWith("/logout")) return new Response(null, { status: 204 });
      return json({ error: "unexpected" }, 500);
    };
    const auth = creerAuthSupabase(endpoint, cle, transport);
    expect(await auth.demanderRecuperation("test@example.invalid", target, origin)).toBe(true);
    expect(calls[0].url.searchParams.get("redirect_to")).toBe(target);
    expect(await auth.ouvrirRecuperation(jwt(), "refresh-test")).toEqual({ ok: true, facteurs: [] });
    expect(await auth.dossiers()).toEqual({ ok: false });
    expect(await auth.connecter("test@example.invalid", "autre")).toBe(false);
    expect(await auth.terminerRecuperation("nouveaumotdepasse123")).toBe(true);
    expect(calls.some((c) => c.method === "PUT" && JSON.stringify(c.body).includes("nouveaumotdepasse123"))).toBe(true);
    expect(calls.some((c) => c.url.pathname.endsWith("/logout"))).toBe(true);
    expect(await auth.dossiers()).toEqual({ ok: false });
  });
  it("ne modifie rien si un facteur est activé sans avoir fourni un niveau AAL2", async () => {
    const factor = { id: "33333333-3333-4333-8333-333333333333", factor_type: "totp", status: "verified", created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z" };
    let writes = 0;
    const transport: typeof fetch = async (input, init) => {
      const url = new URL(String(input)); if (url.pathname.endsWith("/user") && init?.method === "PUT") { writes++; return json(user); }
      if (url.pathname.endsWith("/user")) return json({ ...user, factors: [factor] });
      if (url.pathname.endsWith("/logout")) return new Response(null, { status: 204 });
      return json({ message: "Code incorrect" }, 400);
    };
    const auth = creerAuthSupabase(endpoint, cle, transport);
    expect(await auth.ouvrirRecuperation(jwt(), "refresh-test")).toEqual({ ok: true, facteurs: [{ id: factor.id, nom: "Application 1" }] });
    expect(await auth.terminerRecuperation("nouveaumotdepasse123")).toBe(false);
    expect(await auth.confirmerMfaRecuperation(factor.id, "123456")).toBe(false);
    expect(await auth.terminerRecuperation("nouveaumotdepasse123")).toBe(false);
    expect(writes).toBe(0); await auth.deconnecter();
  });
  it("refuse un lien invalide, une redirection externe et une réponse tardive", async () => {
    let signal!: () => void; let release!: (r: Response) => void; const started = new Promise<void>((resolve) => { signal = resolve; });
    const transport: typeof fetch = async (input) => {
      const url = new URL(String(input)); if (url.pathname.endsWith("/user")) { signal(); return new Promise((resolve) => { release = resolve; }); }
      return new Response(null, { status: 204 });
    };
    const auth = creerAuthSupabase(endpoint, cle, transport);
    expect(await auth.demanderRecuperation("x@example.invalid", "https://autre.invalid/", origin)).toBe(false);
    expect(await auth.ouvrirRecuperation("", "")).toEqual({ ok: false });
    const pending = auth.ouvrirRecuperation(jwt(), "refresh-test"); await started;
    await auth.deconnecter(); release(json({ ...user, factors: [] }));
    expect(await pending).toEqual({ ok: false }); expect(await auth.dossiers()).toEqual({ ok: false });
  });
});

describe("Récupération avec MFA", () => {
  it("exige un code et un jeton AAL2 avant le changement", async () => {
    const factor = { id: "33333333-3333-4333-8333-333333333333", factor_type: "totp", status: "verified", created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z" };
    const mfaUser = { ...user, factors: [factor] };
    const token = (aal: string) => [Buffer.from('{"alg":"none","typ":"JWT"}').toString("base64url"), Buffer.from(JSON.stringify({ sub: "user-test", exp: Math.floor(Date.now() / 1000) + 3600, session_id: "s", aal })).toString("base64url"), "test"].join(".");
    const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { "content-type": "application/json" } });
    let writes = 0;
    const transport: typeof fetch = async (input, init) => {
      const url = String(input);
      if (url.endsWith("/challenge")) return json({ id: "challenge", type: "totp", expires_at: Math.floor(Date.now() / 1000) + 60 });
      if (url.endsWith("/verify")) return JSON.parse(String(init?.body)).code === "123456" ? json({ access_token: token("aal2"), refresh_token: "refresh-test-2", expires_in: 3600, token_type: "bearer", user: mfaUser }) : json({ message: "Code incorrect" }, 400);
      if (url.includes("/user") && init?.method === "PUT") { writes++; return json(mfaUser); }
      if (url.includes("/user")) return json(mfaUser);
      if (url.includes("/logout")) return new Response(null, { status: 204 });
      return json({ message: "Erreur" }, 400);
    };
    const auth = creerAuthSupabase(endpoint, cle, transport);
    expect(await auth.ouvrirRecuperation(token("aal1"), "refresh-test")).toEqual({ ok: true, facteurs: [{ id: factor.id, nom: "Application 1" }] });
    expect(await auth.confirmerMfaRecuperation(factor.id, "000000")).toBe(false); expect(writes).toBe(0);
    expect(await auth.confirmerMfaRecuperation(factor.id, "123456")).toBe(true);
    expect(await auth.terminerRecuperation("nouveaumotdepasse123")).toBe(true); expect(writes).toBe(1);
    expect(await auth.utilisateur()).toBeNull();
  });
});

describe("Modification des facteurs pendant une récupération", () => {
  it("refuse le changement si un facteur vérifié apparaît après l'ouverture", async () => {
    let actif = false; let writes = 0;
    const factor = { id: "33333333-3333-4333-8333-333333333333", factor_type: "totp", status: "verified", created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z" };
    const json = (v: unknown) => new Response(JSON.stringify(v), { status: 200, headers: { "content-type": "application/json" } });
    const transport: typeof fetch = async (input, init) => {
      if (String(input).includes("/user") && init?.method === "PUT") { writes++; return json(user); }
      if (String(input).includes("/user")) return json({ ...user, factors: actif ? [factor] : [] });
      return new Response(null, { status: 204 });
    };
    const auth = creerAuthSupabase(endpoint, cle, transport);
    expect(await auth.ouvrirRecuperation(jwt(), "refresh-test")).toEqual({ ok: true, facteurs: [] });
    actif = true;
    expect(await auth.terminerRecuperation("nouveaumotdepasse123")).toBe(false);
    expect(writes).toBe(0); expect(await auth.dossiers()).toEqual({ ok: false });
  });
});

describe("Créations de dossiers cloud", () => {
  it("réessaie avec la même clé et les mêmes données, sans accès après déconnexion", async () => {
    const key = "11111111-1111-4111-8111-111111111111"; const org = "22222222-2222-4222-8222-222222222222";
    const calls: Array<{ path: string; body: Record<string, unknown> }> = []; let attempt = 0;
    const json = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status, headers: { "content-type": "application/json" } });
    const transport: typeof fetch = async (input, init) => {
      const url = new URL(String(input));
      if (url.pathname.includes("/token")) return json({ access_token: jwt(), token_type: "bearer", expires_in: 3600, refresh_token: "refresh-test", user });
      if (url.pathname.includes("/rpc/")) { calls.push({ path: url.pathname, body: JSON.parse(String(init?.body)) }); attempt++; return attempt === 1 ? json({ message: "indisponible" }, 503) : json(org); }
      return new Response(null, { status: 204 });
    };
    const auth = creerAuthSupabase(endpoint, cle, transport);
    expect(auth.preparerOrganisation(key, "Organisation", "TG")).toBeNull(); await auth.connecter("test@example.invalid", "test");
    expect(auth.preparerEntreprise(key, "invalide", "Entreprise", "TG", "XOF")).toBeNull();
    const creation = auth.preparerOrganisation(key, "Organisation", "TG")!;
    expect(await creation.envoyer()).toEqual({ etat: "inconnu" });
    expect(await creation.envoyer()).toEqual({ etat: "cree", id: org });
    expect(await creation.envoyer()).toEqual({ etat: "cree", id: org });
    expect(calls).toHaveLength(2); expect(calls[0]).toEqual(calls[1]);
    expect(calls[0].body).toEqual({ p_request_id: key, p_name: "Organisation", p_country_code: "TG" });
    const entreprise = auth.preparerEntreprise(key, org, "Entreprise", "TG", "XOF")!;
    expect(await entreprise.envoyer()).toEqual({ etat: "cree", id: org });
    expect(calls[2].body).toMatchObject({ p_request_id: key, p_organization_id: org, p_currency_code: "XOF" });
    await auth.deconnecter(); expect(await creation.envoyer()).toEqual({ etat: "session_terminee" });
  });
});

describe("Réconciliation des créations de dossiers", () => {
  it("ne confond pas une erreur ou une réponse tardive avec une liste vide", async () => {
    const json = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status, headers: { "content-type": "application/json" } });
    let state = "ok"; let signal!: () => void; let release!: (r: Response) => void;
    const started = new Promise<void>((resolve) => { signal = resolve; });
    const transport: typeof fetch = async (input) => {
      if (String(input).includes("/token")) return json({ access_token: jwt(), token_type: "bearer", expires_in: 3600, refresh_token: "refresh-test", user });
      if (String(input).includes("/rpc/fimaac_recent_creation_requests")) {
        if (state === "late") { signal(); return new Promise((resolve) => { release = resolve; }); }
        if (state === "invalid") return json([{ request_id: "r", request_kind: "other" }]);
        return json([{ request_id: "r", request_kind: "company", organization_name: "Cabinet", company_name: "Société", created_at: "2026-12-11T00:00:00Z", organization_id: "unused", company_id: "unused" }]);
      }
      return new Response(null, { status: 204 });
    };
    const auth = creerAuthSupabase(endpoint, cle, transport); expect(await auth.creationsRecentes()).toEqual({ ok: false });
    await auth.connecter("test@example.invalid", "test");
    expect(await auth.creationsRecentes()).toEqual({ ok: true, items: [{ request_id: "r", request_kind: "company", organization_name: "Cabinet", company_name: "Société", created_at: "2026-12-11T00:00:00Z" }] });
    state = "invalid"; expect(await auth.creationsRecentes()).toEqual({ ok: false });
    state = "late"; const pending = auth.creationsRecentes(); await started; await auth.deconnecter(); release(json([]));
    expect(await pending).toEqual({ ok: false });
  });
});

describe("Réconciliation personnelle des brouillons", () => {
  it("refuse erreurs, données invalides et réponse arrivée après déconnexion", async () => {
    const json = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status, headers: { "content-type": "application/json" } });
    const id = "11111111-1111-4111-8111-111111111111";
    const row = { request_id: id, draft_id: id, organization_id: id, company_id: id, journal_id: id, created_at: "2026-12-11T00:00:00Z", extra: "non conservé" };
    let state = "ok"; let signal!: () => void; let release!: (r: Response) => void;
    const started = new Promise<void>((resolve) => { signal = resolve; });
    const transport: typeof fetch = async (input) => {
      if (String(input).includes("/token")) return json({ access_token: jwt(), token_type: "bearer", expires_in: 3600, refresh_token: "refresh-test", user });
      if (String(input).includes("/rpc/fimaac_recent_draft_requests")) {
        if (state === "late") { signal(); return new Promise((resolve) => { release = resolve; }); }
        if (state === "error") return json({ message: "indisponible" }, 403);
        if (state === "invalid") return json([{ ...row, draft_id: "incorrect" }]);
        if (state === "overflow") return json(Array(26).fill(row));
        return json([row]);
      }
      return new Response(null, { status: 204 });
    };
    const auth = creerAuthSupabase(endpoint, cle, transport);
    expect(await auth.demandesBrouillonsRecentes()).toEqual({ ok: false });
    await auth.connecter("test@example.invalid", "test");
    expect(await auth.demandesBrouillonsRecentes()).toEqual({ ok: true, items: [{ request_id: id, draft_id: id, organization_id: id, company_id: id, journal_id: id, created_at: row.created_at }] });
    for (state of ["error", "invalid", "overflow"]) expect(await auth.demandesBrouillonsRecentes()).toEqual({ ok: false });
    state = "late"; const pending = auth.demandesBrouillonsRecentes(); await started; await auth.deconnecter(); release(json([]));
    expect(await pending).toEqual({ ok: false });
  });
});

describe("Création idempotente de journal préparatoire", () => {
  it("rejoue la même demande après une réponse inconnue sans masquer la déconnexion", async () => {
    const json = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status, headers: { "content-type": "application/json" } });
    const id = "11111111-1111-4111-8111-111111111111"; const calls: unknown[] = [];
    const transport: typeof fetch = async (input, init) => {
      if (String(input).includes("/token")) return json({ access_token: jwt(), token_type: "bearer", expires_in: 3600, refresh_token: "refresh-test", user });
      if (String(input).includes("/rpc/fimaac_create_journal_once")) { calls.push(JSON.parse(String(init?.body))); return calls.length === 1 ? json({ message: "erreur" }, 503) : json(id); }
      return new Response(null, { status: 204 });
    };
    const auth = creerAuthSupabase(endpoint, cle, transport);
    expect(auth.preparerJournal(id, id, "ACH", "Achats")).toBeNull();
    await auth.connecter("test@example.invalid", "test");
    expect(auth.preparerJournal(id, id, "échec", "Achats")).toBeNull();
    const creation = auth.preparerJournal(id, id, "ACH", "Achats")!;
    expect(await creation.envoyer()).toEqual({ etat: "inconnu" });
    expect(await creation.envoyer()).toEqual({ etat: "cree", id });
    expect(await creation.envoyer()).toEqual({ etat: "cree", id });
    expect(calls).toHaveLength(2); expect(calls[0]).toEqual(calls[1]);
    await auth.deconnecter(); expect(await creation.envoyer()).toEqual({ etat: "session_terminee" });
  });
});

describe("Historique personnel des journaux", () => {
  it("refuse les données invalides et les réponses après déconnexion", async () => {
    const json = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status, headers: { "content-type": "application/json" } });
    const id = "11111111-1111-4111-8111-111111111111";
    const row = { request_id: id, journal_id: id, organization_id: id, company_id: id, code: "ACH", name: "Achats", created_at: "2026-12-11T00:00:00Z", extra: "ignoré" };
    let state = "ok"; let signal!: () => void; let release!: (r: Response) => void;
    const started = new Promise<void>((resolve) => { signal = resolve; });
    const transport: typeof fetch = async (input) => {
      if (String(input).includes("/token")) return json({ access_token: jwt(), token_type: "bearer", expires_in: 3600, refresh_token: "refresh-test", user });
      if (String(input).includes("/rpc/fimaac_recent_journal_requests")) {
        if (state === "late") { signal(); return new Promise((resolve) => { release = resolve; }); }
        if (state === "error") return json({ message: "interdit" }, 403);
        if (state === "invalid") return json([{ ...row, journal_id: "incorrect" }]);
        if (state === "overflow") return json(Array(26).fill(row));
        return json([row]);
      }
      return new Response(null, { status: 204 });
    };
    const auth = creerAuthSupabase(endpoint, cle, transport);
    expect(await auth.demandesJournauxRecentes()).toEqual({ ok: false });
    await auth.connecter("test@example.invalid", "test");
    expect(await auth.demandesJournauxRecentes()).toEqual({ ok: true, items: [{ request_id: id, journal_id: id, organization_id: id, company_id: id, code: "ACH", name: "Achats", created_at: row.created_at }] });
    for (state of ["error", "invalid", "overflow"]) expect(await auth.demandesJournauxRecentes()).toEqual({ ok: false });
    state = "late"; const pending = auth.demandesJournauxRecentes(); await started; await auth.deconnecter(); release(json([]));
    expect(await pending).toEqual({ ok: false });
  });
});

describe("Réservation préparatoire d'un original", () => {
  it("limite l'historique à un dossier et rejette les réponses incohérentes ou tardives",async()=>{
    const id="11111111-1111-4111-8111-111111111111",autre="22222222-2222-4222-8222-222222222222";
    const row={request_id:id,company_id:id,original_name:"test.pdf",size_bytes:3,state:"pending",document_id:null,expires_at:"2026-12-11T15:00:00Z",created_at:"2026-12-11T14:00:00Z"};
    const json=(x:unknown)=>new Response(JSON.stringify(x),{status:200,headers:{"content-type":"application/json"}});let response:unknown=[row];let late=false;let release!:(r:Response)=>void;let signal!:()=>void;const started=new Promise<void>(r=>{signal=r;});
    const transport:typeof fetch=async(input,init)=>{if(String(input).includes('/token'))return json({access_token:jwt(),token_type:'bearer',expires_in:3600,refresh_token:'refresh-test',user});if(String(input).includes('/rpc/fimaac_recent_original_requests')){expect(JSON.parse(String(init?.body))).toEqual({p_company:id});if(late){signal();return new Promise(r=>{release=r;});}return json(response);}return new Response(null,{status:204});};
    const auth=creerAuthSupabase(endpoint,cle,transport);expect(await auth.demandesOriginauxRecentes(id)).toEqual({ok:false});await auth.connecter('test@example.invalid','test');
    expect(await auth.demandesOriginauxRecentes(id)).toEqual({ok:true,demandes:[row]});response=[];expect(await auth.demandesOriginauxRecentes(id)).toEqual({ok:true,demandes:[]});
    for(const value of [[{...row,company_id:autre}],[row,row],Array(26).fill(row),[{...row,state:'completed'}]]){response=value;expect(await auth.demandesOriginauxRecentes(id)).toEqual({ok:false});}
    late=true;const pending=auth.demandesOriginauxRecentes(id);await started;await auth.deconnecter();release(json([row]));expect(await pending).toEqual({ok:false});
  });

  it("réconcilie une référence connue sans interpréter une absence comme un échec", async () => {
    const id="11111111-1111-4111-8111-111111111111";
    const row={request_id:id,company_id:id,original_name:"test.pdf",size_bytes:3,state:"completed",document_id:id,expires_at:"2026-12-11T15:00:00Z",created_at:"2026-12-11T14:00:00Z"};
    const json=(x:unknown,status=200)=>new Response(JSON.stringify(x),{status,headers:{"content-type":"application/json"}});
    let response:unknown=[row];let release!:(r:Response)=>void;let signal!:()=>void;let late=false;const started=new Promise<void>(r=>{signal=r;});
    const transport:typeof fetch=async input=>{if(String(input).includes("/token"))return json({access_token:jwt(),token_type:"bearer",expires_in:3600,refresh_token:"refresh-test",user});if(String(input).includes("/rpc/fimaac_original_request_status")){if(late){signal();return new Promise(r=>{release=r;});}return json(response);}return new Response(null,{status:204});};
    const auth=creerAuthSupabase(endpoint,cle,transport);
    expect(await auth.etatDemandeOriginal(id)).toEqual({ok:false});await auth.connecter("test@example.invalid","test");
    expect(await auth.etatDemandeOriginal(id)).toEqual({ok:true,demande:row});response=[];expect(await auth.etatDemandeOriginal(id)).toEqual({ok:true,demande:null});
    for(const value of [[{...row,state:"pending"}],[{...row,request_id:"22222222-2222-4222-8222-222222222222"}],[row,row],[{...row,size_bytes:0}]]) {response=value;expect(await auth.etatDemandeOriginal(id)).toEqual({ok:false});}
    late=true;const pending=auth.etatDemandeOriginal(id);await started;await auth.deconnecter();release(json([row]));expect(await pending).toEqual({ok:false});
  });

  it("rejoue la même demande après erreur, valide la réponse et interdit la reprise après demande d'annulation", async () => {
    const json = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status, headers: { "content-type": "application/json" } });
    const id = "11111111-1111-4111-8111-111111111111"; const calls: unknown[] = []; let cancel = 0;
    const transport: typeof fetch = async (input, init) => {
      const url = String(input);
      if (url.includes("/token")) return json({ access_token: jwt(), token_type: "bearer", expires_in: 3600, refresh_token: "refresh-test", user });
      if (url.includes("/rpc/fimaac_reserve_original")) { calls.push(JSON.parse(String(init?.body))); return calls.length === 1 ? json({ message: "erreur" }, 503) : json([{ object_key: `${id}/${id}/${id}`, expires_at: "2026-12-11T15:00:00Z" }]); }
      if (url.includes("/rpc/fimaac_cancel_original_reservation")) { cancel++; return json({ message: "erreur" }, 503); }
      return new Response(null, { status: 204 });
    };
    const auth = creerAuthSupabase(endpoint, cle, transport);
    const demande = { requestId: id, companyId: id, nom: "Facture.pdf", type: "application/pdf", taille: 12 };
    expect(auth.preparerReservationOriginale(demande)).toBeNull();
    await auth.connecter("test@example.invalid", "test");
    expect(auth.preparerReservationOriginale({ ...demande, taille: 52428801 })).toBeNull();
    const operation = auth.preparerReservationOriginale(demande)!; demande.nom = "modifié.pdf";
    expect(await operation.reserver()).toEqual({ etat: "inconnu" });
    expect(await operation.reserver()).toEqual({ etat: "reserve", cle: `${id}/${id}/${id}`, expiration: "2026-12-11T15:00:00Z" });
    expect(calls).toHaveLength(2); expect(calls[0]).toEqual(calls[1]); expect(calls[0]).toMatchObject({ p_original_name: "Facture.pdf" });
    expect(await operation.annuler()).toBe("inconnue"); expect(cancel).toBe(1);
    expect(await operation.reserver()).toEqual({ etat: "annulation_demandee" });
    await auth.deconnecter(); expect(await operation.annuler()).toBe("session_terminee");
  });
  it("ne valide pas une clé d'un autre dossier ou une réponse tardive", async () => {
    const json = (v: unknown) => new Response(JSON.stringify(v), { status: 200, headers: { "content-type": "application/json" } });
    const id = "11111111-1111-4111-8111-111111111111"; const autre = "22222222-2222-4222-8222-222222222222";
    let late = false; let signal!: () => void; let release!: (r: Response) => void; const started = new Promise<void>((r) => { signal = r; });
    const transport: typeof fetch = async (input) => {
      if (String(input).includes("/token")) return json({ access_token: jwt(), token_type: "bearer", expires_in: 3600, refresh_token: "refresh-test", user });
      if (String(input).includes("/rpc/fimaac_reserve_original")) { if (late) { signal(); return new Promise((resolve) => { release = resolve; }); } return json([{ object_key: `${id}/${autre}/${id}`, expires_at: "2026-12-11T15:00:00Z" }]); }
      return new Response(null, { status: 204 });
    };
    const auth = creerAuthSupabase(endpoint, cle, transport); await auth.connecter("test@example.invalid", "test");
    const op = auth.preparerReservationOriginale({ requestId: id, companyId: id, nom: "f", type: "text/plain", taille: 1 })!;
    expect(await op.reserver()).toEqual({ etat: "inconnu" });
    late = true; const pending = op.reserver(); await started; expect(await op.annuler()).toBe("en_cours"); await auth.deconnecter(); release(json([{ object_key: `${id}/${id}/${id}`, expires_at: "2026-12-11T15:00:00Z" }]));
    expect(await pending).toEqual({ etat: "session_terminee" });
  });
  it("ne produit pas d'export cloud après une déconnexion ou une réponse incohérente", async () => {
    const id = "11111111-1111-4111-8111-111111111111";
    const data = { version: 1, type: "fimaac-export-consultatif", created_at: "2026-01-01T00:00:00Z", company: { id, organization_id: id, name: "Test", country_code: "TG", currency_code: "XOF" }, journals: [], drafts: [], lines: [], documents: [], counts: { journals: 0, drafts: 0, lines: 0, documents: 0 }, limitations: ["originaux absents", "autres modules absents", "restauration automatique indisponible"] };
    const json = (x: unknown) => new Response(JSON.stringify(x), { status: 200, headers: { "content-type": "application/json" } });
    let resolve!: (r: Response) => void; let started!: () => void; let late = false;
    const pendingStarted = new Promise<void>((r) => { started = r; });
    const transport: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes("/token")) return json({ access_token: jwt(), token_type: "bearer", expires_in: 3600, refresh_token: "refresh-test", user });
      if (url.includes("/logout")) return new Response(null, { status: 204 });
      if (url.includes("fimaac_export_company_snapshot")) {
        if (late) { started(); return new Promise<Response>((r) => { resolve = r; }); }
        return json(data);
      }
      return json(user);
    };
    const auth = creerAuthSupabase(endpoint, cle, transport);
    expect(await auth.exportConsultatif(id)).toEqual({ ok: false });
    await auth.connecter("test@example.invalid", "test");
    const ok = await auth.exportConsultatif(id); expect(ok.ok).toBe(true);
    expect(await auth.exportConsultatif("invalid")).toEqual({ ok: false });
    late = true; const pending = auth.exportConsultatif(id); await pendingStarted; await auth.deconnecter(); resolve(json(data));
    expect(await pending).toEqual({ ok: false });
  });

  it("ne présente pas une balance incohérente ou reçue après déconnexion", async () => {
    const id = "11111111-1111-4111-8111-111111111111";
    const valide = [{ account_code: "401", debit_minor: "0", credit_minor: "42", net_debit_minor: "-42" }];
    const json = (x: unknown) => new Response(JSON.stringify(x), { status: 200, headers: { "content-type": "application/json" } });
    let mode: "normal" | "incoherent" | "attente" = "normal"; let resolve!: (r: Response) => void; let started!: () => void; let appels = 0;
    const pendingStarted = new Promise<void>((r) => { started = r; });
    const transport: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes("/token")) return json({ access_token: jwt(), token_type: "bearer", expires_in: 3600, refresh_token: "refresh-test", user });
      if (url.includes("/logout")) return new Response(null, { status: 204 });
      if (url.includes("fimaac_trial_balance")) { appels++; if (mode === "attente") { started(); return new Promise<Response>((r) => { resolve = r; }); } return json(mode === "normal" ? valide : [{ ...valide[0], net_debit_minor: "0" }]); }
      return json(user);
    };
    const auth = creerAuthSupabase(endpoint, cle, transport); await auth.connecter("test@example.invalid", "test");
    expect(await auth.balanceConsultative(id, "2026-02-30", "2026-12-31")).toEqual({ ok: false }); expect(appels).toBe(0);
    expect(await auth.balanceConsultative(id, "2026-01-01", "2026-12-31")).toEqual({ ok: true, lignes: [{ compte: "401", debit: "0", credit: "42", netDebit: "-42" }] });
    mode = "incoherent"; expect(await auth.balanceConsultative(id, "2026-01-01", "2026-12-31")).toEqual({ ok: false });
    mode = "attente"; const pending = auth.balanceConsultative(id, "2026-01-01", "2026-12-31"); await pendingStarted; await auth.deconnecter(); resolve(json(valide));
    expect(await pending).toEqual({ ok: false });
  });

  it("garde une demande de compte identique et refuse une liste incohérente", async () => {
    const id = "11111111-1111-4111-8111-111111111111"; const account = "44444444-4444-4444-8444-444444444444";
    const json = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status, headers: { "content-type": "application/json" } });
    let duplicate = false; let calls = 0; const sent: unknown[] = [];
    const transport: typeof fetch = async (input, init) => {
      const url = String(input);
      if (url.includes("/token")) return json({ access_token: jwt(), token_type: "bearer", expires_in: 3600, refresh_token: "refresh-test", user });
      if (url.includes("/logout")) return new Response(null, { status: 204 });
      if (url.includes("fimaac_list_chart_accounts")) { const row = { id: account, code: "401", label: "Fournisseurs", active: true }; return json(duplicate ? [row, row] : [row]); }
      if (url.includes("fimaac_create_chart_account_once")) { sent.push(JSON.parse(String(init?.body))); return ++calls === 1 ? json({ message: "incertain" }, 400) : json(account); }
      if (url.includes("fimaac_deactivate_chart_account")) return json(true);
      return json(user);
    };
    const auth = creerAuthSupabase(endpoint, cle, transport); await auth.connecter("test@example.invalid", "test");
    expect(await auth.comptes(id)).toEqual({ ok: true, items: [{ id: account, code: "401", label: "Fournisseurs", active: true }], suivante: false, curseur: "401" });
    duplicate = true; expect(await auth.comptes(id)).toEqual({ ok: false });
    expect(auth.preparerCompte(id,id,"601\n","Achats")).toBeNull();
    const operation = auth.preparerCompte(id,id," 601 "," Achats ")!;
    expect(await operation.envoyer()).toEqual({ etat: "inconnu" }); expect(await operation.envoyer()).toEqual({ etat: "cree", id: account });
    expect(sent[0]).toEqual(sent[1]); expect(sent[0]).toEqual({ p_company:id, p_request:id, p_code:"601", p_label:"Achats" });
    expect(await auth.desactiverCompte(id,"401")).toBe("confirmee"); await auth.deconnecter();
    expect(await operation.envoyer()).toEqual({ etat: "session_terminee" }); expect(await auth.comptes(id)).toEqual({ ok: false });
  });

  it("prépare une contrepassation consentie, rejoue la même clé et ferme après déconnexion", async () => {
    const id="11111111-1111-4111-8111-111111111111", correction="88888888-8888-4888-8888-888888888888";
    const json=(x:unknown,status=200)=>new Response(JSON.stringify(x),{status,headers:{"content-type":"application/json"}});
    const sent:unknown[]=[];let appels=0;
    const transport:typeof fetch=async(input,init)=>{const url=String(input);
      if(url.includes('/token'))return json({access_token:jwt(),token_type:'bearer',expires_in:3600,refresh_token:'refresh-test',user});
      if(url.includes('/logout'))return new Response(null,{status:204});
      if(url.includes('fimaac_open_periods_for_date'))return json([{id,starts_on:'2026-01-01',ends_on:'2026-12-31'}]);
      if(url.includes('fimaac_reverse_entry')){sent.push(JSON.parse(String(init?.body)));return ++appels===1?json({message:'incertain'},503):json(correction);}
      return json(user);
    };
    const auth=creerAuthSupabase(endpoint,cle,transport);const d={requestId:id,entryId:id,periodId:id,date:'2026-01-02',motif:' Erreur ',consentement:true};
    expect(auth.preparerContrepassation(d)).toBeNull();await auth.connecter('test@example.invalid','test');
    expect(auth.preparerContrepassation({...d,consentement:false})).toBeNull();expect(auth.preparerContrepassation({...d,motif:'a\nb'})).toBeNull();
    expect(await auth.periodePourDate(id,d.date)).toEqual({ok:true,periode:{id,starts_on:'2026-01-01',ends_on:'2026-12-31'}});
    const op=auth.preparerContrepassation(d)!;expect(await op.envoyer()).toEqual({etat:'inconnue'});
    expect(await op.envoyer()).toEqual({etat:'confirmee',id:correction});expect(sent[0]).toEqual(sent[1]);
    expect(sent[0]).toEqual({p_entry:id,p_period:id,p_date:d.date,p_reason:'Erreur',p_request:id,p_consent:true});
    expect(await op.envoyer()).toEqual({etat:'confirmee',id:correction});expect(appels).toBe(2);
    await auth.deconnecter();expect(await op.envoyer()).toEqual({etat:'session_terminee'});expect(await auth.periodePourDate(id,d.date)).toEqual({ok:false});
  });

});
