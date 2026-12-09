-- Master data schema and admin import (Task 6).
-- Must pass on a clean and on a seeded database: counts are scoped to this
-- file's keys (SKUs 00123/A-200, order refs SO-1..SO-9), or are workspace
-- invariants that hold for any data.
begin;
select plan(52);

insert into auth.users (id, email, aud, role) values
  ('11111111-1111-1111-1111-111111111111', 'grace@test.local', 'authenticated', 'authenticated'),
  ('33333333-3333-3333-3333-333333333333', 'admin1@test.local', 'authenticated', 'authenticated'),
  ('55555555-5555-5555-5555-555555555555', 'live1@test.local', 'authenticated', 'authenticated'),
  ('66666666-6666-6666-6666-666666666666', 'admin2@test.local', 'authenticated', 'authenticated'),
  ('77777777-7777-7777-7777-777777777777', 'demoadmin@test.local', 'authenticated', 'authenticated');

insert into public.profiles (id, workspace, display_name, role, disabled) values
  ('11111111-1111-1111-1111-111111111111', 'demo', 'Grace', 'shipping_staff', false),
  ('33333333-3333-3333-3333-333333333333', 'live', 'Admin One', 'admin', false),
  ('55555555-5555-5555-5555-555555555555', 'live', 'Live One', 'shipping_staff', false),
  ('66666666-6666-6666-6666-666666666666', 'live', 'Admin Two', 'admin', true),
  ('77777777-7777-7777-7777-777777777777', 'demo', 'Demo Admin', 'admin', false);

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
select is((select count(*) from public.products where sku in ('00123', 'A-200'))::int, 2, 'no duplicate product');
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
select is((select count(*) from public.order_lines l join public.orders o on o.id = l.order_id
  where o.order_ref in ('SO-1', 'SO-2'))::int, 3, 'three lines stored');
select is((select line_no from public.order_lines l join public.orders o on o.id = l.order_id
  where o.order_ref = 'SO-1' and l.sku = 'A-200'), 2, 'line_no defaults to position');
select is(public.import_master_data('orders', '[
  {"order_ref":"SO-1","customer_code":"C1","sku":"00123","quantity":4,"unit":"pcs"}]'::jsonb),
  '{"inserted":0,"updated":1}'::jsonb, 're-import of an order updates it');
select is((select count(*) from public.order_lines l join public.orders o on o.id = l.order_id
  where o.order_ref = 'SO-1')::int, 1, 'a line no longer in the file is deleted');

-- Re-import keeps order lines stable (upsert on order_id + line_no) and keeps
-- header fields the file does not carry (order SO-U1, SO-U2).
select is(public.import_master_data('orders', '[
  {"order_ref":"SO-U1","customer_code":"C1","sku":"00123","quantity":1,"unit":"pcs","description":"First","unit_price":2,"destination":"Hanoi","consignee":"Cons A","currency":"USD","due_date":"2027-01-15","late_penalty":true},
  {"order_ref":"SO-U1","customer_code":"C1","sku":"A-200","quantity":2,"unit":"box"},
  {"order_ref":"SO-U1","customer_code":"C1","sku":"A-200","quantity":3,"unit":"box"},
  {"order_ref":"SO-U2","customer_code":"C2","sku":"A-200","quantity":5,"unit":"box","line_no":10},
  {"order_ref":"SO-U2","customer_code":"C2","sku":"00123","quantity":6,"unit":"pcs","line_no":20}]'::jsonb),
  '{"inserted":2,"updated":0}'::jsonb, 'upsert fixture orders imported');
do $$
begin
  perform set_config('test.u1_lines', (select string_agg(l.id::text, ',' order by l.line_no)
    from public.order_lines l join public.orders o on o.id = l.order_id where o.order_ref = 'SO-U1'), true);
  perform set_config('test.u2_line20', (select l.id::text
    from public.order_lines l join public.orders o on o.id = l.order_id where o.order_ref = 'SO-U2' and l.line_no = 20), true);
  perform set_config('test.so2_lines', (select string_agg(l.id::text, ',' order by l.line_no)
    from public.order_lines l join public.orders o on o.id = l.order_id where o.order_ref = 'SO-2'), true);
end
$$;
select is(public.import_master_data('orders', '[
  {"order_ref":"SO-U1","customer_code":"C1","sku":"00123","quantity":7,"unit":"pcs"},
  {"order_ref":"SO-U1","customer_code":"C1","sku":"A-200","quantity":8,"unit":"box"},
  {"order_ref":"SO-U2","customer_code":"C2","sku":"00123","quantity":9,"unit":"pcs","line_no":20}]'::jsonb),
  '{"inserted":0,"updated":2}'::jsonb, 're-import of the fixture orders updates them');
select is((select string_agg(l.id::text, ',' order by l.line_no)
    from public.order_lines l join public.orders o on o.id = l.order_id where o.order_ref = 'SO-U1' and l.line_no <= 2),
  (select string_agg(x, ',') from unnest((string_to_array(current_setting('test.u1_lines'), ','))[1:2]) x),
  'line ids are stable across a re-import (lines numbered 1..n in file order)');
