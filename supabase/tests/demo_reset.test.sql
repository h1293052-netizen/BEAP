-- Demo workspace reset (Task 7).
-- Must pass on a clean and on a seeded database. Demo-workspace counts are exact
-- because the reset replaces every demo row; live rows are checked through the
-- marker T-RESET-LIVE, and actor ids through the profile the reset resolves
-- (the oldest demo profile with that name: the seeded one, if there is one).
begin;
select plan(23);

insert into auth.users (id, email, aud, role) values
  ('11111111-1111-1111-1111-111111111111', 'grace@test.local', 'authenticated', 'authenticated'),
  ('22222222-2222-2222-2222-222222222222', 'minh@test.local', 'authenticated', 'authenticated'),
  ('33333333-3333-3333-3333-333333333333', 'admin1@test.local', 'authenticated', 'authenticated'),
  ('44444444-4444-4444-4444-444444444444', 'dis@test.local', 'authenticated', 'authenticated');

insert into public.profiles (id, workspace, display_name, role, disabled) values
  ('11111111-1111-1111-1111-111111111111', 'demo', 'Grace', 'shipping_staff', false),
  ('22222222-2222-2222-2222-222222222222', 'demo', 'Minh', 'planner', false),
  ('33333333-3333-3333-3333-333333333333', 'live', 'Admin One', 'admin', false),
  ('44444444-4444-4444-4444-444444444444', 'demo', 'Disabled', 'warehouse', true);

-- live rows that a demo reset must not touch
insert into public.customers (workspace, code, name) values ('live', 'T-RESET-LIVE', 'Live customer');
insert into public.audit_log (workspace, actor_name, feature, object, action) values ('live', 'x', 'AI Document Checking', 'T-RESET-LIVE', 'live action');
insert into public.notifications (workspace, source, object, issue) values ('live', 'Material Planning', 'T-RESET-LIVE', 'live notice');
-- stale demo rows that must be wiped
insert into public.customers (workspace, code, name) values ('demo', 'OLD', 'Old');
insert into public.audit_log (workspace, actor_name, feature, action) values ('demo', 'x', 'AI Document Checking', 'stale');

set local role authenticated;
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select throws_ok($$select public.reset_demo_workspace()$$, '42501', null, 'live admin cannot reset the demo workspace');

set local request.jwt.claims = '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}';
select throws_ok($$select public.reset_demo_workspace()$$, '42501', null, 'disabled demo user cannot reset');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-000000000000","role":"authenticated"}';
select throws_ok($$select public.reset_demo_workspace()$$, '42501', null, 'user without profile cannot reset');

reset role;
select is((select count(*) from public.audit_log where workspace = 'demo' and action = 'stale')::int, 1, 'failed resets changed nothing');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select lives_ok($$select public.reset_demo_workspace()$$, 'demo user resets');
select lives_ok($$select public.reset_demo_workspace()$$, 'demo user resets twice in a row');

reset role;
select is((select count(*) from public.audit_log where workspace = 'demo')::int, 2, 'exactly 2 seed audit rows');
select is((select count(*) from public.notifications where workspace = 'demo')::int, 3, 'exactly 3 seed notifications');
select is((select count(*) from public.customers where workspace = 'demo')::int, 1, 'stale demo customer replaced');
select is((select count(*) from public.products where workspace = 'demo')::int, 3, '3 products');
select is((select count(*) from public.order_lines where workspace = 'demo')::int, 1, '1 order line');
select is((select count(*) from public.sites where workspace = 'demo')::int, 2, '2 sites');
select is((select actor_id from public.audit_log where actor_name = 'Grace' and workspace = 'demo'),
  (select id from public.profiles where workspace = 'demo' and display_name = 'Grace' order by created_at limit 1),
  'audit actor_id resolved to the Grace profile');
select ok((select actor_id from public.audit_log where actor_name = 'Grace' and workspace = 'demo') is not null,
  'audit actor_id is set');
select is((select actor_role::text from public.audit_log where actor_name = 'Minh' and workspace = 'demo'),
  'planner', 'Minh audit role is planner');
select is((select to_char(created_at at time zone 'Asia/Singapore', 'YYYY-MM-DD HH24:MI') from public.audit_log where actor_name = 'Grace' and workspace = 'demo'),
  '2026-11-18 09:10', 'seed audit time is 18 Nov 09:10 SGT');
select is((select unit_price from public.order_lines where workspace = 'demo'), 450::numeric, 'order line price 450');

-- unread count per demo profile: 3 notices - 1 read = 2 (disabled profile too)
select is((select count(*) from public.notification_reads where user_id = '22222222-2222-2222-2222-222222222222')::int, 1, 'notice 4 read for Minh');
select is((select issue from public.notifications n join public.notification_reads r on r.notification_id = n.id
  where r.user_id = '22222222-2222-2222-2222-222222222222'), 'Draft material requisition is ready', 'the read notice is MR-26010');

-- live rows untouched
select is((select count(*) from public.customers where workspace = 'live' and code = 'T-RESET-LIVE')::int, 1, 'live customer untouched');
select is((select count(*) from public.audit_log where workspace = 'live' and object = 'T-RESET-LIVE')::int, 1, 'live audit untouched');
select is((select count(*) from public.notifications where workspace = 'live' and object = 'T-RESET-LIVE')::int, 1, 'live notification untouched');

-- bypass cannot be used directly by an authenticated user
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select set_config('app.allow_demo_reset', 'on', true);
select throws_ok($$delete from public.audit_log where workspace = 'demo'$$, '42501', null,
  'demo user setting app.allow_demo_reset still cannot delete audit rows');

select * from finish();
rollback;
