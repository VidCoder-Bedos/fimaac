-- Contrôle consultatif uniquement : ne crée ni ne valide aucune écriture.
-- Une future validation doit reprendre ces contrôles sous verrou dans sa transaction.
create function public.fimaac_check_entry_draft(p_entry_id uuid)
returns table (line_count bigint, debit_minor text, credit_minor text, balanced boolean)
language sql stable security invoker set search_path = pg_catalog as $$
  select count(l.id),
    coalesce(sum(l.amount_minor) filter (where l.direction = 'debit'), 0)::text,
    coalesce(sum(l.amount_minor) filter (where l.direction = 'credit'), 0)::text,
    count(l.id) >= 2
      and coalesce(sum(l.amount_minor) filter (where l.direction = 'debit'), 0) > 0
      and coalesce(sum(l.amount_minor) filter (where l.direction = 'debit'), 0)
        = coalesce(sum(l.amount_minor) filter (where l.direction = 'credit'), 0)
  from public.fimaac_entry_drafts d
  join public.fimaac_memberships m on m.organization_id = d.organization_id
    and m.user_id = (select auth.uid()) and m.role in ('owner', 'admin', 'accountant')
  left join public.fimaac_entry_draft_lines l on l.organization_id = d.organization_id
    and l.company_id = d.company_id and l.entry_id = d.id
  where d.id = p_entry_id
  group by d.id;
$$;
revoke all on function public.fimaac_check_entry_draft(uuid) from public, anon, authenticated;
grant execute on function public.fimaac_check_entry_draft(uuid) to authenticated;