select is((select string_agg(format('%s:%s', l.line_no, l.quantity::int), ',' order by l.line_no)
    from public.order_lines l join public.orders o on o.id = l.order_id where o.order_ref = 'SO-U1'),
  '1:7,2:8', 'lines are updated in place and the removed line 3 is deleted');
select is((select format('%s|%s', l.description, l.unit_price)
    from public.order_lines l join public.orders o on o.id = l.order_id where o.order_ref = 'SO-U1' and l.line_no = 1),
  'First|2.0000', 'line fields absent from the file keep their stored values');
select is((select string_agg(format('%s:%s', l.line_no, l.quantity::int), ',' order by l.line_no)
    from public.order_lines l join public.orders o on o.id = l.order_id where o.order_ref = 'SO-U2'),
  '20:9', 'explicit line numbers: line 20 updated, line 10 (not in the file) deleted');
select is((select l.id::text
    from public.order_lines l join public.orders o on o.id = l.order_id where o.order_ref = 'SO-U2' and l.line_no = 20),
  current_setting('test.u2_line20'), 'explicit line number keeps its line id');
select is((select string_agg(l.id::text, ',' order by l.line_no)
    from public.order_lines l join public.orders o on o.id = l.order_id where o.order_ref = 'SO-2'),
  current_setting('test.so2_lines'), 'lines of orders not in the file are untouched');
select is((select format('%s|%s|%s|%s|%s', destination, consignee, currency, due_date, late_penalty)
    from public.orders where order_ref = 'SO-U1'),
  'Hanoi|Cons A|USD|2027-01-15|t', 'header fields absent from the file keep their stored values');
select is(public.import_master_data('orders', '[
  {"order_ref":"SO-U1","customer_code":"C1","sku":"00123","quantity":7,"unit":"pcs","consignee":null,"due_date":"","late_penalty":null,"destination":"Hai Phong"}]'::jsonb),
  '{"inserted":0,"updated":1}'::jsonb, 're-import with explicit empty header fields');
select is((select format('%s|%s|%s|%s|%s', destination, coalesce(consignee, '<null>'), currency,
    coalesce(due_date::text, '<null>'), late_penalty)
    from public.orders where order_ref = 'SO-U1'),
  'Hai Phong|<null>|USD|<null>|f',
  'present-but-empty header fields are cleared (late_penalty to its default false); absent ones kept');

select throws_ok($$select public.import_master_data('orders', '[
  {"order_ref":"SO-3","customer_code":"C1","sku":"00123","quantity":1},
  {"order_ref":"SO-4","customer_code":"NOPE","sku":"00123","quantity":1}]'::jsonb)$$,
  null, 'row 2: unknown customer code NOPE', 'unknown customer raises naming row and code');
select is((select count(*) from public.orders where order_ref in ('SO-1', 'SO-2', 'SO-3', 'SO-4'))::int, 2,
  'nothing written by the failed import');
select throws_ok($$select public.import_master_data('bogus', '[]'::jsonb)$$, '22023', null, 'unknown kind rejected');
select throws_ok($$insert into public.products (workspace, sku) values ('live', 'Z')$$,
  '42501', null, 'no direct insert');
select throws_ok($$update public.products set description = 'x'$$, '42501', null, 'no direct update');

-- Required fields
select throws_ok($$select public.import_master_data('orders', '[{"order_ref":"SO-9","sku":"A-200","quantity":1}]'::jsonb)$$,
  '22023', 'row 1: customer_code is required', 'order needs customer_code');
select throws_ok($$select public.import_master_data('products', '[{"sku":"P9","unit":"pcs"}]'::jsonb)$$,
  '22023', 'row 1: description is required', 'product needs description');
select throws_ok($$select public.import_master_data('products', '[{"sku":"P9","description":"d"}]'::jsonb)$$,
  '22023', 'row 1: unit is required', 'product needs unit');
select throws_ok($$select public.import_master_data('customers', '[{"code":"C9"}]'::jsonb)$$,
  '22023', 'row 1: name is required', 'customer needs name');

-- Row-level type checks (state here: 2 orders, 2 order lines)
select throws_ok($$select public.import_master_data('orders', '[{"order_ref":"SO-9","customer_code":"C1","sku":"A-200","quantity":1},{"order_ref":"SO-9","customer_code":"C1","sku":"A-200","quantity":"abc"}]'::jsonb)$$,
  '22023', 'row 2: quantity must be a positive number (up to 9 digits and 3 decimals)', 'bad quantity');
select is((select count(*) from public.orders where order_ref in ('SO-1', 'SO-2', 'SO-9'))::int || '/' ||
  (select count(*) from public.order_lines l join public.orders o on o.id = l.order_id
    where o.order_ref in ('SO-1', 'SO-2', 'SO-9'))::int,
  '2/2', 'nothing written after: bad quantity');
select throws_ok($$select public.import_master_data('orders', '[{"order_ref":"SO-9","customer_code":"C1","sku":"A-200","quantity":1,"due_date":"2026-02-30"}]'::jsonb)$$,
  '22023', 'row 1: due_date must be a date as YYYY-MM-DD', 'bad due date');
