-- Core schema and security rules (Task 5).
-- Personas are simulated with `set local role` + `request.jwt.claims`; everything
-- runs inside one transaction that is rolled back at the end.
--
-- The suite must pass on a clean database and on a seeded one (demo personas,
-- shared demo history, e2e rows). Every count is therefore scoped to this
-- file's own rows: fixture uuids, or the markers T-CORE-SO / T-CORE-PR (audit
-- objects) and T-CORE-N (notification objects). Global checks are only made
-- where they hold for any data (e.g. "no row from another workspace").
begin;
select plan(48);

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

-- One demo audit row from another feature (hidden from shipping staff). It is
-- also the marker row for the "live admin cannot see demo audit" leak test.
insert into public.audit_log (workspace, actor_name, actor_role, feature, object, action, view)
values ('demo', 'Mai', 'planning_supervisor', 'Planning', 'T-CORE-PR', 'Seed', 'requirements');

insert into public.notifications (workspace, recipient_role, recipient_id, source, object, issue, view) values
  ('demo', null, null, 'System', 'T-CORE-N', 'broadcast', 'dashboard'),
  ('demo', 'shipping_head', null, 'System', 'T-CORE-N', 'for heads', 'approvals'),
  ('demo', null, '11111111-1111-1111-1111-111111111111', 'System', 'T-CORE-N', 'for grace', 'documents'),
  ('live', null, null, 'System', 'T-CORE-N', 'live broadcast', 'dashboard');

-- Id of the role-targeted notification, for a read-marker test as grace (who cannot see it).
do $$
begin
  perform set_config('test.heads_notification_id',
    (select id::text from public.notifications where object = 'T-CORE-N' and issue = 'for heads'), true);
end
$$;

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
select lives_ok($$select public.log_action(feature => 'AI Document Checking', object => 'T-CORE-SO', action => 'Test',
  original => 'a', effective => 'b', reason => 'r', view => 'documents')$$,
  'can log');
select lives_ok($$select public.log_action(feature => 'AI Document Checking', object => 'T-CORE-DEF',
  action => 'Defaults', view => 'documents')$$,
  'can log with original, effective and reason omitted');
select throws_ok($$update public.audit_log set action = 'x'$$, null, null, 'audit_log is append-only (update)');
select throws_ok($$delete from public.audit_log$$, null, null, 'audit_log is append-only (delete)');
select throws_ok($$insert into public.audit_log (workspace, feature) values ('demo', 'AI Document Checking')$$,
  '42501', null, 'audit_log cannot be inserted into directly');
select results_eq($$select feature from public.audit_log where object in ('T-CORE-SO', 'T-CORE-PR')$$,
  $$values ('AI Document Checking')$$,
  'shipping staff see the AI Document Checking test row, not the planning one');
select is((select count(*) from public.audit_log where feature is distinct from 'AI Document Checking')::int, 0,
  'shipping staff see no audit rows from other features at all');
select results_eq($$select issue from public.notifications where object = 'T-CORE-N' order by id$$,
  $$values ('broadcast'), ('for grace')$$,
  'grace sees workspace-wide and her own notifications, not ones for shipping heads');
select lives_ok($$insert into public.notification_reads (notification_id, user_id)
  select id, auth.uid() from public.notifications where object = 'T-CORE-N' and issue = 'broadcast'$$,
  'can mark a visible notification read');
select throws_ok($$insert into public.notification_reads (notification_id, user_id)
  select id, '22222222-2222-2222-2222-222222222222' from public.notifications where object = 'T-CORE-N' and issue = 'broadcast'$$,
  '42501', null, 'cannot mark a notification read for someone else');
select throws_ok($$insert into public.notification_reads (notification_id)
  values (current_setting('test.heads_notification_id')::bigint)$$,
  '42501', null, 'cannot mark read a notification addressed to another role');

-- ---------------------------------------------------------------------------
-- lim (demo, shipping_head)
-- ---------------------------------------------------------------------------
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select results_eq($$select issue from public.notifications where object = 'T-CORE-N' order by id$$,
  $$values ('broadcast'), ('for heads')$$,
  'role-targeted notification is visible to that role only');
select is((select count(*) from public.audit_log where object in ('T-CORE-SO', 'T-CORE-PR'))::int, 2,
  'shipping head sees the demo audit rows of every feature');

-- ---------------------------------------------------------------------------
-- admin1 (live, admin)
-- ---------------------------------------------------------------------------
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';

select is((select count(*) from public.audit_log where object = 'T-CORE-PR')::int, 0,
  'live admin cannot see the demo audit marker row');
select is((select count(*) from public.audit_log where workspace <> 'live')::int, 0,
  'live admin sees no audit rows outside the live workspace');
select is((select count(*) from public.profiles where id in (
    '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222',
    '33333333-3333-3333-3333-333333333333', '44444444-4444-4444-4444-444444444444',
    '55555555-5555-5555-5555-555555555555'))::int, 2,
  'admin sees both live test profiles and none of the demo ones');
