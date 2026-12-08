-- Demo workspace seed and reset (Task 7).

-- audit_log stays append-only, with one narrow exception: demo-workspace rows
-- may be deleted while the transaction-local flag app.allow_demo_reset is 'on'.
-- Only public.reset_demo_workspace() sets it. TRUNCATE and UPDATE stay blocked.
create or replace function app.audit_log_immutable()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'DELETE'
     and tg_level = 'ROW'
     and old.workspace = 'demo'
     and coalesce(current_setting('app.allow_demo_reset', true), '') = 'on' then
    return old;
  end if;
  raise exception 'audit_log is append-only' using errcode = 'P0001';
end
$$;

-- Resets the demo workspace to the prototype seed. Active demo users only.
create function public.reset_demo_workspace()
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  cust_id uuid;
  ord_id uuid;
  grace_id uuid;
  minh_id uuid;
  n1 bigint;
  n3 bigint;
  n4 bigint;
  day0 constant timestamptz := timestamptz '2026-11-18 00:00:00+08';
begin
  if not (app.is_active() and app.current_workspace() = 'demo') then
    raise exception 'not allowed: demo workspace users only' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtext('demo_reset'));

  perform set_config('app.allow_demo_reset', 'on', true);
  delete from public.audit_log where workspace = 'demo';
  perform set_config('app.allow_demo_reset', 'off', true);

  delete from public.notification_reads r
    using public.notifications n
    where r.notification_id = n.id and n.workspace = 'demo';
  delete from public.notifications where workspace = 'demo';
  delete from public.order_lines where workspace = 'demo';
  delete from public.orders where workspace = 'demo';
  delete from public.products where workspace = 'demo';
  delete from public.customers where workspace = 'demo';
  delete from public.sites where workspace = 'demo';

  -- Master data
  insert into public.customers (workspace, code, name)
    values ('demo', 'CUST-A', 'Customer A')
    returning id into cust_id;
  insert into public.products (workspace, sku, description, unit) values
    ('demo', 'DT-OAK-180', 'Oak dining table 180 cm', 'tables'),
    ('demo', 'CH-OAK-45', 'Oak chair 45 cm', 'chairs'),
    ('demo', 'BN-OAK-120', 'Oak bench 120 cm', 'benches');
  insert into public.orders (workspace, order_ref, customer_id, destination, consignee, currency)
    values ('demo', 'SO-1024', cust_id, 'Gothenburg', 'Customer A', 'USD')
    returning id into ord_id;
  insert into public.order_lines (workspace, order_id, line_no, sku, description, quantity, unit, unit_price)
    values ('demo', ord_id, 1, 'DT-OAK-180', 'Oak dining table 180 cm', 120, 'tables', 450);
  insert into public.sites (workspace, code, name, country) values
    ('demo', 'VN', 'Vietnam factory', 'VN'),
    ('demo', 'MY', 'Malaysia factory', 'MY');

  -- Audit seed (initialAudit); actor ids resolved from existing demo profiles.
  select id into grace_id from public.profiles
    where workspace = 'demo' and display_name = 'Grace' order by created_at limit 1;
  select id into minh_id from public.profiles
    where workspace = 'demo' and display_name = 'Minh' order by created_at limit 1;

  insert into public.audit_log
    (workspace, actor_id, actor_name, actor_role, feature, object, action, effective, reason, view, created_at)
  values
    ('demo', grace_id, 'Grace', 'shipping_staff', 'AI Document Checking', 'SO-1024',
     'Documents added to review', '4 source documents', 'Shipment document review',
     'documents', day0 + interval '9 hours 10 minutes'),
    ('demo', minh_id, 'Minh', 'planner', 'Material Planning', 'SO-26041',
     'Requirement reviewed', '178 panels · gap 98', 'Approved wastage rate v1 · 10%',
     'requirement-detail', day0 + interval '8 hours 50 minutes');

  -- Notification seed (initialNotices); sender null, recipients null = whole workspace.
  insert into public.notifications (workspace, sender_id, source, object, issue, view, created_at)
    values ('demo', null, 'AI Document Checking', 'CI-1024', 'Invoice date needs extraction verification',
            'extraction', day0 + interval '9 hours 12 minutes')
    returning id into n1;
  insert into public.notifications (workspace, sender_id, source, object, issue, view, created_at)
    values ('demo', null, 'Material Planning', 'SO-26041', '98 panel shortage by 20 Nov',
            'requirement-detail', day0 + interval '8 hours 50 minutes')
    returning id into n3;
  insert into public.notifications (workspace, sender_id, source, object, issue, view, created_at)
    values ('demo', null, 'Material Planning', 'MR-26010', 'Draft material requisition is ready',
            'requisition-detail', day0 + interval '8 hours 30 minutes')
    returning id into n4;

  -- Notice 4 is already read for every demo profile.
  insert into public.notification_reads (notification_id, user_id)
    select n4, p.id from public.profiles p where p.workspace = 'demo';
end
$$;

revoke all on function public.reset_demo_workspace() from public, anon, service_role;
grant execute on function public.reset_demo_workspace() to authenticated;
