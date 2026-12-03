-- Class demo database. Run in the SQL editor of a dedicated Supabase project.
begin;

create table if not exists public.docs (
  kind text not null,
  id text not null,
  data jsonb not null,
  primary key (kind, id)
);
alter table public.docs add column if not exists owner_key bytea;
alter table public.docs enable row level security;
revoke all on public.docs from public, anon, authenticated;
drop policy if exists "demo read" on public.docs;
drop policy if exists "demo insert" on public.docs;
drop policy if exists "demo update" on public.docs;
drop policy if exists "demo delete" on public.docs;
drop function if exists public.place_order(jsonb, int);
drop function if exists public.claim_deal(text, int, jsonb, jsonb, bigint);
drop function if exists public.take_stock(jsonb);

create table if not exists public.demo_menu (
  id text primary key,
  canteen text not null,
  dish text not null,
  name text not null,
  price int not null,
  starting_stock int not null
);
alter table public.demo_menu enable row level security;
revoke all on public.demo_menu from public, anon, authenticated;

-- Mirrors seedMenu() in src/lib/seed.ts.
insert into public.demo_menu values
  ('lpu-25~thali', 'lpu-25', 'thali', 'Veg Thali', 80, 30),
  ('lpu-25~rajma-chawal', 'lpu-25', 'rajma-chawal', 'Rajma Chawal', 60, 25),
  ('lpu-25~chole-bhature', 'lpu-25', 'chole-bhature', 'Chole Bhature', 70, 20),
  ('lpu-25~aloo-paratha', 'lpu-25', 'aloo-paratha', 'Aloo Paratha', 45, 25),
  ('lpu-25~samosa', 'lpu-25', 'samosa', 'Samosa (2 pc)', 15, 50),
  ('lpu-25~chai', 'lpu-25', 'chai', 'Cutting Chai', 10, 150),
  ('lpu-25~lassi', 'lpu-25', 'lassi', 'Sweet Lassi', 30, 4),
  ('lpu-26~momos', 'lpu-26', 'momos', 'Veg Momos', 60, 30),
  ('lpu-26~chowmein', 'lpu-26', 'chowmein', 'Hakka Chowmein', 70, 25),
  ('lpu-26~kathi-roll', 'lpu-26', 'kathi-roll', 'Paneer Kathi Roll', 70, 20),
  ('lpu-26~sandwich', 'lpu-26', 'sandwich', 'Bombay Grilled Sandwich', 50, 25),
  ('lpu-26~pav-bhaji', 'lpu-26', 'pav-bhaji', 'Pav Bhaji', 70, 18),
  ('lpu-26~cold-coffee', 'lpu-26', 'cold-coffee', 'Cold Coffee', 50, 30),
  ('lpu-26~shikanji', 'lpu-26', 'shikanji', 'Shikanji', 20, 40),
  ('lpu-27~cold-coffee', 'lpu-27', 'cold-coffee', 'Cold Coffee', 60, 30),
  ('lpu-27~filter-coffee', 'lpu-27', 'filter-coffee', 'Filter Coffee', 25, 60),
  ('lpu-27~sandwich', 'lpu-27', 'sandwich', 'Bombay Grilled Sandwich', 55, 20),
  ('lpu-27~vada-pav', 'lpu-27', 'vada-pav', 'Vada Pav', 25, 30),
  ('lpu-27~pakora', 'lpu-27', 'pakora', 'Onion Pakora', 35, 20),
  ('lpu-27~jalebi', 'lpu-27', 'jalebi', 'Jalebi (100 g)', 30, 15),
  ('lpu-27~chai', 'lpu-27', 'chai', 'Cutting Chai', 12, 120),
  ('lpu-28~biryani', 'lpu-28', 'biryani', 'Chicken Biryani', 130, 35),
  ('lpu-28~masala-dosa', 'lpu-28', 'masala-dosa', 'Masala Dosa', 60, 25),
  ('lpu-28~idli', 'lpu-28', 'idli', 'Idli Sambar', 40, 30),
  ('lpu-28~paneer-tikka', 'lpu-28', 'paneer-tikka', 'Paneer Tikka', 110, 15),
  ('lpu-28~pav-bhaji', 'lpu-28', 'pav-bhaji', 'Pav Bhaji', 70, 20),
  ('lpu-28~sugarcane', 'lpu-28', 'sugarcane', 'Sugarcane Juice', 30, 40),
  ('lpu-28~lassi', 'lpu-28', 'lassi', 'Sweet Lassi', 35, 20),
  ('sit-c~rajma-chawal', 'sit-c', 'rajma-chawal', 'Rajma Chawal', 70, 30),
  ('sit-c~chole-bhature', 'sit-c', 'chole-bhature', 'Chole Bhature', 80, 15),
  ('sit-c~thali', 'sit-c', 'thali', 'Veg Thali', 90, 22),
  ('sit-c~aloo-paratha', 'sit-c', 'aloo-paratha', 'Aloo Paratha', 50, 25),
  ('sit-c~samosa', 'sit-c', 'samosa', 'Samosa (2 pc)', 20, 40),
  ('sit-c~pakora', 'sit-c', 'pakora', 'Onion Pakora', 30, 20),
  ('sit-c~jalebi', 'sit-c', 'jalebi', 'Jalebi (100 g)', 30, 15),
  ('sit-c~chai', 'sit-c', 'chai', 'Cutting Chai', 10, 120),
  ('sit-c~lassi', 'sit-c', 'lassi', 'Sweet Lassi', 35, 3),
  ('sit-b~masala-dosa', 'sit-b', 'masala-dosa', 'Masala Dosa', 60, 20),
  ('sit-b~idli', 'sit-b', 'idli', 'Idli Sambar', 40, 30),
  ('sit-b~medu-vada', 'sit-b', 'medu-vada', 'Medu Vada', 40, 24),
  ('sit-b~upma', 'sit-b', 'upma', 'Upma', 35, 18),
  ('sit-b~bisi-bele-bath', 'sit-b', 'bisi-bele-bath', 'Bisi Bele Bath', 60, 14),
  ('sit-b~poha', 'sit-b', 'poha', 'Kanda Poha', 30, 0),
  ('sit-b~filter-coffee', 'sit-b', 'filter-coffee', 'Filter Coffee', 20, 80),
  ('sit-a~sandwich', 'sit-a', 'sandwich', 'Bombay Grilled Sandwich', 50, 25),
  ('sit-a~kathi-roll', 'sit-a', 'kathi-roll', 'Paneer Kathi Roll', 70, 18),
  ('sit-a~vada-pav', 'sit-a', 'vada-pav', 'Vada Pav', 25, 30),
  ('sit-a~pav-bhaji', 'sit-a', 'pav-bhaji', 'Pav Bhaji', 70, 20),
  ('sit-a~momos', 'sit-a', 'momos', 'Veg Momos', 60, 24),
  ('sit-a~cold-coffee', 'sit-a', 'cold-coffee', 'Cold Coffee', 45, 30),
  ('sit-a~shikanji', 'sit-a', 'shikanji', 'Shikanji', 20, 50),
  ('sit-d~sugarcane', 'sit-d', 'sugarcane', 'Sugarcane Juice', 30, 40),
  ('sit-d~shikanji', 'sit-d', 'shikanji', 'Shikanji', 20, 50),
  ('sit-d~lassi', 'sit-d', 'lassi', 'Sweet Lassi', 40, 20),
  ('sit-d~cold-coffee', 'sit-d', 'cold-coffee', 'Cold Coffee', 50, 25),
  ('sit-e~biryani', 'sit-e', 'biryani', 'Chicken Biryani', 120, 30),
  ('sit-e~paneer-tikka', 'sit-e', 'paneer-tikka', 'Paneer Tikka', 110, 15),
  ('sit-e~chowmein', 'sit-e', 'chowmein', 'Hakka Chowmein', 70, 25),
  ('sit-e~momos', 'sit-e', 'momos', 'Veg Momos', 60, 30),
  ('sit-e~chai', 'sit-e', 'chai', 'Cutting Chai', 15, 100),
  ('sie-main~misal-pav', 'sie-main', 'misal-pav', 'Misal Pav', 60, 25),
  ('sie-main~poha', 'sie-main', 'poha', 'Kanda Poha', 30, 30),
  ('sie-main~vada-pav', 'sie-main', 'vada-pav', 'Vada Pav', 20, 50),
  ('sie-main~pav-bhaji', 'sie-main', 'pav-bhaji', 'Pav Bhaji', 70, 20),
  ('sie-main~thali', 'sie-main', 'thali', 'Veg Thali', 85, 20),
  ('sie-main~chai', 'sie-main', 'chai', 'Cutting Chai', 10, 120),
  ('sie-it~momos', 'sie-it', 'momos', 'Veg Momos', 60, 30),
  ('sie-it~chowmein', 'sie-it', 'chowmein', 'Hakka Chowmein', 70, 25),
  ('sie-it~sandwich', 'sie-it', 'sandwich', 'Bombay Grilled Sandwich', 50, 20),
  ('sie-it~kathi-roll', 'sie-it', 'kathi-roll', 'Paneer Kathi Roll', 70, 15),
  ('sie-it~cold-coffee', 'sie-it', 'cold-coffee', 'Cold Coffee', 45, 30),
  ('ku-darshini~idli', 'ku-darshini', 'idli', 'Idli Sambar', 35, 40),
  ('ku-darshini~masala-dosa', 'ku-darshini', 'masala-dosa', 'Masala Dosa', 55, 25),
  ('ku-darshini~medu-vada', 'ku-darshini', 'medu-vada', 'Medu Vada', 35, 30),
  ('ku-darshini~bisi-bele-bath', 'ku-darshini', 'bisi-bele-bath', 'Bisi Bele Bath', 55, 15),
  ('ku-darshini~upma', 'ku-darshini', 'upma', 'Upma', 30, 20),
  ('ku-darshini~filter-coffee', 'ku-darshini', 'filter-coffee', 'Filter Coffee', 18, 100),
  ('ku-fc~biryani', 'ku-fc', 'biryani', 'Chicken Biryani', 140, 30),
  ('ku-fc~chole-bhature', 'ku-fc', 'chole-bhature', 'Chole Bhature', 90, 15),
  ('ku-fc~paneer-tikka', 'ku-fc', 'paneer-tikka', 'Paneer Tikka', 120, 15),
  ('ku-fc~sandwich', 'ku-fc', 'sandwich', 'Bombay Grilled Sandwich', 60, 20),
  ('ku-fc~sugarcane', 'ku-fc', 'sugarcane', 'Sugarcane Juice', 30, 40),
  ('ku-fc~jalebi', 'ku-fc', 'jalebi', 'Jalebi (100 g)', 40, 15)
