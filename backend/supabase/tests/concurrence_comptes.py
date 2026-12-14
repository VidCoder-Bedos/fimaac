"""Idempotence et unicité des comptes sur PostgreSQL jetable seulement."""
import subprocess
import time
import uuid


def run(sql):
    r = subprocess.run(['psql','-X','-qAt','-v','ON_ERROR_STOP=1','-c',sql], text=True, capture_output=True, timeout=20)
    if r.returncode: raise RuntimeError('PostgreSQL : '+r.stderr)
    return r


u,v,org,company,request=(str(uuid.uuid4()) for _ in range(5))
run(f"""
insert into auth.users(id,email,email_confirmed_at) values('{u}','{u}@example.invalid',now()),('{v}','{v}@example.invalid',now());
insert into public.fimaac_organizations(id,name,country_code) values('{org}','Test','TG');
insert into public.fimaac_memberships(organization_id,user_id,role) values('{org}','{u}','owner'),('{org}','{v}','admin');
insert into public.fimaac_companies(id,organization_id,name,country_code,currency_code) values('{company}','{org}','Test','TG','XOF');
grant execute on function public.fimaac_create_chart_account_once(uuid,uuid,text,text) to authenticated;
""")
call=f"select public.fimaac_create_chart_account_once('{company}','{request}','401','Fournisseurs');"
proc=subprocess.Popen(['stdbuf','-oL','psql','-X','-qAt','-v','ON_ERROR_STOP=1'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True,bufsize=1)
children=[]
try:
    proc.stdin.write(f"begin; set local role authenticated; select set_config('request.jwt.claim.sub','{u}',true);\n{call}\nselect 'READY';\n"); proc.stdin.flush(); lines=[]
    while True:
        line=proc.stdout.readline()
        if not line: raise RuntimeError('Transaction interrompue : '+proc.stderr.read())
        if line.strip()=='READY': break
        lines.append(line.strip())
    account=lines[-1]; names=['chart_'+u.replace('-','')+suffix for suffix in ('_replay','_duplicate')]
    actions=[(u,call),(v,f"select public.fimaac_create_chart_account_once('{company}','{uuid.uuid4()}','401','Autre');")]
    for name,(actor,action) in zip(names,actions):
        sql=f"set application_name='{name}'; begin; set local role authenticated; select set_config('request.jwt.claim.sub','{actor}',true); {action} commit;"
        children.append(subprocess.Popen(['psql','-X','-qAt','-v','ON_ERROR_STOP=1','-c',sql],stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True))
    deadline=time.monotonic()+10
    while time.monotonic()<deadline:
        count=run("select count(*) from pg_stat_activity where application_name in ("+','.join("'"+n+"'" for n in names)+") and wait_event_type='Lock' and wait_event='advisory';").stdout.strip()
        if count=='2': break
        if any(c.poll() is not None for c in children): raise AssertionError('Les demandes concurrentes doivent attendre.')
        time.sleep(.05)
    else: raise AssertionError('Verrous concurrents non observés.')
    proc.stdin.write('commit;\n'); proc.stdin.flush(); results=[c.communicate(timeout=10) for c in children]
    if children[0].returncode or account not in results[0][0].splitlines(): raise AssertionError('Rejeu incorrect : '+str(results[0]))
    if children[1].returncode==0: raise AssertionError('Code dupliqué accepté.')
    if run(f"select count(*) from public.fimaac_chart_accounts where company_id='{company}' and code='401';").stdout.strip()!='1': raise AssertionError('Comptes dupliqués.')
    print('Compte unique, rejeu idempotent et conflit entre administrateurs vérifiés.')
finally:
    for child in children:
        if child.poll() is None: child.kill(); child.communicate(timeout=5)
    if proc.poll() is None: proc.stdin.write('\\q\n'); proc.stdin.flush(); proc.wait(timeout=10)
