"""Test PostgreSQL multi-connexions sur une base jetable uniquement."""
import subprocess
import uuid


def run(sql, check=True):
    return subprocess.run(['psql', '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-c', sql],
                          text=True, capture_output=True, check=check, timeout=20)


u, o, c, j = (str(uuid.uuid4()) for _ in range(4))
run(f"""
insert into auth.users(id,email,email_confirmed_at) values ('{u}','{u}@example.invalid',now());
insert into public.fimaac_organizations(id,name,country_code) values ('{o}','Test concurrence','TG');
insert into public.fimaac_memberships(organization_id,user_id,role) values ('{o}','{u}','accountant');
insert into public.fimaac_companies(id,organization_id,name,country_code,currency_code) values ('{c}','{o}','Test','TG','XOF');
insert into public.fimaac_company_access(organization_id,company_id,user_id) values ('{o}','{c}','{u}');
insert into public.fimaac_journals(id,organization_id,company_id,code,name) values ('{j}','{o}','{c}','ACH','Achats');
grant execute on function public.fimaac_create_entry_draft(uuid,date,text,jsonb) to authenticated;
""")

proc = subprocess.Popen(['stdbuf', '-oL', 'psql', '-X', '-qAt', '-v', 'ON_ERROR_STOP=1'],
                        stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, bufsize=1)
try:
    proc.stdin.write(f"""begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','{u}',true);
select public.fimaac_create_entry_draft('{j}',current_date,'Test concurrence','[{{"account_code":"601","direction":"debit","amount_minor":"1"}}]'::jsonb);
select 'READY';
""")
    proc.stdin.flush()
    while True:
        line = proc.stdout.readline()
        if not line:
            raise RuntimeError('Session de création arrêtée : ' + proc.stderr.read())
        if line.strip() == 'READY':
            break
    blocked = run(f"set lock_timeout='300ms'; delete from public.fimaac_company_access where organization_id='{o}' and company_id='{c}' and user_id='{u}';", check=False)
    if blocked.returncode == 0 or 'lock timeout' not in blocked.stderr:
        raise AssertionError('Le retrait concurrent aurait dû attendre la fin de la création : ' + blocked.stderr)
    proc.stdin.write("commit;\nselect 'COMMITTED';\n")
    proc.stdin.flush()
    while True:
        line = proc.stdout.readline()
        if not line:
            raise RuntimeError('Transaction non terminée : ' + proc.stderr.read())
        if line.strip() == 'COMMITTED':
            break
    run(f"delete from public.fimaac_company_access where organization_id='{o}' and company_id='{c}' and user_id='{u}';")
    rejected = run(f"begin; set local role authenticated; select set_config('request.jwt.claim.sub','{u}',true); select public.fimaac_create_entry_draft('{j}',current_date,'Refus','[{{\"account_code\":\"601\",\"direction\":\"debit\",\"amount_minor\":\"1\"}}]'::jsonb);", check=False)
    if rejected.returncode == 0 or 'Accès refusé' not in rejected.stderr:
        raise AssertionError('Une création après retrait doit être refusée : ' + rejected.stderr)
    print('Concurrence : retrait bloqué pendant la création puis accès refusé après retrait.')
finally:
    if proc.poll() is None:
        proc.stdin.write('\\q\n')
        proc.stdin.flush()
        proc.wait(timeout=10)
