-- Master data schema and admin import (Task 6).
begin;
select plan(23);

insert into auth.users (id, email, aud, role) values
  ('11111111-1111-1111-1111-111111111111', 'grace@test.local', 'authenticated', 'authenticated'),
  ('33333333-3333-3333-3333-333333333333', 'admin1@test.local', 'authenticated', 'authenticated'),
  ('55555555-5555-5555-5555-555555555555', 'live1@test.local', 'authenticated', 'authenticated'),
  ('66666666-6666-6666-6666-666666666666', 'admin2@test.local', 'authenticated', 'authenticated');

insert into public.profiles (id, workspace, display_name, role, disabled) values
  ('11111111-1111-1111-1111-111111111111', 'demo', 'Grace', 'shipping_staff', false),
  ('33333333-3333-3333-3333-333333333333', 'live', 'Admin One', 'admin', false),
  ('55555555-5555-5555-5555-555555555555', 'live', 'Live One', 'shipping_staff', false),
  ('66666666-6666-6666-6666-666666666666', 'live', 'Admin Two', 'admin', true);

-- ---------------------------------------------------------------------------
-- admin1 (live admin)
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';

select is(public.import_master_data('products', '[
  {"sku":"00123","description":"Widget","unit":"pcs"},
  {"sku":"A-200","description":"Gadget","unit":"box"}]'::jsonb),
  '{"inserted":2,"updated":0}'::jsonb, 'admin imports 2 products');
select is(public.import_master_data('products', '[{"sku":"A-200","description":"Gadget v2","unit":"box"}]'::jsonb),
  '{"inserted":0,"updated":1}'::jsonb, 're-import of a changed product updates it');
select is((select description from public.products where sku = 'A-200'), 'Gadget v2', 'update is stored');
select is((select count(*) from public.products)::int, 2, 'no duplicate product');
select ok(exists (select 1 from public.products where sku = '00123'), 'SKU 00123 stored with leading zeros');

select is(public.import_master_data('customers', '[
  {"code":"C1","name":"Acme","importance":5,"contact_email":"a@acme.test"},
  {"code":"C2","name":"Beta"}]'::jsonb),
  '{"inserted":2,"updated":0}'::jsonb, 'admin imports customers');
select is((select importance from public.customers where code = 'C2')::int, 3, 'importance defaults to 3');

select is(public.import_master_data('orders', '[
  {"order_ref":"SO-1","customer_code":"C1","sku":"00123","quantity":10,"unit":"pcs","unit_price":2.5,"currency":"SGD","destination":"Hanoi","consignee":"X","due_date":"2026-12-31","late_penalty":true},
  {"order_ref":"SO-1","customer_code":"C1","sku":"A-200","quantity":3,"unit":"box","unit_price":9},
  {"order_ref":"SO-2","customer_code":"C2","sku":"A-200","quantity":1,"unit":"box"}]'::jsonb),
  '{"inserted":2,"updated":0}'::jsonb, 'orders counted per order');
select is((select count(*) from public.order_lines)::int, 3, 'three lines stored');
select is((select line_no from public.order_lines l join public.orders o on o.id = l.order_id
  where o.order_ref = 'SO-1' and l.sku = 'A-200'), 2, 'line_no defaults to position');
select is(public.import_master_data('orders', '[
  {"order_ref":"SO-1","customer_code":"C1","sku":"00123","quantity":4,"unit":"pcs"}]'::jsonb),
  '{"inserted":0,"updated":1}'::jsonb, 're-import of an order updates it');
select is((select count(*) from public.order_lines l join public.orders o on o.id = l.order_id
  where o.order_ref = 'SO-1')::int, 1, 'order lines are replaced');

select throws_ok($$select public.import_master_data('orders', '[
  {"order_ref":"SO-3","customer_code":"C1","sku":"00123","quantity":1},
  {"order_ref":"SO-4","customer_code":"NOPE","sku":"00123","quantity":1}]'::jsonb)$$,
  null, 'row 2: unknown customer code NOPE', 'unknown customer raises naming row and code');
select is((select count(*) from public.orders)::int, 2, 'nothing written by the failed import');
select throws_ok($$select public.import_master_data('bogus', '[]'::jsonb)$$, '22023', null, 'unknown kind rejected');
select throws_ok($$insert into public.products (workspace, sku) values ('live', 'Z')$$,
  '42501', null, 'no direct insert');
select throws_ok($$update public.products set description = 'x'$$, '42501', null, 'no direct update');

-- ---------------------------------------------------------------------------
-- live1 (live shipping staff)
-- ---------------------------------------------------------------------------
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated"}';

select throws_ok($$select public.import_master_data('products', '[{"sku":"S1"}]'::jsonb)$$,
  '42501', null, 'shipping staff cannot import');
select is((select count(*) from public.products)::int, 2, 'staff can read products in own workspace');

-- ---------------------------------------------------------------------------
-- admin2 (disabled admin)
-- ---------------------------------------------------------------------------
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"66666666-6666-6666-6666-666666666666","role":"authenticated"}';
select throws_ok($$select public.import_master_data('products', '[{"sku":"S1"}]'::jsonb)$$,
  '42501', null, 'disabled admin cannot import');
select is((select count(*) from public.products)::int, 0, 'disabled user reads nothing');

-- ---------------------------------------------------------------------------
-- grace (demo)
-- ---------------------------------------------------------------------------
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select is((select count(*) from public.products)::int, 0, 'demo user cannot see live products');

-- ---------------------------------------------------------------------------
-- anon
-- ---------------------------------------------------------------------------
reset role;
set local role anon;
select throws_ok($$select public.import_master_data('products', '[]'::jsonb)$$, '42501', null,
  'anon cannot call import');

select * from finish();
rollback;
