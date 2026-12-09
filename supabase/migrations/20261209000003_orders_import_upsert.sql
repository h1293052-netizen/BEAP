-- Orders import becomes stable for rows that will reference order lines:
--   * lines are upserted on (order_id, line_no) instead of deleted and
--     re-inserted, so a line keeps its id across re-imports; only lines of the
--     imported orders that are no longer in the file are deleted;
--   * a header (or optional line) field whose key is absent from the row JSON
--     keeps its stored value; a key that is present but empty or null clears
--     it (late_penalty, which is not nullable, goes back to false).
-- Validation, limits and errors are unchanged. order_lines already has
-- unique (order_id, line_no) from 20261208000002.

create or replace function public.import_master_data(kind text, rows jsonb)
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

    -- Headers. Per order and field: the first non-empty value in the file, and
    -- whether any row carries the key at all. A key absent from every row keeps
    -- the stored value; a key present but empty (or null) clears it
    -- (late_penalty, which cannot be null, goes back to false). New orders
    -- are inserted, existing ones updated in place. One statement, one
    -- snapshot: an order is either updated or inserted, never both.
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
           filter (where nullif(s.v->>'late_penalty', '') is not null))[1] as late_penalty,
        bool_or(s.v ? 'destination') as has_destination,
        bool_or(s.v ? 'consignee') as has_consignee,
        bool_or(s.v ? 'currency') as has_currency,
        bool_or(s.v ? 'due_date') as has_due_date,
        bool_or(s.v ? 'late_penalty') as has_late_penalty
      from src s group by s.ref
    ),
    upd as (
      update public.orders as o
        set customer_id = c.id,
            destination = case when h.has_destination then h.destination else o.destination end,
            consignee = case when h.has_consignee then h.consignee else o.consignee end,
            currency = case when h.has_currency then h.currency else o.currency end,
            due_date = case when h.has_due_date then h.due_date::date else o.due_date end,
            late_penalty = case when h.has_late_penalty then coalesce(h.late_penalty::boolean, false)
                                else o.late_penalty end
      from hdr h
      join public.customers c on c.workspace = ws and c.code = h.customer_code
      where o.workspace = ws and o.order_ref = h.ref
      returning o.id
    ),
    ins as (
      insert into public.orders
        (workspace, order_ref, customer_id, destination, consignee, currency, due_date, late_penalty)
      select ws, h.ref, c.id, h.destination, h.consignee, h.currency,
             h.due_date::date, coalesce(h.late_penalty::boolean, false)
      from hdr h
      join public.customers c on c.workspace = ws and c.code = h.customer_code
      where not exists (select 1 from public.orders o where o.workspace = ws and o.order_ref = h.ref)
      returning id
    )
    select array(select id from upd union all select id from ins),
           (select count(*) from ins), (select count(*) from upd)
      into order_ids, n_ins, n_upd;

    -- Lines, keyed by (order, line_no): line_no from the file, or 1..n in file
    -- order per order_ref when the file has none. Lines of these orders that
    -- are not in the file are deleted; the others are updated in place (so
    -- their ids stay stable for rows that reference them), and new ones are
    -- inserted. Optional line fields absent from the row keep their value.
    with src as (
      select o.id as order_id, e.value as v,
             coalesce((nullif(e.value->>'line_no', ''))::int,
                      (row_number() over (partition by e.value->>'order_ref' order by e.ordinality))::int) as ln
      from jsonb_array_elements(rows) with ordinality as e
      join public.orders o on o.workspace = ws and o.order_ref = e.value->>'order_ref'
    ),
    del as (
      delete from public.order_lines l
      where l.order_id = any (order_ids)
        and not exists (select 1 from src s where s.order_id = l.order_id and s.ln = l.line_no)
    ),
    upd as (
      update public.order_lines as l
        set sku = s.v->>'sku',
            quantity = (s.v->>'quantity')::numeric,
            description = case when s.v ? 'description' then nullif(s.v->>'description', '') else l.description end,
            unit = case when s.v ? 'unit' then nullif(s.v->>'unit', '') else l.unit end,
            unit_price = case when s.v ? 'unit_price' then (nullif(s.v->>'unit_price', ''))::numeric
                              else l.unit_price end
      from src s
      where l.order_id = s.order_id and l.line_no = s.ln
    )
    insert into public.order_lines
      (workspace, order_id, line_no, sku, description, quantity, unit, unit_price)
    select ws, s.order_id, s.ln, s.v->>'sku', nullif(s.v->>'description', ''),
           (s.v->>'quantity')::numeric, nullif(s.v->>'unit', ''), (nullif(s.v->>'unit_price', ''))::numeric
    from src s
    where not exists (select 1 from public.order_lines l where l.order_id = s.order_id and l.line_no = s.ln);
  end if;

  return jsonb_build_object('inserted', n_ins, 'updated', n_upd);
end
$$;

revoke all on function public.import_master_data(text, jsonb) from public, anon, service_role;
grant execute on function public.import_master_data(text, jsonb) to authenticated;