select is((select count(*) from public.orders where order_ref in ('SO-1', 'SO-2', 'SO-9'))::int || '/' ||
  (select count(*) from public.order_lines l join public.orders o on o.id = l.order_id
    where o.order_ref in ('SO-1', 'SO-2', 'SO-9'))::int,
  '2/2', 'nothing written after: bad due date');
select throws_ok($$select public.import_master_data('orders', '[{"order_ref":"SO-9","customer_code":"C1","sku":"A-200","quantity":1,"currency":"sgd"}]'::jsonb)$$,
  '22023', 'row 1: currency must be a 3-letter uppercase code', 'bad currency');
select is((select count(*) from public.orders where order_ref in ('SO-1', 'SO-2', 'SO-9'))::int || '/' ||
  (select count(*) from public.order_lines l join public.orders o on o.id = l.order_id
    where o.order_ref in ('SO-1', 'SO-2', 'SO-9'))::int,
  '2/2', 'nothing written after: bad currency');
select throws_ok($$select public.import_master_data('orders', '[
  {"order_ref":"SO-9","customer_code":"C1","sku":"A-200","quantity":1,"destination":"Hanoi"},
  {"order_ref":"SO-9","customer_code":"C1","sku":"A-200","quantity":1,"destination":"Saigon"}]'::jsonb)$$,
  '22023', 'row 2: order SO-9 has conflicting destination', 'conflicting header values rejected');
select throws_ok($$select public.import_master_data('orders', '[
  {"order_ref":"SO-9","customer_code":"C1","sku":"A-200","quantity":1,"line_no":1},
  {"order_ref":"SO-9","customer_code":"C1","sku":"A-201","quantity":1,"line_no":1}]'::jsonb)$$,
  '22023', 'row 1: order SO-9 has a duplicate line_no 1', 'duplicate line_no rejected');

-- Performance: 10,000 lines (5,000 orders) within the API statement timeout.
-- An untimed warm-up import of a disjoint key set (WARM-*) primes caches, so the
-- timed BULK-* import is a real 10k insert and the timed re-import a real 10k upsert.
select lives_ok($$select public.import_master_data('orders', (
  select jsonb_agg(jsonb_build_object('order_ref', 'WARM-' || (g / 2), 'customer_code', 'C1',
    'sku', 'A-200', 'quantity', 1, 'unit', 'box'))
  from generate_series(1, 10000) g))$$, 'warm-up 10,000-row orders import (untimed, disjoint keys)');
set local statement_timeout = '8s';
select lives_ok($$select public.import_master_data('orders', (
  select jsonb_agg(jsonb_build_object('order_ref', 'BULK-' || (g / 2), 'customer_code', 'C1',
    'sku', 'A-200', 'quantity', 1, 'unit', 'box'))
  from generate_series(1, 10000) g))$$, '10,000-row orders import (insert) finishes within 8s');
select lives_ok($$select public.import_master_data('orders', (
  select jsonb_agg(jsonb_build_object('order_ref', 'BULK-' || (g / 2), 'customer_code', 'C1',
    'sku', 'A-200', 'quantity', 1, 'unit', 'box'))
  from generate_series(1, 10000) g))$$, '10,000-row orders re-import (upsert) finishes within 8s');
set local statement_timeout = 0;

-- ---------------------------------------------------------------------------
-- live1 (live shipping staff)
-- ---------------------------------------------------------------------------
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated"}';

select throws_ok($$select public.import_master_data('products', '[{"sku":"S1"}]'::jsonb)$$,
  '42501', null, 'shipping staff cannot import');
select is((select count(*) from public.products where sku in ('00123', 'A-200'))::int, 2, 'staff can read products in own workspace');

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
select is((select count(*) from public.products where workspace = 'live')::int, 0, 'demo user cannot see live products');

-- ---------------------------------------------------------------------------
-- demoadmin (demo admin) cannot reach live data
-- ---------------------------------------------------------------------------
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"77777777-7777-7777-7777-777777777777","role":"authenticated"}';
select throws_ok($$select public.import_master_data('orders', '[{"order_ref":"SO-1","customer_code":"C1","sku":"A-200","quantity":1}]'::jsonb)$$,
  '22023', 'row 1: unknown customer code C1', 'demo admin cannot resolve a live customer code');
select lives_ok($$select public.import_master_data('customers', '[{"code":"C1","name":"Demo Acme"}]'::jsonb);
  select public.import_master_data('orders', '[{"order_ref":"SO-1","customer_code":"C1","sku":"A-200","quantity":7}]'::jsonb)$$,
  'demo admin can create an order with the same ref in the demo workspace');
reset role;
select is((select count(*) from public.order_lines l join public.orders o on o.id = l.order_id
  where o.order_ref = 'SO-1' and o.workspace = 'live')::int, 1, 'live order lines untouched by demo import');

-- ---------------------------------------------------------------------------
-- anon
-- ---------------------------------------------------------------------------
reset role;
set local role anon;
select throws_ok($$select public.import_master_data('products', '[]'::jsonb)$$, '42501', null,
  'anon cannot call import');

select * from finish();
rollback;
