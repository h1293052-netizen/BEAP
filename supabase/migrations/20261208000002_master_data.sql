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
-- Every row is validated before anything is written; errors name the row
-- ("row N: <field> ...", errcode 22023).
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
  f text;
  q text;
  was_insert boolean;
  bad record;
  order_ids uuid[];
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

  -- Validation pass (all kinds).
  for r in select e.value as v, e.ordinality as n from jsonb_array_elements(rows) with ordinality as e loop
    if jsonb_typeof(r.v) <> 'object' then
      raise exception 'row %: must be an object', r.n using errcode = '22023';
    end if;
    foreach f in array case kind
      when 'products' then array['sku', 'description', 'unit']
      when 'customers' then array['code', 'name']
      else array['order_ref', 'customer_code', 'sku', 'quantity']
    end loop
      if nullif(btrim(r.v->>f), '') is null then
        raise exception 'row %: % is required', r.n, f using errcode = '22023';
      end if;
    end loop;

    if kind = 'customers' then
      q := nullif(r.v->>'importance', '');
      if q is not null and (q !~ '^[0-9]+$' or not pg_input_is_valid(q, 'smallint')
                            or q::smallint not between 1 and 5) then
        raise exception 'row %: importance must be a whole number from 1 to 5', r.n using errcode = '22023';
      end if;
    elsif kind = 'orders' then
      if not exists (select 1 from public.customers c
                     where c.workspace = ws and c.code = r.v->>'customer_code') then
        raise exception 'row %: unknown customer code %', r.n, r.v->>'customer_code'
          using errcode = '22023';
      end if;
      q := r.v->>'quantity';
      if q !~ '^[0-9]+(\.[0-9]+)?$' or not pg_input_is_valid(q, 'numeric(12,3)') or q::numeric <= 0 then
        raise exception 'row %: quantity must be a positive number (up to 9 digits and 3 decimals)', r.n
          using errcode = '22023';
      end if;
      q := nullif(r.v->>'unit_price', '');
      if q is not null and (q !~ '^[0-9]+(\.[0-9]+)?$' or not pg_input_is_valid(q, 'numeric(12,4)')) then
        raise exception 'row %: unit_price must be a non-negative number (up to 8 digits and 4 decimals)', r.n
          using errcode = '22023';
      end if;
      q := nullif(r.v->>'currency', '');
      if q is not null and q !~ '^[A-Z]{3}$' then
        raise exception 'row %: currency must be a 3-letter uppercase code', r.n using errcode = '22023';
      end if;
      q := nullif(r.v->>'due_date', '');
      if q is not null and (q !~ '^\d{4}-\d{2}-\d{2}$' or not pg_input_is_valid(q, 'date')) then
        raise exception 'row %: due_date must be a date as YYYY-MM-DD', r.n using errcode = '22023';
      end if;
      q := nullif(r.v->>'late_penalty', '');
      if q is not null and not pg_input_is_valid(q, 'boolean') then
        raise exception 'row %: late_penalty must be true or false', r.n using errcode = '22023';
      end if;
      q := nullif(r.v->>'line_no', '');
      if q is not null and (q !~ '^[0-9]+$' or not pg_input_is_valid(q, 'integer') or q::int < 1) then
        raise exception 'row %: line_no must be a positive whole number', r.n using errcode = '22023';
      end if;
    end if;
  end loop;

  if kind = 'products' then
    for r in select e.value as v from jsonb_array_elements(rows) as e loop
      insert into public.products as p (workspace, sku, description, unit)
      values (ws, r.v->>'sku', r.v->>'description', r.v->>'unit')
      on conflict (workspace, sku) do update
        set description = excluded.description, unit = excluded.unit
      returning (xmax = 0) into was_insert;
      if was_insert then n_ins := n_ins + 1; else n_upd := n_upd + 1; end if;
    end loop;

  elsif kind = 'customers' then
    for r in select e.value as v from jsonb_array_elements(rows) as e loop
      insert into public.customers as c (workspace, code, name, importance, contact_email)
      values (ws, r.v->>'code', r.v->>'name',
              coalesce((nullif(r.v->>'importance', ''))::smallint, 3), nullif(r.v->>'contact_email', ''))
      on conflict (workspace, code) do update
        set name = excluded.name,
            importance = coalesce((nullif(r.v->>'importance', ''))::smallint, c.importance),
            contact_email = coalesce(excluded.contact_email, c.contact_email)
      returning (xmax = 0) into was_insert;
      if was_insert then n_ins := n_ins + 1; else n_upd := n_upd + 1; end if;
    end loop;

  else
    -- Header fields must agree across the rows of one order.
    with kv as materialized (
      select e.ordinality as n, e.value->>'order_ref' as ref, f2.field,
             nullif(e.value->>f2.field, '') as val
      from jsonb_array_elements(rows) with ordinality as e
      cross join unnest(array['customer_code', 'destination', 'consignee', 'currency',
                              'due_date', 'late_penalty']) as f2(field)
    ),
    h as materialized (
      select kv.ref, kv.field, (array_agg(kv.val order by kv.n))[1] as first_val
      from kv where kv.val is not null group by kv.ref, kv.field
    )
    select kv.n, kv.ref, kv.field into bad
    from kv join h on h.ref = kv.ref and h.field = kv.field
    where kv.val is not null and kv.val <> h.first_val
    order by kv.n limit 1;
    if found then
      raise exception 'row %: order % has conflicting %', bad.n, bad.ref, bad.field
        using errcode = '22023';
    end if;

    -- Duplicate line numbers within an order (explicit or defaulted).
    select d.n, d.ref, d.ln into bad
    from (
      select x.n, x.ref, x.ln, count(*) over (partition by x.ref, x.ln) as same
      from (
        select e.ordinality as n, e.value->>'order_ref' as ref,
               coalesce((nullif(e.value->>'line_no', ''))::int,
                        (row_number() over (partition by e.value->>'order_ref' order by e.ordinality))::int) as ln
        from jsonb_array_elements(rows) with ordinality as e
      ) x
    ) d
    where d.same > 1
    order by d.n limit 1;
    if found then
      raise exception 'row %: order % has a duplicate line_no %', bad.n, bad.ref, bad.ln
        using errcode = '22023';
    end if;

    -- Upsert all headers at once (header = first non-empty value per field).
    with src as (
      select e.ordinality as n, e.value as v, e.value->>'order_ref' as ref
      from jsonb_array_elements(rows) with ordinality as e
    ),
    hdr as (
      select s.ref,
        (array_agg(nullif(s.v->>'customer_code', '') order by s.n)
           filter (where nullif(s.v->>'customer_code', '') is not null))[1] as customer_code,
        (array_agg(nullif(s.v->>'destination', '') order by s.n)
           filter (where nullif(s.v->>'destination', '') is not null))[1] as destination,
        (array_agg(nullif(s.v->>'consignee', '') order by s.n)
           filter (where nullif(s.v->>'consignee', '') is not null))[1] as consignee,
        (array_agg(nullif(s.v->>'currency', '') order by s.n)
           filter (where nullif(s.v->>'currency', '') is not null))[1] as currency,
        (array_agg(nullif(s.v->>'due_date', '') order by s.n)
           filter (where nullif(s.v->>'due_date', '') is not null))[1] as due_date,
        (array_agg(nullif(s.v->>'late_penalty', '') order by s.n)
           filter (where nullif(s.v->>'late_penalty', '') is not null))[1] as late_penalty
      from src s group by s.ref
    ),
    up as (
      insert into public.orders as o
        (workspace, order_ref, customer_id, destination, consignee, currency, due_date, late_penalty)
      select ws, h.ref, c.id, h.destination, h.consignee, h.currency,
             h.due_date::date, coalesce(h.late_penalty::boolean, false)
      from hdr h
      join public.customers c on c.workspace = ws and c.code = h.customer_code
      on conflict (workspace, order_ref) do update
        set customer_id = excluded.customer_id, destination = excluded.destination,
            consignee = excluded.consignee, currency = excluded.currency,
            due_date = excluded.due_date, late_penalty = excluded.late_penalty
      returning o.id, (o.xmax = 0) as is_insert
    )
    select array_agg(up.id), count(*) filter (where up.is_insert), count(*) filter (where not up.is_insert)
      into order_ids, n_ins, n_upd
    from up;

    delete from public.order_lines l where l.order_id = any (order_ids);

    insert into public.order_lines
      (workspace, order_id, line_no, sku, description, quantity, unit, unit_price)
    select ws, o.id,
           coalesce((nullif(e.value->>'line_no', ''))::int,
                    (row_number() over (partition by e.value->>'order_ref' order by e.ordinality))::int),
           e.value->>'sku', e.value->>'description',
           (e.value->>'quantity')::numeric, e.value->>'unit',
           (nullif(e.value->>'unit_price', ''))::numeric
    from jsonb_array_elements(rows) with ordinality as e
    join public.orders o on o.workspace = ws and o.order_ref = e.value->>'order_ref';
  end if;

  return jsonb_build_object('inserted', n_ins, 'updated', n_upd);
end
$$;

revoke all on function public.import_master_data(text, jsonb) from public, anon, service_role;
grant execute on function public.import_master_data(text, jsonb) to authenticated;
