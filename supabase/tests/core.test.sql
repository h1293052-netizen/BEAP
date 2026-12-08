-- Core schema and security rules (Task 5).
-- Personas are simulated with `set local role` + `request.jwt.claims`; everything
-- runs inside one transaction that is rolled back at the end.
begin;
select plan(31);

-- ---------------------------------------------------------------------------
-- Fixtures (as the migration owner)
--   grace  demo  shipping_staff
--   lim    demo  shipping_head
--   dis    demo  planning_supervisor, disabled (a role that could otherwise see
--               audit rows, so "0 audit rows" is caused by `disabled`)
--   admin1 live  admin
--   live1  live  shipping_staff
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, aud, role) values
  ('11111111-1111-1111-1111-111111111111', 'grace@test.local', 'authenticated', 'authenticated'),
  ('22222222-2222-2222-2222-222222222222', 'lim@test.local', 'authenticated', 'authenticated'),
  ('33333333-3333-3333-3333-333333333333', 'admin1@test.local', 'authenticated', 'authenticated'),
  ('44444444-4444-4444-4444-444444444444', 'dis@test.local', 'authenticated', 'authenticated'),
  ('55555555-5555-5555-5555-555555555555', 'live1@test.local', 'authenticated', 'authenticated');

insert into public.profiles (id, workspace, display_name, role, disabled) values
  ('11111111-1111-1111-1111-111111111111', 'demo', 'Grace', 'shipping_staff', false),
  ('22222222-2222-2222-2222-222222222222', 'demo', 'Mr Lim', 'shipping_head', false),
  ('33333333-3333-3333-3333-333333333333', 'live', 'Admin One', 'admin', false),
  ('44444444-4444-4444-4444-444444444444', 'demo', 'Dis', 'planning_supervisor', true),
  ('55555555-5555-5555-5555-555555555555', 'live', 'Live One', 'shipping_staff', false);

-- One demo audit row from another feature (hidden from shipping staff).
insert into public.audit_log (workspace, actor_name, actor_role, feature, object, action, view)
values ('demo', 'Mai', 'planning_supervisor', 'Planning', 'PR-1', 'Seed', 'requirements');

insert into public.notifications (workspace, recipient_role, recipient_id, source, object, issue, view) values
  ('demo', null, null, 'System', 'SO-1024', 'broadcast', 'dashboard'),
  ('demo', 'shipping_head', null, 'System', 'SO-1024', 'for heads', 'approvals'),
  ('demo', null, '11111111-1111-1111-1111-111111111111', 'System', 'SO-1024', 'for grace', 'documents'),
  ('live', null, null, 'System', 'SO-9', 'live broadcast', 'dashboard');

-- ---------------------------------------------------------------------------
-- grace (demo, shipping_staff)
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select is((select count(*) from public.profiles)::int, 1, 'grace sees only her profile');
select throws_ok($$update public.profiles set role = 'admin' where id = auth.uid()$$,
  '42501', null, 'cannot change own role');
select lives_ok($$update public.profiles set lang = 'vi' where id = auth.uid()$$, 'can change own language');
select is((select lang from public.profiles where id = auth.uid()), 'vi', 'language change is saved');
select lives_ok($$select public.log_action('AI Document Checking','SO-1024','Test','a','b','r','documents')$$,
  'can log');
select throws_ok($$update public.audit_log set action = 'x'$$, null, null, 'audit_log is append-only (update)');
select throws_ok($$delete from public.audit_log$$, null, null, 'audit_log is append-only (delete)');
select throws_ok($$insert into public.audit_log (workspace, feature) values ('demo', 'AI Document Checking')$$,
  '42501', null, 'audit_log cannot be inserted into directly');
select is((select count(*) from public.audit_log)::int, 1,
  'shipping staff see only AI Document Checking audit rows');
select results_eq($$select issue from public.notifications order by id$$,
  $$values ('broadcast'), ('for grace')$$,
  'grace sees workspace-wide and her own notifications, not ones for shipping heads');
select lives_ok($$insert into public.notification_reads (notification_id, user_id)
  select id, auth.uid() from public.notifications where issue = 'broadcast'$$,
  'can mark a visible notification read');
select throws_ok($$insert into public.notification_reads (notification_id, user_id)
  select id, '22222222-2222-2222-2222-222222222222' from public.notifications where issue = 'broadcast'$$,
  '42501', null, 'cannot mark a notification read for someone else');

-- ---------------------------------------------------------------------------
-- lim (demo, shipping_head)
-- ---------------------------------------------------------------------------
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select results_eq($$select issue from public.notifications order by id$$,
  $$values ('broadcast'), ('for heads')$$,
  'role-targeted notification is visible to that role only');
select is((select count(*) from public.audit_log)::int, 2, 'shipping head sees all demo audit rows');

-- ---------------------------------------------------------------------------
-- admin1 (live, admin)
-- ---------------------------------------------------------------------------
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';

select is((select count(*) from public.audit_log)::int, 0, 'live admin cannot see demo audit');
select is((select count(*) from public.profiles)::int, 2, 'admin sees every profile in own workspace only');
select results_eq($$select issue from public.notifications$$, $$values ('live broadcast')$$,
  'live admin sees only live notifications');

-- ---------------------------------------------------------------------------
-- dis (demo, disabled)
-- ---------------------------------------------------------------------------
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}';

select is((select count(*) from public.profiles)::int, 1, 'disabled user sees exactly one profile');
select is((select disabled from public.profiles where id = auth.uid()), true,
  'disabled user can read own profile and see it is disabled');
select is((select count(*) from public.notifications)::int, 0, 'disabled user sees no notifications');
select is((select count(*) from public.audit_log)::int, 0, 'disabled user sees no audit rows');
select throws_ok($$select public.log_action('Account','dis@test.local','Signed in',null,null,null,'dashboard')$$,
  '42501', null, 'disabled user cannot write to the audit log');

-- ---------------------------------------------------------------------------
-- anon
-- ---------------------------------------------------------------------------
reset role;
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';

select throws_ok($$select public.log_action('AI Document Checking','SO-1024','Test','a','b','r','documents')$$,
  '42501', null, 'anon cannot call log_action');
select throws_ok($$select count(*) from public.profiles$$, '42501', null, 'anon cannot read profiles');

-- ---------------------------------------------------------------------------
-- Owner and catalog checks
-- ---------------------------------------------------------------------------
reset role;

select is(
  (select format('%s|%s|%s|%s', workspace, actor_id, actor_name, actor_role)
     from public.audit_log where object = 'SO-1024'),
  'demo|11111111-1111-1111-1111-111111111111|Grace|shipping_staff',
  'log_action takes workspace, id, name and role from the caller profile');
select throws_ok($$update public.audit_log set action = 'x'$$, 'P0001', 'audit_log is append-only',
  'table owner cannot update audit_log (trigger)');
select throws_ok($$delete from public.audit_log$$, 'P0001', 'audit_log is append-only',
  'table owner cannot delete from audit_log (trigger)');
select throws_ok($$truncate public.audit_log$$, 'P0001', 'audit_log is append-only',
  'table owner cannot truncate audit_log (trigger)');
select is(
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity)::int,
  0, 'row level security is enabled on every public table');
select is(
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('app', 'public') and p.prosecdef
      and not coalesce('search_path=""' = any(p.proconfig), false))::int,
  0, 'every security definer function pins search_path to empty');
select is(
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'
      and has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE'))::int,
  0, 'anon has no privileges on public tables');

select * from finish();
rollback;