on conflict (id) do update set canteen = excluded.canteen, dish = excluded.dish,
  name = excluded.name, price = excluded.price, starting_stock = excluded.starting_stock;

-- Mirrors the campus operating hours in src/lib/seed.ts.
create table if not exists public.demo_canteens (
  id text primary key,
  opens time not null,
  closes time not null,
  check (closes > opens)
);
alter table public.demo_canteens enable row level security;
revoke all on public.demo_canteens from public, anon, authenticated;

insert into public.demo_canteens (id, opens, closes) values
  ('lpu-25', '08:00', '20:00'),
  ('lpu-26', '08:00', '20:00'),
  ('lpu-27', '08:00', '20:00'),
  ('lpu-28', '08:00', '20:00'),
  ('sit-c', '08:30', '17:30'),
  ('sit-b', '08:00', '17:00'),
  ('sit-a', '09:00', '18:00'),
  ('sit-d', '09:00', '17:00'),
  ('sit-e', '18:00', '23:30'),
  ('sie-main', '08:00', '17:30'),
  ('sie-it', '09:00', '19:00'),
  ('ku-darshini', '07:30', '16:30'),
  ('ku-fc', '11:00', '20:00')
on conflict (id) do update set opens = excluded.opens, closes = excluded.closes;

create or replace function public.demo_defaults() returns void
language sql set search_path = '' as $$
  insert into public.docs (kind, id, data)
    select 'stock', id, jsonb_build_object('stock', starting_stock) from public.demo_menu
    union all select 'ops', id, '{"slotCap":15,"delayMin":0}'::jsonb from public.demo_canteens
    union all select 'clock', 'global', '{"offset":0}'::jsonb
    union all select 'settings', 'global', '{"leadMin":15,"autoKitchen":true}'::jsonb
    on conflict (kind, id) do nothing;
