"""Sérialisation finalisation/rejeu/annulation sur PostgreSQL jetable seulement."""
import subprocess
import time
import uuid


def run(sql):
    return subprocess.run(['psql', '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-c', sql], text=True, capture_output=True, check=True, timeout=20)


user, org, company, request, obj = (str(uuid.uuid4()) for _ in range(5))
run(f"""
insert into auth.users(id,email,email_confirmed_at) values ('{user}','{user}@example.invalid',now());
insert into public.fimaac_organizations(id,name,country_code) values ('{org}','Concurrence','TG');
insert into public.fimaac_memberships(organization_id,user_id,role) values ('{org}','{user}','owner');
insert into public.fimaac_companies(id,organization_id,name,country_code,currency_code) values ('{company}','{org}','Test','TG','XOF');
grant execute on function public.fimaac_reserve_original(uuid,uuid,text,text,bigint),public.fimaac_cancel_original_reservation(uuid) to authenticated;
""")
key = run(f"begin; set local role authenticated; select set_config('request.jwt.claim.sub','{user}',true); select object_key from public.fimaac_reserve_original('{request}','{company}','A.pdf','application/pdf',3); commit;").stdout.strip().splitlines()[-1]
run(f"insert into storage.objects(id,bucket_id,name,version,metadata) values ('{obj}','fimaac-originals','{key}','v1','{{\"size\":3}}');")
call = f"select public.fimaac_finish_verified_original('{user}','{request}','aal1','{obj}','v1',3,sha256('abc'::bytea));"
proc = subprocess.Popen(['stdbuf','-oL','psql','-X','-qAt','-v','ON_ERROR_STOP=1'], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, bufsize=1)
try:
    proc.stdin.write(f"begin; set local role service_role;\n{call}\nselect 'READY';\n")
    proc.stdin.flush(); lines=[]
    while True:
        line=proc.stdout.readline()
        if not line: raise RuntimeError('Finalisation interrompue : ' + proc.stderr.read())
        if line.strip()=='READY': break
        lines.append(line.strip())
    first_id=lines[-1]
    applications = ['finish_' + user.replace('-',''), 'cancel_' + user.replace('-','')]
    replay = subprocess.Popen(['psql','-X','-qAt','-v','ON_ERROR_STOP=1','-c',f"set application_name='{applications[0]}'; begin; set local role service_role; {call} commit;"], stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
    cancel = subprocess.Popen(['psql','-X','-qAt','-v','ON_ERROR_STOP=1','-c',f"set application_name='{applications[1]}'; begin; set local role authenticated; select set_config('request.jwt.claim.sub','{user}',true); select public.fimaac_cancel_original_reservation('{request}'); commit;"], stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
    try:
        deadline=time.monotonic()+10
        while time.monotonic()<deadline:
            count=run(f"select count(*) from pg_stat_activity where application_name in ('{applications[0]}','{applications[1]}') and wait_event_type='Lock' and wait_event='advisory';").stdout.strip()
            if count=='2': break
            if replay.poll() is not None or cancel.poll() is not None: raise AssertionError('Les opérations doivent attendre le verrou acteur.')
            time.sleep(.05)
        else: raise AssertionError('Concurrence non observée.')
        proc.stdin.write('commit;\n'); proc.stdin.flush()
        replay_out,replay_err=replay.communicate(timeout=10); cancel_out,cancel_err=cancel.communicate(timeout=10)
        if replay.returncode or first_id not in replay_out.splitlines(): raise AssertionError('Rejeu incorrect : '+replay_out+replay_err)
        if cancel.returncode or 'f' not in cancel_out.splitlines(): raise AssertionError('Annulation après finalisation acceptée : '+cancel_out+cancel_err)
    finally:
        for child in (replay,cancel):
            if child.poll() is None: child.kill(); child.communicate(timeout=5)
    if run(f"select count(*) from public.fimaac_documents where company_id='{company}';").stdout.strip()!='1': raise AssertionError('Document dupliqué')
    print('Finalisation : un document, rejeu identique et annulation tardive refusée.')
finally:
    if proc.poll() is None: proc.stdin.write('\\q\n'); proc.stdin.flush(); proc.wait(timeout=10)
