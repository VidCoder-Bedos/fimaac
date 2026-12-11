"""Rejouer simultanément une réservation d’original : uniquement PostgreSQL jetable."""
import subprocess
import time
import uuid


def run(sql):
    return subprocess.run(['psql', '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-c', sql],
                          text=True, capture_output=True, check=True, timeout=20)


user, key, org, company = (str(uuid.uuid4()) for _ in range(4))
run(f"insert into auth.users(id,email,email_confirmed_at) values ('{user}','{user}@example.invalid',now()); insert into public.fimaac_organizations(id,name,country_code) values ('{org}','Test','TG'); insert into public.fimaac_memberships(organization_id,user_id,role) values ('{org}','{user}','owner'); insert into public.fimaac_companies(id,organization_id,name,country_code,currency_code) values ('{company}','{org}','Test','TG','XOF'); grant execute on function public.fimaac_reserve_original(uuid,uuid,text,text,bigint) to authenticated;")
call = f"select object_key from public.fimaac_reserve_original('{key}','{company}','test.pdf','application/pdf',12);"
proc = subprocess.Popen(['stdbuf', '-oL', 'psql', '-X', '-qAt', '-v', 'ON_ERROR_STOP=1'], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, bufsize=1)
try:
    proc.stdin.write(f"begin; set local role authenticated; select set_config('request.jwt.claim.sub','{user}',true);\n{call}\nselect 'READY';\n")
    proc.stdin.flush(); lines = []
    while True:
        line = proc.stdout.readline()
        if not line: raise RuntimeError('Transaction interrompue : ' + proc.stderr.read())
        if line.strip() == 'READY': break
        lines.append(line.strip())
    first_id = lines[-1]; application = 'original_test_' + user.replace('-', '')
    waiter = subprocess.Popen(['psql', '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-c', f"set application_name='{application}'; begin; set local role authenticated; select set_config('request.jwt.claim.sub','{user}',true); {call} commit;"], text=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    try:
        deadline = time.monotonic() + 10
        while time.monotonic() < deadline:
            if run(f"select count(*) from pg_stat_activity where application_name='{application}' and wait_event_type='Lock' and wait_event='advisory';").stdout.strip() == '1': break
            if waiter.poll() is not None: raise AssertionError('Le rejeu doit attendre.')
            time.sleep(0.05)
        else: raise AssertionError('Verrou concurrent absent.')
        proc.stdin.write('commit;\n'); proc.stdin.flush()
        out, err = waiter.communicate(timeout=10)
        if waiter.returncode or first_id not in out.splitlines(): raise AssertionError(out + err)
    finally:
        if waiter.poll() is None: waiter.kill(); waiter.communicate(timeout=5)
    if run(f"select count(*) from public.fimaac_original_reservations where actor_id='{user}';").stdout.strip() != '1': raise AssertionError('Création dupliquée')
    print('Réservation idempotente : deux demandes concurrentes, une seule réservation.')
finally:
    if proc.poll() is None:
        proc.stdin.write('\\q\n'); proc.stdin.flush(); proc.wait(timeout=10)
