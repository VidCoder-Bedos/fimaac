-- Exercice CI jetable : storage.objects est ici un substitut, jamais Storage réel.
begin;
do $$
declare acteur uuid; compagnie uuid; req uuid; objet uuid; cle text; contenu text; nom text;
begin
 if current_database()<>'fimaac_test' then raise exception 'Base jetable attendue'; end if;
 if exists(select 1 from public.fimaac_documents) or exists(select 1 from storage.objects) then raise exception 'Jeu initial inattendu'; end if;
 for acteur,nom,contenu in values
   ('c1000000-0000-4000-8000-000000000001'::uuid,'alpha-synthetique.txt','abc'),
   ('c2000000-0000-4000-8000-000000000002'::uuid,'bravo-synthetique.txt','xyz')
 loop
  select c.id into strict compagnie from public.fimaac_companies c join public.fimaac_memberships m on m.organization_id=c.organization_id where m.user_id=acteur;
  perform set_config('request.jwt.claim.sub',acteur::text,true);
  perform set_config('request.jwt.claims','{"aal":"aal2"}',true);
  req:=gen_random_uuid(); objet:=gen_random_uuid();
  select object_key into strict cle from public.fimaac_reserve_original(req,compagnie,nom,'text/plain',octet_length(contenu));
  insert into storage.objects(id,bucket_id,name,version,metadata) values(objet,'fimaac-originals',cle,'version-synthetique',jsonb_build_object('size',octet_length(contenu)));
  perform public.fimaac_finish_verified_original(acteur,req,'aal2',objet,'version-synthetique',octet_length(contenu),sha256(convert_to(contenu,'UTF8')));
 end loop;
end $$;
commit;
