"""Contrepassation concurrente et clôture sur base PostgreSQL jetable."""
import subprocess
import time
import uuid


def run(sql):
    result = subprocess.run(['psql','-X','-qAt','-v','ON_ERROR_STOP=1','-c',sql], text=True, capture_output=True, timeout=20)
    if result.returncode: raise RuntimeError('PostgreSQL : ' + result.stderr)
    return result


u, org, company, journal, draft, period, request = (str(uuid.uuid4()) for _ in range(7))
run(f"""
insert into auth.users(id,email,email_confirmed_at) values('{u}','{u}@example.invalid',now());
insert into public.fimaac_organizations(id,name,country_code) values('{org}','Test','TG');
insert into public.fimaac_memberships(organization_id,user_id,role) values('{org}','{u}','owner');
insert into public.fimaac_companies(id,organization_id,name,country_code,currency_code) values('{company}','{org}','Test','TG','XOF');
insert into public.fimaac_chart_accounts(organization_id,company_id,code,label,created_by) values('{org}','{company}','401','Fournisseurs','{u}'),('{org}','{company}','601','Achats','{u}');
insert into public.fimaac_journals(id,organization_id,company_id,code,name) values('{journal}','{org}','{company}','AC','Achats');
insert into public.fimaac_entry_drafts(id,organization_id,company_id,journal_id,entry_date,label,created_by) values('{draft}','{org}','{company}','{journal}','2026-05-01','Test','{u}');
insert into public.fimaac_entry_draft_lines(organization_id,company_id,entry_id,line_number,account_code,direction,amount_minor) values('{org}','{company}','{draft}',1,'401','credit',123),('{org}','{company}','{draft}',2,'601','debit',123);
insert into public.fimaac_periods(id,organization_id,company_id,starts_on,ends_on,created_by) values('{period}','{org}','{company}','2026-01-01','2026-12-31','{u}');
grant execute on function public.fimaac_post_draft(uuid,uuid,uuid,text,boolean),public.fimaac_reverse_entry(uuid,uuid,date,text,uuid,boolean),public.fimaac_close_period(uuid) to authenticated;
""")
digest=run(f"select public.fimaac_draft_digest('{draft}');").stdout.strip()
source=run(f"begin; set local role authenticated; select set_config('request.jwt.claim.sub','{u}',true); select public.fimaac_post_draft('{draft}','{period}','{uuid.uuid4()}','{digest}',true); commit;").stdout.strip().splitlines()[-1]
call=f"select public.fimaac_reverse_entry('{source}','{period}','2026-06-01','Correction','{request}',true);"
proc=subprocess.Popen(['stdbuf','-oL','psql','-X','-qAt','-v','ON_ERROR_STOP=1'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True,bufsize=1)
children=[]
try:
    proc.stdin.write(f"begin; set local role authenticated; select set_config('request.jwt.claim.sub','{u}',true);\n{call}\nselect 'READY';\n"); proc.stdin.flush(); lines=[]
    while True:
        line=proc.stdout.readline()
        if not line: raise RuntimeError('Transaction interrompue : '+proc.stderr.read())
        if line.strip()=='READY': break
        lines.append(line.strip())
    correction=lines[-1]; names=['reversal_'+u.replace('-','')+suffix for suffix in ('_replay','_other','_close')]
    actions=[call,f"select public.fimaac_reverse_entry('{source}','{period}','2026-06-01','Correction','{uuid.uuid4()}',true);",f"select public.fimaac_close_period('{period}');"]
    for name,action in zip(names,actions):
        sql=f"set application_name='{name}'; begin; set local role authenticated; select set_config('request.jwt.claim.sub','{u}',true); {action} commit;"
        children.append(subprocess.Popen(['psql','-X','-qAt','-v','ON_ERROR_STOP=1','-c',sql],stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True))
    deadline=time.monotonic()+10
    while time.monotonic()<deadline:
        waiting=run("select count(*) from pg_stat_activity where application_name in ("+','.join("'"+n+"'" for n in names)+") and wait_event_type='Lock';").stdout.strip()
        if waiting=='3': break
        if any(child.poll() is not None for child in children): raise AssertionError('Une opération n’attend pas le verrou.')
        time.sleep(.05)
    else: raise AssertionError('Attentes concurrentes non observées.')
    proc.stdin.write('commit;\n'); proc.stdin.flush(); results=[child.communicate(timeout=10) for child in children]
    if children[0].returncode or correction not in results[0][0].splitlines(): raise AssertionError('Rejeu incorrect : '+str(results[0]))
    if children[1].returncode==0: raise AssertionError('Deux contrepassations acceptées.')
    if children[2].returncode or 't' not in results[2][0].splitlines(): raise AssertionError('Clôture incorrecte : '+str(results[2]))
    if run(f"select count(*) from public.fimaac_posted_entries where reversal_of='{source}';").stdout.strip()!='1': raise AssertionError('Contrepassation dupliquée.')
    if run(f"select entry_number from public.fimaac_posted_entries where id='{correction}';").stdout.strip()!='2': raise AssertionError('Numérotation incorrecte.')
    if run(f"select count(*) from public.fimaac_posted_lines where entry_id='{correction}';").stdout.strip()!='2': raise AssertionError('Lignes manquantes.')
    print('Contrepassation unique, rejeu, numérotation et clôture concurrents vérifiés.')
finally:
    for child in children:
        if child.poll() is None: child.kill(); child.communicate(timeout=5)
    if proc.poll() is None: proc.stdin.write('\\q\n'); proc.stdin.flush(); proc.wait(timeout=10)
