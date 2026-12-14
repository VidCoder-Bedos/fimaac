-- Pas d'ouverture publique avant la mise en place de l'anti-abus et du parcours complet.
revoke execute on function public.fimaac_create_organization(text, text) from authenticated;
revoke execute on function public.fimaac_create_company(uuid, text, text, text) from authenticated;