$$;
select public.demo_defaults();

create or replace function public.demo_is_staff() returns boolean
language sql stable set search_path = '' as $$
  select coalesce(auth.jwt()->'app_metadata'->>'preserve_staff' = 'true', false);
$$;

create or replace function public.demo_owner(p_key text) returns bytea
language sql immutable set search_path = '' as $$
  select case when p_key ~ '^[0-9a-f]{64}$' then sha256(convert_to(p_key, 'UTF8')) end;
$$;

create or replace function public.demo_now() returns bigint
language sql stable set search_path = '' as $$
  select (extract(epoch from statement_timestamp()) * 1000)::bigint
    + coalesce((select (data->>'offset')::bigint from public.docs where kind = 'clock' and id = 'global'), 0);
$$;

create or replace function public.demo_token() returns text
language plpgsql set search_path = '' as $$
declare candidate text;
begin
  loop
    candidate := 'PS-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 5));
    exit when not exists (select 1 from public.docs where kind = 'order' and data->>'token' = candidate);
  end loop;
  return candidate;
end $$;

create or replace function public.demo_snapshot(p_key text) returns jsonb
language sql stable security definer set search_path = '' as $$
  with viewer as (select public.demo_is_staff() as staff, public.demo_owner(p_key) as owner_key)
  select jsonb_build_object(
    'staff', viewer.staff,
    'rows', coalesce((
      select jsonb_agg(jsonb_build_object('kind', kind, 'id', id, 'data',
        case when kind = 'deal' and not viewer.staff then jsonb_set(data, '{claims}', '[]'::jsonb) else data end)
        order by kind, id)
      from public.docs
      where kind <> 'order' or viewer.staff or docs.owner_key = viewer.owner_key
    ), '[]'::jsonb),
    'loads', coalesce((
      select jsonb_object_agg(slot, n) from (
        select (data->>'canteenId') || ':' || (data->>'slotStart') as slot, count(*) as n
        from public.docs where kind = 'order' and data->>'status' not in ('forfeited', 'cancelled')
        group by 1
      ) loads
    ), '{}'::jsonb)
  ) from viewer;
