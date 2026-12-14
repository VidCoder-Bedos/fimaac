"""Révocation concurrente de rôle : PostgreSQL jetable uniquement, jamais en production."""
import subprocess
import uuid


def run(sql, check=True):
    return subprocess.run(['psql', '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-c', sql],
                          text=True, capture_output=True, check=check, timeout=20)


user, org, company = (str(uuid.uuid4()) for _ in range(3))
run(f"""
insert into auth.users(id,email,email_confirmed_at) values ('{user}','{user}@example.invalid',now());
insert into public.fimaac_organizations(id,name,country_code) values ('{org}','Concurrence','TG');
insert into public.fimaac_memberships(organization_id,user_id,role) values ('{org}','{user}','admin');
insert into public.fimaac_companies(id,organization_id,name,country_code,currency_code) values ('{company}','{org}','Test','TG','XOF');
grant execute on function public.fimaac_create_company(uuid,text,text,text) to authenticated;
grant execute on function public.fimaac_create_journal(uuid,text,text) to authenticated;
""")

for name, call in [
    ('entreprise', f"public.fimaac_create_company('{org}','Test','TG','XOF')"),
    ('journal', f"public.fimaac_create_journal('{company}','AC','Achats')"),
]:
    run(f"update public.fimaac_memberships set role='admin' where organization_id='{org}' and user_id='{user}';")
    proc = subprocess.Popen(['stdbuf', '-oL', 'psql', '-X', '-qAt', '-v', 'ON_ERROR_STOP=1'],
                            stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                            text=True, bufsize=1)
    try:
        proc.stdin.write(f"""begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','{user}',true);
select {call};
select 'READY';
""")
        proc.stdin.flush()
        while True:
            line = proc.stdout.readline()
            if not line:
                raise RuntimeError('Création interrompue : ' + proc.stderr.read())
            if line.strip() == 'READY':
                break
        downgrade = f"update public.fimaac_memberships set role='viewer' where organization_id='{org}' and user_id='{user}';"
        blocked = run("set lock_timeout='300ms'; " + downgrade, check=False)
        if blocked.returncode == 0 or 'lock timeout' not in blocked.stderr:
            raise AssertionError(f'La révocation du rôle pendant la création {name} doit attendre : ' + blocked.stderr)
        proc.stdin.write("commit;\nselect 'COMMITTED';\n")
        proc.stdin.flush()
        while True:
            line = proc.stdout.readline()
            if not line:
                raise RuntimeError('Transaction interrompue : ' + proc.stderr.read())
            if line.strip() == 'COMMITTED':
                break
        run(downgrade)
        rejected = run(f"begin; set local role authenticated; select set_config('request.jwt.claim.sub','{user}',true); select {call};", check=False)
        if rejected.returncode == 0 or 'Accès refusé' not in rejected.stderr:
            raise AssertionError(f'Création {name} après révocation non refusée : ' + rejected.stderr)
        print(f'Création {name} : rôle verrouillé, puis création refusée après révocation.')
    finally:
        if proc.poll() is None:
            proc.stdin.write('\\q\n')
            proc.stdin.flush()
            proc.wait(timeout=10)
