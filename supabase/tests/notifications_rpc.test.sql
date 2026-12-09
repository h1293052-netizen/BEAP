-- Server-side unread count and "mark all read" (security invoker, RLS applies).
-- Must pass on a clean and on a seeded database: counts are deltas from each
-- user's own count before this file's rows (marker T-NRPC) were added.
begin;
select plan(17);

insert into auth.users (id, email, aud, role) values
  ('11111111-1111-1111-1111-111111111111', 'grace@test.local', 'authenticated', 'authenticated'),
  ('22222222-2222-2222-2222-222222222222', 'lim@test.local', 'authenticated', 'authenticated'),
  ('33333333-3333-3333-3333-333333333333', 'admin1@test.local', 'authenticated', 'authenticated'),
  ('44444444-4444-4444-4444-444444444444', 'dis@test.local', 'authenticated', 'authenticated');

insert into public.profiles (id, workspace, display_name, role, disabled) values
  ('11111111-1111-1111-1111-111111111111', 'demo', 'Grace', 'shipping_staff', false),
  ('22222222-2222-2222-2222-222222222222', 'demo', 'Mr Lim', 'shipping_head', false),
  ('33333333-3333-3333-3333-333333333333', 'live', 'Admin One', 'admin', false),
  ('44444444-4444-4444-4444-444444444444', 'demo', 'Dis', 'planning_supervisor', true);

-- Each user's unread count before the fixture notifications exist.
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
do $$ begin perform set_config('test.grace0', public.unread_notification_count()::text, true); end $$;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
do $$ begin perform set_config('test.lim0', public.unread_notification_count()::text, true); end $$;
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
do $$ begin perform set_config('test.admin0', public.unread_notification_count()::text, true); end $$;
reset role;

insert into public.notifications (workspace, recipient_role, recipient_id, source, object, issue, view) values
  ('demo', null, null, 'System', 'T-NRPC', 'broadcast', 'dashboard'),
  ('demo', 'shipping_head', null, 'System', 'T-NRPC', 'for heads', 'approvals'),
  ('demo', null, '11111111-1111-1111-1111-111111111111', 'System', 'T-NRPC', 'for grace', 'documents'),
  ('live', null, null, 'System', 'T-NRPC', 'live broadcast', 'dashboard');
insert into public.notification_reads (notification_id, user_id)
  select id, '11111111-1111-1111-1111-111111111111' from public.notifications
  where object = 'T-NRPC' and issue = 'for grace';

-- ---------------------------------------------------------------------------
-- unread_notification_count
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select is(public.unread_notification_count(), current_setting('test.grace0')::int + 1,
  'grace: +1 (broadcast unread; her own one is read; the heads one and the live one are not hers)');

set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is(public.unread_notification_count(), current_setting('test.lim0')::int + 2,
  'shipping head: +2 (broadcast and the role-targeted one)');

set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select is(public.unread_notification_count(), current_setting('test.admin0')::int + 1,
  'live admin: +1 (only the live notification; demo ones are invisible)');

set local request.jwt.claims = '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}';
select is(public.unread_notification_count(), 0, 'disabled user: 0');

-- ---------------------------------------------------------------------------
-- mark_all_notifications_read
-- ---------------------------------------------------------------------------
select is(public.mark_all_notifications_read(), 0, 'disabled user marks nothing');

set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select is(public.mark_all_notifications_read(), current_setting('test.grace0')::int + 1,
  'grace marks every unread notification she can see');
select is(public.unread_notification_count(), 0, 'grace has nothing unread afterwards');
select is(public.mark_all_notifications_read(), 0, 'marking all read again changes nothing');

set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is(public.unread_notification_count(), current_setting('test.lim0')::int + 2,
  'another user in the same workspace is unaffected');
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select is(public.unread_notification_count(), current_setting('test.admin0')::int + 1,
  'a user in the other workspace is unaffected');

reset role;
select is(
  (select count(*) from public.notification_reads r join public.notifications n on n.id = r.notification_id
    where n.object = 'T-NRPC' and r.user_id = '11111111-1111-1111-1111-111111111111')::int,
  2, 'grace now has read markers for exactly her two visible test notifications');
select is(
  (select count(*) from public.notification_reads r join public.notifications n on n.id = r.notification_id
    where n.object = 'T-NRPC' and n.workspace = 'live'
      and r.user_id = '11111111-1111-1111-1111-111111111111')::int,
  0, 'no read marker for a notification in the other workspace');
select is(
  (select count(*) from public.notification_reads where user_id = '44444444-4444-4444-4444-444444444444')::int,
  0, 'the disabled user got no read markers');

-- ---------------------------------------------------------------------------
-- anon and catalog
-- ---------------------------------------------------------------------------
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select throws_ok($$select public.unread_notification_count()$$, '42501', null, 'anon cannot count');
select throws_ok($$select public.mark_all_notifications_read()$$, '42501', null, 'anon cannot mark all read');

reset role;
select is(
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('unread_notification_count', 'mark_all_notifications_read')
      and not p.prosecdef and 'search_path=""' = any (p.proconfig))::int,
  2, 'both functions are security invoker with a pinned search_path');
select is(
  (select string_agg(r || ':' || has_function_privilege(r, f, 'EXECUTE'), ',' order by f, r)
     from unnest(array['public.unread_notification_count()', 'public.mark_all_notifications_read()']) f,
          unnest(array['anon', 'authenticated', 'service_role']) r),
  'anon:false,authenticated:true,service_role:false,anon:false,authenticated:true,service_role:false',
  'EXECUTE is granted to authenticated only');

select * from finish();
rollback;
