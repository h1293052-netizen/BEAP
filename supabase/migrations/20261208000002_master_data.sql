-- Master data: sites, customers, products, orders, order lines, and the admin
-- import procedure. Browser writes happen only through public.import_master_data.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.sites (
  id uuid primary key default gen_random_uuid(),
  workspace public.workspace_kind not null,
  code text not null,
  name text,
  country text,
  created_at timestamptz not null default now(),
  unique (workspace, code)
);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  workspace public.workspace_kind not null,
  code text not null,
  name text,
  importance smallint not null default 3 check (importance between 1 and 5),
  contact_email text,
  created_at timestamptz not null default now(),
  unique (workspace, code)
);

-- sku is text, kept exactly as imported (leading zeros matter).
create table public.products (
  id uuid primary key default gen_random_uuid(),
  workspace public.workspace_kind not null,
  sku text not null,
  description text,
  unit text,
  created_at timestamptz not null default now(),
  unique (workspace, sku)
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  workspace public.workspace_kind not null,
  order_ref text not null,
  customer_id uuid references public.customers (id),
  destination text,
  consignee text,
  currency char(3),
  due_date date,
  late_penalty boolean not null default false,
  created_at timestamptz not null default now(),
  unique (workspace, order_ref)
);

create index orders_customer_idx on public.orders (customer_id);

create table public.order_lines (
  id uuid primary key default gen_random_uuid(),
  workspace public.workspace_kind not null,
  order_id uuid not null references public.orders (id) on delete cascade,
  line_no int not null,
  sku text not null,
  description text,
  quantity numeric(12, 3) not null check (quantity > 0),
  unit text,
  unit_price numeric(12, 4),
  created_at timestamptz not null default now(),
  unique (order_id, line_no)
);

-- ---------------------------------------------------------------------------
-- Privileges and row level security: read only for active users of the
-- workspace; no direct writes (the import procedure is security definer).
-- ---------------------------------------------------------------------------
revoke all on table
  public.sites, public.customers, public.products, public.orders, public.order_lines
from anon, authenticated;

grant select on table
  public.sites, public.customers, public.products, public.orders, public.order_lines
to authenticated;

alter table public.sites enable row level security;
alter table public.customers enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_lines enable row level security;

create policy sites_select on public.sites for select to authenticated
  using ((select app.is_active()) and workspace = (select app.current_workspace()));
create policy customers_select on public.customers for select to authenticated
  using ((select app.is_active()) and workspace = (select app.current_workspace()));
create policy products_select on public.products for select to authenticated
  using ((select app.is_active()) and workspace = (select app.current_workspace()));
create policy orders_select on public.orders for select to authenticated
  using ((select app.is_active()) and workspace = (select app.current_workspace()));
create policy order_lines_select on public.order_lines for select to authenticated
  using ((select app.is_active()) and workspace = (select app.current_workspace()));

-- ---------------------------------------------------------------------------
-- Admin import. kind: products | customers | orders. Everything runs in the
-- caller's transaction, so any error rolls back the whole import. The
-- workspace is always the caller's; nothing in the payload can change it.
-- ---------------------------------------------------------------------------
create function public.import_master_data(kind text, rows jsonb)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  ws public.workspace_kind;
  n_ins int := 0;
  n_upd int := 0;
  r record;
  cust uuid;
  oid uuid;
  was_insert boolean;