select is((select count(*) from public.profiles where workspace <> 'live')::int, 0,
  'admin sees no profile outside own workspace');
select results_eq($$select issue from public.notifications where object = 'T-CORE-N'$$, $$values ('live broadcast')$$,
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
select throws_ok($$select public.log_action(feature => 'Account', object => 'dis@test.local', action => 'Signed in', view => 'dashboard')$$,
  '42501', null, 'disabled user cannot write to the audit log');
select throws_ok($$insert into public.notifications (workspace, source, object, issue, view)
  values ('demo', 'Test', 'T-CORE-N', 'from dis', 'dashboard')$$,
  '42501', null, 'disabled user cannot create notifications');

-- ---------------------------------------------------------------------------
-- grace writes (after the read checks above, so their counts are unaffected)
-- ---------------------------------------------------------------------------
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select lives_ok($$insert into public.notifications (workspace, source, object, issue, view)
  values ('demo', 'Test', 'T-CORE-N', 'grace broadcast', 'dashboard')$$,
  'active user can create a notification in own workspace');
select throws_ok($$insert into public.notifications (workspace, source, object, issue, view)
  values ('live', 'Test', 'T-CORE-N', 'cross workspace', 'dashboard')$$,
  '42501', null, 'cannot create a notification in another workspace');
select lives_ok($$insert into public.notifications (workspace, recipient_id, source, object, issue, view)
  values ('demo', '22222222-2222-2222-2222-222222222222', 'Test', 'T-CORE-N', 'grace to lim', 'approvals')$$,
  'can address a notification to a profile in own workspace');
select throws_ok($$insert into public.notifications (workspace, recipient_id, source, object, issue, view)
  values ('demo', '55555555-5555-5555-5555-555555555555', 'Test', 'T-CORE-N', 'grace to live1', 'dashboard')$$,
  '42501', null, 'cannot address a notification to a profile in another workspace');
select throws_ok($$insert into public.notifications (workspace, sender_id, source, object, issue, view)
  values ('demo', '22222222-2222-2222-2222-222222222222', 'Test', 'T-CORE-N', 'spoofed', 'dashboard')$$,
  '42501', null, 'cannot set the notification sender');
select throws_ok($$select public.log_action(feature => 'AI Document Checking', object => 'T-CORE-SO', action => 'Test',
  reason => repeat('x', 2001), view => 'documents')$$,
  '23514', null, 'oversized audit reason is rejected');

-- ---------------------------------------------------------------------------
-- anon
-- ---------------------------------------------------------------------------
reset role;
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';

select throws_ok($$select public.log_action(feature => 'AI Document Checking', object => 'T-CORE-SO', action => 'Test',
  original => 'a', effective => 'b', reason => 'r', view => 'documents')$$,
  '42501', null, 'anon cannot call log_action');
select throws_ok($$select count(*) from public.profiles$$, '42501', null, 'anon cannot read profiles');

-- ---------------------------------------------------------------------------
-- Owner and catalog checks
-- ---------------------------------------------------------------------------
reset role;

select is((select workspace::text from public.audit_log where object = 'T-CORE-PR'), 'demo',
  'the demo audit marker row exists (so the live admin leak test above is meaningful)');
select is(
  (select format('%s|%s|%s|%s', workspace, actor_id, actor_name, actor_role)
     from public.audit_log where object = 'T-CORE-SO'),
  'demo|11111111-1111-1111-1111-111111111111|Grace|shipping_staff',
  'log_action takes workspace, id, name and role from the caller profile');
select is(
  (select format('%s|%s|%s|%s', original, effective, reason, view) from public.audit_log where object = 'T-CORE-SO'),
  'a|b|r|documents', 'log_action stores the named arguments');
select is(
  (select format('%s|%s|%s', original is null, effective is null, reason is null)
     from public.audit_log where object = 'T-CORE-DEF'),
  't|t|t', 'omitted original, effective and reason are stored as null');
select is(
  (select string_agg(format('%s:%s', issue, sender_id), ',' order by id)
     from public.notifications where object = 'T-CORE-N' and issue in ('grace broadcast', 'grace to lim')),
  'grace broadcast:11111111-1111-1111-1111-111111111111,grace to lim:11111111-1111-1111-1111-111111111111',
  'notification sender is recorded from the caller');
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
    where n.nspname = 'public' and c.relkind in ('r', 'S')
      and case c.relkind
            when 'r' then has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
            else has_sequence_privilege('anon', c.oid, 'USAGE,SELECT,UPDATE')
          end)::int,
  0, 'anon has no privileges on public tables or sequences');
select is(
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'S'
      and case when c.relkind = 'S'
            then has_sequence_privilege('authenticated', c.oid, 'USAGE,SELECT,UPDATE') end)::int,
  0, 'authenticated has no direct privileges on public sequences');

select * from finish();
rollback;
