"""Quota concurrent uniquement sur la base PostgreSQL jetable de CI."""
import subprocess
import uuid


def run(sql, check=True):
    return subprocess.run(['psql', '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-c', sql],
                          text=True, capture_output=True, check=check, timeout=20)


user = str(uuid.uuid4())
run(f"""
insert into auth.users(id,email,email_confirmed_at) values ('{user}','{user}@example.invalid',now());
grant execute on function public.fimaac_create_organization(text,text) to authenticated;
begin; set local role authenticated;
select set_config('request.jwt.claim.sub','{user}',true);
select public.fimaac_create_organization('Test 1','TG');
select public.fimaac_create_organization('Test 2','TG');
select public.fimaac_create_organization('Test 3','TG');
select public.fimaac_create_organization('Test 4','TG');
commit;
""")
proc = subprocess.Popen(['stdbuf', '-oL', 'psql', '-X', '-qAt', '-v', 'ON_ERROR_STOP=1'],
                        stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                        text=True, bufsize=1)
try:
    proc.stdin.write(f"""begin; set local role authenticated;
select set_config('request.jwt.claim.sub','{user}',true);
select public.fimaac_create_organization('Dernière place','TG');
select 'READY';
""")
    proc.stdin.flush()
    while True:
        line = proc.stdout.readline()
        if not line:
            raise RuntimeError('Première transaction interrompue : ' + proc.stderr.read())
        if line.strip() == 'READY':
            break
    create = f"begin; set local role authenticated; select set_config('request.jwt.claim.sub','{user}',true); select public.fimaac_create_organization('Concurrent','TG');"
    waiting = run("set lock_timeout='300ms'; " + create, check=False)
    if waiting.returncode == 0 or 'lock timeout' not in waiting.stderr:
        raise AssertionError('La création concurrente aurait dû attendre : ' + waiting.stderr)
    proc.stdin.write("commit;\nselect 'COMMITTED';\n")
    proc.stdin.flush()
    while True:
        line = proc.stdout.readline()
        if not line:
            raise RuntimeError('Commit interrompu : ' + proc.stderr.read())
        if line.strip() == 'COMMITTED':
            break
    rejected = run(create, check=False)
    if rejected.returncode == 0 or 'Limite de création atteinte' not in rejected.stderr:
        raise AssertionError('Le quota aurait dû refuser la création concurrente : ' + rejected.stderr)
    count = run(f"select count(*) from public.fimaac_security_events where actor_id='{user}' and event_type='organization_created';").stdout.strip()
    if count != '5':
        raise AssertionError('Nombre de créations incorrect : ' + count)
    print('Quota concurrent : dernière place sérialisée et requête suivante refusée.')
finally:
    if proc.poll() is None:
        proc.stdin.write('\\q\n')
        proc.stdin.flush()
        proc.wait(timeout=10)