begin
  if not (select app.is_active()) or not (select app.has_role('admin')) then
    raise exception 'not allowed: admin only' using errcode = '42501';
  end if;
  ws := app.current_workspace();

  if kind is null or kind not in ('products', 'customers', 'orders') then
    raise exception 'unknown import kind: %', coalesce(kind, 'null') using errcode = '22023';
  end if;
  if rows is null or jsonb_typeof(rows) <> 'array' then
    raise exception 'rows must be a JSON array' using errcode = '22023';
  end if;
  if jsonb_array_length(rows) > 10000 then
    raise exception 'too many rows (max 10000)' using errcode = '22023';
  end if;

  if kind = 'products' then
    for r in select e.value as v, e.ordinality as n from jsonb_array_elements(rows) with ordinality as e loop
      if nullif(r.v->>'sku', '') is null then
        raise exception 'row %: sku is required', r.n using errcode = '22023';
      end if;
      insert into public.products as p (workspace, sku, description, unit)
      values (ws, r.v->>'sku', r.v->>'description', r.v->>'unit')
      on conflict (workspace, sku) do update
        set description = excluded.description, unit = excluded.unit
      returning (xmax = 0) into was_insert;
      if was_insert then n_ins := n_ins + 1; else n_upd := n_upd + 1; end if;
    end loop;

  elsif kind = 'customers' then
    for r in select e.value as v, e.ordinality as n from jsonb_array_elements(rows) with ordinality as e loop
      if nullif(r.v->>'code', '') is null then
        raise exception 'row %: code is required', r.n using errcode = '22023';
      end if;
      insert into public.customers as c (workspace, code, name, importance, contact_email)
      values (ws, r.v->>'code', r.v->>'name',
              coalesce((r.v->>'importance')::smallint, 3), r.v->>'contact_email')
      on conflict (workspace, code) do update
        set name = excluded.name, importance = excluded.importance,
            contact_email = excluded.contact_email
      returning (xmax = 0) into was_insert;
      if was_insert then n_ins := n_ins + 1; else n_upd := n_upd + 1; end if;
    end loop;

  else
    -- Validate every row first so errors name the row.
    for r in select e.value as v, e.ordinality as n from jsonb_array_elements(rows) with ordinality as e loop
      if nullif(r.v->>'order_ref', '') is null then
        raise exception 'row %: order_ref is required', r.n using errcode = '22023';
      end if;
      if nullif(r.v->>'sku', '') is null then
        raise exception 'row %: sku is required', r.n using errcode = '22023';
      end if;
      if nullif(r.v->>'customer_code', '') is not null
         and not exists (select 1 from public.customers c
                         where c.workspace = ws and c.code = r.v->>'customer_code') then
        raise exception 'row %: unknown customer code %', r.n, r.v->>'customer_code'
          using errcode = '22023';
      end if;
    end loop;

    -- One order per order_ref, header taken from its first row.
    for r in
      select distinct on (e.value->>'order_ref')
             e.value as v, e.value->>'order_ref' as ref, e.ordinality as n
      from jsonb_array_elements(rows) with ordinality as e
      order by e.value->>'order_ref', e.ordinality
    loop
      select c.id into cust from public.customers c
      where c.workspace = ws and c.code = nullif(r.v->>'customer_code', '');

      insert into public.orders as o
        (workspace, order_ref, customer_id, destination, consignee, currency, due_date, late_penalty)
      values (ws, r.ref, cust, r.v->>'destination', r.v->>'consignee', r.v->>'currency',
              (r.v->>'due_date')::date, coalesce((r.v->>'late_penalty')::boolean, false))
      on conflict (workspace, order_ref) do update
        set customer_id = excluded.customer_id, destination = excluded.destination,
            consignee = excluded.consignee, currency = excluded.currency,
            due_date = excluded.due_date, late_penalty = excluded.late_penalty
      returning o.id, (xmax = 0) into oid, was_insert;
      if was_insert then n_ins := n_ins + 1; else n_upd := n_upd + 1; end if;

      delete from public.order_lines l where l.order_id = oid;

      insert into public.order_lines
        (workspace, order_id, line_no, sku, description, quantity, unit, unit_price)
      select ws, oid,
             coalesce((x.value->>'line_no')::int, (row_number() over (order by x.ordinality))::int),
             x.value->>'sku', x.value->>'description',
             (x.value->>'quantity')::numeric, x.value->>'unit', (x.value->>'unit_price')::numeric
      from jsonb_array_elements(rows) with ordinality as x
      where x.value->>'order_ref' = r.ref;
    end loop;
  end if;

  return jsonb_build_object('inserted', n_ins, 'updated', n_upd);
end
$$;

revoke all on function public.import_master_data(text, jsonb) from public, anon, service_role;
grant execute on function public.import_master_data(text, jsonb) to authenticated;
