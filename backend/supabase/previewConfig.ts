/** Configuration publique de l'espace d'essai, limitée à la prévisualisation de cette branche.
 * Aucune clé secrète ni service_role : la clé publiable est destinée au navigateur.
 * Les écritures de dossiers restent désactivées et le site de production reste local.
 */
export function configurerApercuCloud(env: NodeJS.ProcessEnv): void {
  if (env.VERCEL_ENV !== "preview" || env.VERCEL_GIT_COMMIT_REF !== "arena/2d4b47d6-fimaac") return;
  env.VITE_FIMAAC_MODE ??= "supabase";
  env.VITE_SUPABASE_URL ??= "https://lzrpxldcxtsxolwpfwxc.supabase.co";
  env.VITE_SUPABASE_PUBLISHABLE_KEY ??= "sb_publishable_BMFiolE4MO_bkHkEg2RphA_ZsxKoV7j";
  env.VITE_SUPABASE_EMAIL_REDIRECT_URL ??= "https://fimaac-git-arena-2d4b47d6-fimaac-vidcoder-bedos.vercel.app/";
}