$$;

create or replace function public.demo_place_order(p_key text, p_order jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  owner bytea := public.demo_owner(p_key);
  order_id text := p_order->>'id';
  canteen_id text := p_order->>'canteenId';
  slot bigint := (p_order->>'slotStart')::bigint;
  display_name text := btrim(p_order->>'userName');
  order_time bigint;
  campus_day date;
  pickup_time timestamp;
  lead_minutes int;
  hours public.demo_canteens%rowtype;
  cap int;
  line jsonb;
  dish public.demo_menu%rowtype;
  qty int;
  stock int;
  lines jsonb := '[]'::jsonb;
  total int := 0;
  placed jsonb;
begin
  if owner is null or coalesce(length(display_name), 0) not between 2 and 60
     or coalesce(length(order_id), 0) not between 8 and 64
     or coalesce(length(p_order->>'userId'), 0) not between 8 and 64
     or coalesce(p_order->>'payMethod', '') not in ('wallet', 'upi')
     or coalesce(p_order->>'serving', '') not in ('packed', 'dine-in')
     or coalesce(jsonb_array_length(p_order->'lines'), 0) not between 1 and 30 then
    raise exception 'Check your name and cart, then try again.';
  end if;
  perform pg_advisory_xact_lock(172534286);
  select data into placed from public.docs where kind = 'order' and id = order_id and owner_key = owner;
  if found then return placed; end if;

  order_time := public.demo_now();
  select * into hours from public.demo_canteens where id = canteen_id;
  if not found then raise exception 'Choose a canteen.'; end if;
  select (data->>'slotCap')::int into cap from public.docs where kind = 'ops' and id = canteen_id;
  select (data->>'leadMin')::int into lead_minutes from public.docs where kind = 'settings' and id = 'global';
  campus_day := (to_timestamp(order_time / 1000.0) at time zone 'Asia/Kolkata')::date;
  pickup_time := to_timestamp(slot / 1000.0) at time zone 'Asia/Kolkata';
  if slot is null or slot % 300000 <> 0 or slot < order_time + coalesce(lead_minutes, 15) * 60000
     or pickup_time < campus_day + hours.opens
     or pickup_time > campus_day + hours.closes - interval '5 minutes' then
    raise exception 'That pickup time is no longer available. Choose another time.';
  end if;
  if (select count(*) from public.docs where kind = 'order'
      and data->>'canteenId' = canteen_id and data->>'slotStart' = slot::text
      and data->>'status' not in ('forfeited', 'cancelled')) >= cap then
    raise exception 'That slot just filled up. Pick the next one.';
  end if;

  for line in select value from jsonb_array_elements(p_order->'lines') loop
    qty := (line->>'qty')::int;
    select * into dish from public.demo_menu where id = line->>'itemId' and canteen = canteen_id;
    if not found or qty is null or qty not between 1 and 10 then raise exception 'Check the items in your cart.'; end if;
    select (data->>'stock')::int into stock from public.docs where kind = 'stock' and id = dish.id;
    if stock is null or stock < qty then raise exception '% just sold out.', dish.name; end if;
    update public.docs set data = jsonb_build_object('stock', stock - qty) where kind = 'stock' and id = dish.id;
    lines := lines || jsonb_build_array(jsonb_build_object('itemId', dish.id, 'dishId', dish.dish, 'name', dish.name, 'price', dish.price, 'qty', qty));
    total := total + dish.price * qty;
  end loop;

  placed := jsonb_build_object(
    'id', order_id, 'token', public.demo_token(), 'canteenId', canteen_id, 'userId', p_order->>'userId',
    'userName', display_name, 'regNo', '', 'status', 'placed', 'createdAt', order_time, 'slotStart', slot,
    'payMethod', p_order->>'payMethod', 'serving', p_order->>'serving', 'lines', lines, 'total', total
  );
  insert into public.docs (kind, id, data, owner_key) values ('order', order_id, placed, owner);
  return placed;
end $$;

create or replace function public.demo_cancel_order(p_key text, p_id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  owner bytea := public.demo_owner(p_key);
  o jsonb;
  l jsonb;
  d jsonb;
  deals jsonb := '[]'::jsonb;
  t bigint;
  expires bigint;
  refund int;
begin
  perform pg_advisory_xact_lock(172534286);
  select data into o from public.docs where kind = 'order' and id = p_id
    and (owner_key = owner or (public.demo_is_staff() and data->>'userId' = 'sim' and owner_key is null));
  if not found then raise exception 'Order not found.'; end if;
  if o->>'status' = 'cancelled' then
    select coalesce(jsonb_agg(jsonb_set(data, '{claims}', '[]'::jsonb)), '[]'::jsonb) into deals
      from public.docs where kind = 'deal' and data->>'fromOrderId' = p_id;
    return jsonb_build_object('order', o, 'deals', deals, 'refund', o->'refund');
  end if;
  t := public.demo_now();
  expires := (o->>'slotStart')::bigint + 1200000 + 60000 * coalesce((
    select (data->>'delayMin')::int from public.docs where kind = 'ops' and id = o->>'canteenId'
  ), 0);
  if o ? 'dealId' or o->>'status' not in ('placed', 'preparing', 'ready') or t >= expires then
    raise exception 'This order can no longer be cancelled.';
  end if;
  refund := round((o->>'total')::numeric / 2);
  for l in select value from jsonb_array_elements(o->'lines') loop
    d := l || jsonb_strip_nulls(jsonb_build_object(
      'id', gen_random_uuid(), 'canteenId', o->>'canteenId', 'fromOrderId', p_id, 'sellerId', o->>'userId',
      'dealPrice', (l->>'price')::int / 2, 'left', l->'qty', 'slotStart', o->'slotStart',
      'serving', coalesce(o->>'serving', 'packed'), 'stage', o->>'status', 'shelf', o->'shelf',
      'readyAt', o->'readyAt', 'createdAt', t, 'expiresAt', expires, 'status', 'live', 'claims', '[]'::jsonb
    ));
    insert into public.docs (kind, id, data, owner_key) values ('deal', d->>'id', d, owner);
    deals := deals || jsonb_build_array(d);
  end loop;
  o := o || jsonb_build_object('status', 'cancelled', 'cancelledAt', t, 'refund', refund);
  update public.docs set data = o where kind = 'order' and id = p_id;
  return jsonb_build_object('order', o, 'deals', deals, 'refund', refund);
end $$;

create or replace function public.demo_claim_deal(p_key text, p_deal_id text, p_qty int, p_order jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  owner bytea := public.demo_owner(p_key);
  order_id text := p_order->>'id';
  display_name text := btrim(p_order->>'userName');
  t bigint;
  left_qty int;
  seller bytea;
  d jsonb;
  claimed jsonb;
begin
  if owner is null or coalesce(length(display_name), 0) not between 2 and 60
     or coalesce(length(order_id), 0) not between 8 and 64
     or coalesce(length(p_order->>'userId'), 0) not between 8 and 64
     or coalesce(p_order->>'payMethod', '') not in ('wallet', 'upi') or p_qty is null or p_qty not between 1 and 10 then
    raise exception 'Check your name and quantity, then try again.';
  end if;
  perform pg_advisory_xact_lock(172534286);
  select data, owner_key into d, seller from public.docs where kind = 'deal' and id = p_deal_id;
  select data into claimed from public.docs where kind = 'order' and id = order_id and owner_key = owner;
  if found then return jsonb_build_object('order', claimed, 'deal', jsonb_set(d, '{claims}', '[]'::jsonb)); end if;
  t := public.demo_now();
  left_qty := (d->>'left')::int - p_qty;
  if d is null or seller = owner or d->>'status' <> 'live' or (d->>'expiresAt')::bigint <= t or left_qty < 0 then
    raise exception 'Someone grabbed it first, or the deal ended.';
  end if;
  claimed := jsonb_strip_nulls(jsonb_build_object(
    'id', order_id, 'token', public.demo_token(), 'canteenId', d->>'canteenId', 'userId', p_order->>'userId',
    'userName', display_name, 'regNo', '', 'status', d->>'stage', 'createdAt', t, 'slotStart', d->'slotStart',
    'payMethod', p_order->>'payMethod', 'serving', d->>'serving', 'shelf', d->'shelf', 'readyAt', d->'readyAt',
    'preparingAt', case when d->>'stage' <> 'placed' then t end, 'dealId', p_deal_id,
    'lines', jsonb_build_array(jsonb_build_object('itemId', d->'itemId', 'dishId', d->'dishId', 'name', d->'name',
      'qty', p_qty, 'price', d->'dealPrice')), 'total', p_qty * (d->>'dealPrice')::int
  ));
  insert into public.docs (kind, id, data, owner_key) values ('order', order_id, claimed, owner);
  d := d || jsonb_build_object('left', left_qty, 'status', case when left_qty = 0 then 'sold' else 'live' end,
    'claims', d->'claims' || jsonb_build_array(jsonb_build_object('orderId', order_id, 'userId', p_order->>'userId',
      'userName', display_name, 'qty', p_qty, 'at', t)));
  update public.docs set data = d where kind = 'deal' and id = p_deal_id;
  return jsonb_build_object('order', claimed, 'deal', jsonb_set(d, '{claims}', '[]'::jsonb));
end $$;

-- Compare each edit with the staff browser's last copy before applying the batch.
-- A concurrent checkout or edit cannot be overwritten by a stale kitchen screen.
create or replace function public.demo_staff_save(p_changes jsonb, p_reset boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare change jsonb; current_data jsonb;
begin
  if not public.demo_is_staff() then raise exception 'Staff sign-in required.'; end if;
  perform pg_advisory_xact_lock(172534286);
  if p_reset then
    delete from public.docs;
    perform public.demo_defaults();
    return;
  end if;
  for change in select value from jsonb_array_elements(p_changes) loop
    select data into current_data from public.docs where kind = change->>'kind' and id = change->>'id';
    if coalesce(current_data, 'null'::jsonb) is distinct from change->'before' then
      raise exception 'The kitchen changed on another device. Please try again.';
    end if;
    if change->>'kind' = 'ops' and (
      not exists (select 1 from public.demo_canteens where id = change->>'id')
      or jsonb_typeof(change->'data'->'slotCap') is distinct from 'number'
      or coalesce(change->'data'->>'slotCap', '') !~ '^[1-9][0-9]{0,2}$'
    ) then
      raise exception 'Enter a whole-number capacity from 1 to 999.';
    end if;
    insert into public.docs (kind, id, data) values (change->>'kind', change->>'id', change->'data')
    on conflict (kind, id) do update set data = excluded.data;
  end loop;
end $$;

revoke execute on function public.demo_defaults(), public.demo_is_staff(), public.demo_owner(text),
  public.demo_now(), public.demo_token(), public.demo_snapshot(text), public.demo_place_order(text, jsonb),
  public.demo_cancel_order(text, text), public.demo_claim_deal(text, text, int, jsonb),
  public.demo_staff_save(jsonb, boolean) from public, anon, authenticated;
grant execute on function public.demo_snapshot(text), public.demo_place_order(text, jsonb),
  public.demo_cancel_order(text, text), public.demo_claim_deal(text, text, int, jsonb) to anon, authenticated;
grant execute on function public.demo_staff_save(jsonb, boolean) to authenticated;

commit;
