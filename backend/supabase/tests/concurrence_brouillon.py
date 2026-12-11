"""Deux créations concurrentes identiques : base PostgreSQL jetable uniquement."""
import subprocess
import time
import uuid


def run(sql, check=True):
    return subprocess.run(['psql', '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-c', sql],
                          text=True, capture_output=True, check=check, timeout=20)


user, org, company, journal, key = (str(uuid.uuid4()) for _ in range(5))
run(f"""
insert into auth.users(id,email,email_confirmed_at) values ('{user}','{user}@example.invalid',now());
insert into public.fimaac_organizations(id,name,country_code) values ('{org}','Concurrence','TG');
insert into public.fimaac_memberships(organization_id,user_id,role) values ('{org}','{user}','owner');
insert into public.fimaac_companies(id,organization_id,name,country_code,currency_code) values ('{company}','{org}','Test','TG','XOF');
insert into public.fimaac_journals(id,organization_id,company_id,code,name) values ('{journal}','{org}','{company}','AC','Achats');
grant execute on function public.fimaac_create_entry_draft_once(uuid,uuid,date,text,jsonb) to authenticated;
""")
call = f"select public.fimaac_create_entry_draft_once('{key}','{journal}',current_date,'Test','[{{\"account_code\":\"601\",\"direction\":\"debit\",\"amount_minor\":\"1\"}}]'::jsonb);"
proc = subprocess.Popen(['stdbuf', '-oL', 'psql', '-X', '-qAt', '-v', 'ON_ERROR_STOP=1'],
                        stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, bufsize=1)
try:
    proc.stdin.write(f"begin; set local role authenticated; select set_config('request.jwt.claim.sub','{user}',true);\n{call}\nselect 'READY';\n")
    proc.stdin.flush()
    lines = []
    while True:
        line = proc.stdout.readline()
        if not line:
            raise RuntimeError('Première transaction interrompue : ' + proc.stderr.read())
        if line.strip() == 'READY':
            break
        lines.append(line.strip())
    first_id = lines[-1]
    application = 'draft_test_' + user.replace('-', '')
    waiter = subprocess.Popen(['psql', '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-c',
                               f"set application_name='{application}'; begin; set local role authenticated; select set_config('request.jwt.claim.sub','{user}',true); {call} commit;"],
                              text=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    try:
        deadline = time.monotonic() + 10
        while time.monotonic() < deadline:
            blocked = run(f"select count(*) from pg_stat_activity where application_name='{application}' and wait_event_type='Lock' and wait_event='advisory';").stdout.strip()
            if blocked == '1':
                break
            if waiter.poll() is not None:
                raise AssertionError('Le rejeu doit attendre la transaction initiale.')
            time.sleep(0.05)
        else:
            raise AssertionError('Le rejeu concurrent ne prend pas le verrou attendu.')
        proc.stdin.write('commit;\n')
        proc.stdin.flush()
        output, errors = waiter.communicate(timeout=10)
        if waiter.returncode != 0 or first_id not in output.splitlines():
            raise AssertionError('Le rejeu doit retrouver le même brouillon : ' + output + errors)
    finally:
        if waiter.poll() is None:
            waiter.kill()
            waiter.communicate(timeout=5)
    count = run(f"select count(*) from public.fimaac_entry_drafts where organization_id='{org}';").stdout.strip()
    if count != '1':
        raise AssertionError('Nombre de brouillons incorrect : ' + count)
    print('Brouillon idempotent : deux appels concurrents, un seul brouillon.')
finally:
    if proc.poll() is None:
        proc.stdin.write('\\q\n')
        proc.stdin.flush()
        proc.wait(timeout=10)
