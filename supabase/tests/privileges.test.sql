-- Privileges: anon gets nothing, now and for objects created later.
-- Catalog checks only, so the suite holds on a clean and on a seeded database.
begin;
select plan(9);

-- Existing objects
select is(
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'app') and has_function_privilege('anon', p.oid, 'EXECUTE'))::int,
  0, 'anon has no EXECUTE on any function in public or app');
select is(
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'app')
      and exists (select 1 from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                  where a.grantee = 0 and a.privilege_type = 'EXECUTE'))::int,
  0, 'no function in public or app is executable by PUBLIC');
select is(
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'v', 'm', 'p', 'f', 'S')
      and case c.relkind
            when 'S' then has_sequence_privilege('anon', c.oid, 'USAGE,SELECT,UPDATE')
            else has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
          end)::int,
  0, 'anon has no privileges on any table, view or sequence in public');

-- Default privileges of the role that runs migrations: objects created later
-- must not be granted to anon (or, for functions, to PUBLIC).
select is(
  (select count(*) from pg_default_acl d, aclexplode(d.defaclacl) a
    where d.defaclrole = 'postgres'::regrole
      and (d.defaclnamespace = 0 or d.defaclnamespace = 'public'::regnamespace)
      and a.grantee = 'anon'::regrole)::int,
  0, 'postgres default privileges grant nothing to anon');
select ok(
  exists (select 1 from pg_default_acl d
          where d.defaclrole = 'postgres'::regrole and d.defaclnamespace = 0 and d.defaclobjtype = 'f'
            and not exists (select 1 from aclexplode(d.defaclacl) a where a.grantee = 0)),
  'postgres default privileges no longer grant EXECUTE on new functions to PUBLIC');

-- A function and a table created now (as the migration role) stay closed to anon.
create function public.t_priv_probe() returns int language sql as $$ select 1 $$;
create table public.t_priv_probe (id int);
create sequence public.t_priv_probe_seq;
select ok(not has_function_privilege('anon', 'public.t_priv_probe()', 'EXECUTE'),
  'a new public function is not executable by anon');
select ok(not has_table_privilege('anon', 'public.t_priv_probe', 'SELECT,INSERT,UPDATE,DELETE'),
  'a new public table grants nothing to anon');
select ok(not has_sequence_privilege('anon', 'public.t_priv_probe_seq', 'USAGE,SELECT,UPDATE'),
  'a new public sequence grants nothing to anon');

-- What authenticated needs still works (behaviour is covered in the other suites).
select is(
  (select count(*) from unnest(array[
      'public.log_action(text, text, text, text, text, text, text)',
      'public.import_master_data(text, jsonb)',
      'public.reset_demo_workspace()',
      'public.unread_notification_count()',
      'public.mark_all_notifications_read()']) f(sig)
    where has_function_privilege('authenticated', f.sig, 'EXECUTE'))::int,
  5, 'authenticated keeps EXECUTE on the browser procedures');

select * from finish();
rollback;
