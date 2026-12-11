-- Tests SQL synthétiques uniquement : la signature n'est pas une preuve de lecture des octets.
begin;
grant execute on function public.fimaac_reserve_original(uuid,uuid,text,text,bigint),public.fimaac_cancel_original_reservation(uuid) to authenticated;
do $$
declare u uuid:=gen_random_uuid(); x uuid:=gen_random_uuid(); o uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); r uuid:=gen_random_uuid(); r2 uuid:=gen_random_uuid(); obj uuid:=gen_random_uuid(); k text; k2 text; doc uuid; h bytea:=sha256('abc'::bytea); failed boolean;
begin
 insert into auth.users(id,email,email_confirmed_at) values(u,u::text||'@example.invalid',now()),(x,x::text||'@example.invalid',now());
 insert into public.fimaac_organizations(id,name,country_code) values(o,'Test','TG');
 insert into public.fimaac_memberships(organization_id,user_id,role) values(o,u,'accountant'),(o,x,'owner');
 insert into public.fimaac_companies(id,organization_id,name,country_code,currency_code) values(c,o,'A','TG','XOF');
 insert into public.fimaac_company_access(organization_id,company_id,user_id) values(o,c,u);
 perform set_config('request.jwt.claim.sub',u::text,true); execute 'set local role authenticated';
 select object_key into k from public.fimaac_reserve_original(r,c,'A.pdf','application/pdf',3);
 select object_key into k2 from public.fimaac_reserve_original(r2,c,'B.pdf','application/pdf',3);
 execute 'reset role';
 failed:=false; begin perform public.fimaac_finish_verified_original(u,r,'aal1',obj,'v1',3,h); exception when invalid_parameter_value then failed:=true; end; if not failed then raise exception 'Objet absent accepté'; end if;
 insert into storage.objects(id,bucket_id,name,version,metadata) values(obj,'fimaac-originals',k,'v1','{"size":3}');
 failed:=false; begin perform public.fimaac_finish_verified_original(u,r,'aal1',obj,'autre',3,h); exception when invalid_parameter_value then failed:=true; end; if not failed then raise exception 'Mauvaise version acceptée'; end if;
 failed:=false; begin perform public.fimaac_finish_verified_original(u,r,'aal1',obj,'v1',4,h); exception when invalid_parameter_value then failed:=true; end; if not failed then raise exception 'Mauvaise taille acceptée'; end if;
 failed:=false; begin perform public.fimaac_finish_verified_original(x,r,'aal1',obj,'v1',3,h); exception when insufficient_privilege then failed:=true; end; if not failed then raise exception 'Autre acteur accepté'; end if;
 insert into auth.mfa_factors(id,user_id,factor_type,status,created_at,updated_at) values(gen_random_uuid(),u,'totp','verified',now(),now());
 failed:=false; begin perform public.fimaac_finish_verified_original(u,r,'aal1',obj,'v1',3,h); exception when insufficient_privilege then failed:=true; end; if not failed then raise exception 'MFA absent'; end if;
 execute 'set local role service_role'; doc:=public.fimaac_finish_verified_original(u,r,'aal2',obj,'v1',3,h);
 if doc<>public.fimaac_finish_verified_original(u,r,'aal2',obj,'v1',3,h) then raise exception 'Rejeu non idempotent'; end if;
 failed:=false; begin perform public.fimaac_finish_verified_original(u,r,'aal2',obj,'v1',3,sha256('xyz'::bytea)); exception when invalid_parameter_value then failed:=true; end; if not failed then raise exception 'Empreinte changée acceptée'; end if;
 execute 'reset role';
 if (select count(*) from public.fimaac_documents where storage_key=k)<>1 or (select count(*) from public.fimaac_original_verifications where request_id=r and actor_id=u)<>1 then raise exception 'Copie de métadonnées incohérente'; end if;
 perform set_config('request.jwt.claims','{"aal":"aal2"}',true); execute 'set local role authenticated'; if not public.fimaac_cancel_original_reservation(r2) then raise exception 'Annulation refusée'; end if; execute 'reset role';
 failed:=false; begin perform public.fimaac_finish_verified_original(u,r2,'aal2',obj,'v1',3,h); exception when invalid_parameter_value then failed:=true; end; if not failed then raise exception 'Annulation ignorée'; end if;
 delete from public.fimaac_company_access where organization_id=o and company_id=c and user_id=u;
 failed:=false; begin perform public.fimaac_finish_verified_original(u,r,'aal2',obj,'v1',3,h); exception when insufficient_privilege then failed:=true; end; if not failed then raise exception 'Rejeu après révocation accepté'; end if;
 if has_function_privilege('anon','public.fimaac_finish_verified_original(uuid,uuid,text,uuid,text,bigint,bytea)','execute') or has_function_privilege('authenticated','public.fimaac_finish_verified_original(uuid,uuid,text,uuid,text,bigint,bytea)','execute') then raise exception 'Fonction ouverte aux clients'; end if;
end $$;
rollback;
