-- =============================================================================
-- Shuky · order link for home bakers
--
--   * Each baker can open a public store page: shuky.../<slug>. It opens without
--     signing up, so the link can be shared in the neighborhood WhatsApp group.
--   * Buyers order without an account: pickup day + time, items + quantities,
--     name + phone. Only the baker sees the buyer's details.
--   * The baker gets a push for every order and manages them per day
--     (paid / not paid, done / cancelled).
--   * Abuse limits: per device IP, per buyer phone and per store.
-- =============================================================================

alter type public.notification_kind add value if not exists 'order';

-- -----------------------------------------------------------------------------
-- Store link
-- -----------------------------------------------------------------------------
alter table public.profiles
  add column slug text unique,
  add column store_note text check (char_length(store_note) <= 200),
  add constraint profiles_slug_format check (slug ~ '^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$');

-- Words that are app routes (or could be confused with them) can't be store names.
create function public.is_reserved_slug(p_slug text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_slug = any (array[
    'admin', 'api', 'app', 'auth', 'blocked', 'email', 'help', 'home', 'index', 'legal', 'levels',
    'listing', 'location', 'login', 'name', 'new', 'notifications', 'orders', 'otp', 'privacy',
    'product', 'profile', 'products', 'safety', 'saved', 'search', 'settings', 'shop', 'shuky',
    'store', 'support', 'terms', 'trade', 'trades', 'welcome', 'www', 'my-link', 'link'
  ])
$$;

create function public.get_my_store()
returns table (slug text, store_note text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.slug, p.store_note from public.profiles p where p.id = (select auth.uid())
$$;

create function public.set_my_store(p_slug text, p_note text default null)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  clean text := lower(btrim(coalesce(p_slug, '')));
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if clean !~ '^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$' then
    raise exception 'invalid store link' using errcode = '22023';
  end if;
  if public.is_reserved_slug(clean) then
    raise exception 'store link taken' using errcode = '23505';
  end if;
  begin
    update public.profiles
    set slug = clean,
        store_note = nullif(btrim(coalesce(p_note, '')), '')
    where id = me;
  exception when unique_violation then
    raise exception 'store link taken' using errcode = '23505';
  end;
  return clean;
end;
$$;

revoke execute on function public.get_my_store() from public, anon;
revoke execute on function public.set_my_store(text, text) from public, anon;
grant execute on function public.get_my_store() to authenticated;
grant execute on function public.set_my_store(text, text) to authenticated;

-- -----------------------------------------------------------------------------
-- Public store page (no sign-in)
-- -----------------------------------------------------------------------------
create function public.get_store(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'slug', p.slug,
    'name', p.name,
    'community', p.community,
    'note', p.store_note,
    'listings', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', l.id, 'title', l.title, 'category', l.category, 'price', l.price, 'unit', l.unit,
        'description', l.description, 'availability', l.availability, 'baked_at', l.baked_at,
        'notice_days', l.notice_days, 'dietary', l.dietary, 'photo_path', l.photo_path,
        'created_at', l.created_at)
        order by l.created_at desc)
      from public.listings l
      where l.seller_id = p.id and l.is_active and l.moderated_at is null), '[]'::jsonb)
  )
  from public.profiles p
  where p.slug = lower(btrim(p_slug)) and p.suspended_at is null
$$;

revoke execute on function public.get_store(text) from public;
grant execute on function public.get_store(text) to anon, authenticated;

-- Photos of listings on a public store page can be viewed without signing in.
create function public.is_store_photo(p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.listings l
    join public.profiles s on s.id = l.seller_id
    where l.photo_path = p_path
      and l.is_active and l.moderated_at is null
      and s.slug is not null and s.suspended_at is null
  )
$$;

revoke execute on function public.is_store_photo(text) from public;
grant execute on function public.is_store_photo(text) to anon, authenticated;

create policy "Listing photos: anyone can view photos on a public store page"
  on storage.objects for select to anon
  using (bucket_id = 'listing-photos' and public.is_store_photo(name));

-- -----------------------------------------------------------------------------
-- Orders
-- -----------------------------------------------------------------------------
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles (id) on delete cascade,
  buyer_name text not null check (char_length(btrim(buyer_name)) between 2 and 40),
  buyer_phone text not null check (buyer_phone ~ '^9725[0-9]{8}$'),
  pickup_date date not null,
  pickup_time time not null,
  note text check (char_length(note) <= 300),
  total integer not null check (total >= 0),
  paid boolean not null default false,
  status text not null default 'new' check (status in ('new', 'done', 'cancelled')),
  created_at timestamptz not null default now()
);

create index orders_seller_pickup_idx on public.orders (seller_id, pickup_date, pickup_time);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  listing_id uuid references public.listings (id) on delete set null,
  title text not null,
  unit text,
  unit_price integer not null check (unit_price >= 0),
  quantity integer not null check (quantity between 1 and 50)
);

create index order_items_order_idx on public.order_items (order_id);

alter table public.orders enable row level security;
alter table public.order_items enable row level security;

create policy "Bakers see their orders"
  on public.orders for select to authenticated
  using (seller_id = (select auth.uid()));

create policy "Bakers update their orders"
  on public.orders for update to authenticated
  using (seller_id = (select auth.uid()))
  with check (seller_id = (select auth.uid()));

create policy "Bakers see the items of their orders"
  on public.order_items for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id and o.seller_id = (select auth.uid())));

revoke all on public.orders from anon, authenticated;
revoke all on public.order_items from anon, authenticated;
grant select on public.orders to authenticated;
grant update (paid, status) on public.orders to authenticated;
grant select on public.order_items to authenticated;

-- Abuse limit bookkeeping (IP per order attempt). Kept for a day.
create table public.order_attempts (
  ip text not null,
  created_at timestamptz not null default now()
);
create index order_attempts_ip_idx on public.order_attempts (ip, created_at);
alter table public.order_attempts enable row level security;
revoke all on public.order_attempts from anon, authenticated;

-- "050-123-4567" / "0501234567" / "972501234567" → "972501234567"
create function public.normalize_il_mobile(p_phone text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when d ~ '^05[0-9]{8}$' then '972' || substr(d, 2)
    else d
  end
  from (select regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g') as d) x
$$;

create function public.place_order(
  p_slug text,
  p_items jsonb,
  p_pickup_date date,
  p_pickup_time text,
  p_name text,
  p_phone text,
  p_note text default null
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  seller public.profiles;
  phone text := public.normalize_il_mobile(p_phone);
  today date := (now() at time zone 'Asia/Jerusalem')::date;
  v_ip text := nullif(btrim(split_part(coalesce(
    (current_setting('request.headers', true))::jsonb ->> 'x-forwarded-for', ''), ',', 1)), '');
  pickup time;
  item jsonb;
  l public.listings;
  qty integer;
  v_order uuid;
  v_total integer := 0;
  min_notice integer := 0;
  has_ready boolean := false;
  summary text := '';
  n_items integer;
begin
  select * into seller from public.profiles
  where slug = lower(btrim(coalesce(p_slug, ''))) and suspended_at is null;
  if seller.id is null then
    raise exception 'store not found' using errcode = 'P0002';
  end if;

  -- Buyer details
  if char_length(btrim(coalesce(p_name, ''))) not between 2 and 40 then
    raise exception 'invalid name' using errcode = '22023';
  end if;
  if phone !~ '^9725[0-9]{8}$' then
    raise exception 'invalid phone' using errcode = '22023';
  end if;

  -- Pickup
  if p_pickup_date is null or p_pickup_date < today or p_pickup_date > today + 14 then
    raise exception 'invalid pickup date' using errcode = '22023';
  end if;
  if coalesce(p_pickup_time, '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then
    raise exception 'invalid pickup time' using errcode = '22023';
  end if;
  pickup := p_pickup_time::time;
  if pickup < '06:00' or pickup > '22:00' then
    raise exception 'invalid pickup time' using errcode = '22023';
  end if;

  -- Items
  n_items := jsonb_array_length(coalesce(p_items, '[]'::jsonb));
  if jsonb_typeof(p_items) <> 'array' or n_items = 0 or n_items > 20 then
    raise exception 'invalid items' using errcode = '22023';
  end if;

  -- Abuse limits (checked before writing anything)
  if v_ip is not null and (select count(*) from public.order_attempts a
                         where a.ip = v_ip and a.created_at > now() - interval '1 hour') >= 10 then
    raise exception 'rate limit: too many orders';
  end if;
  if (select count(*) from public.orders o
      where o.seller_id = seller.id and o.buyer_phone = phone and o.created_at > now() - interval '24 hours') >= 3 then
    raise exception 'rate limit: too many orders';
  end if;
  if (select count(*) from public.orders o
      where o.seller_id = seller.id and o.created_at > now() - interval '24 hours') >= 100 then
    raise exception 'rate limit: too many orders';
  end if;
  if v_ip is not null then
    insert into public.order_attempts (ip) values (v_ip);
  end if;

  insert into public.orders (seller_id, buyer_name, buyer_phone, pickup_date, pickup_time, note, total)
  values (seller.id, btrim(p_name), phone, p_pickup_date, pickup, nullif(btrim(coalesce(p_note, '')), ''), 0)
  returning id into v_order;

  for item in select * from jsonb_array_elements(p_items) loop
    qty := (item ->> 'quantity')::integer;
    if qty is null or qty < 1 or qty > 50 then
      raise exception 'invalid items' using errcode = '22023';
    end if;
    select * into l from public.listings
    where id = (item ->> 'listing_id')::uuid
      and seller_id = seller.id and is_active and moderated_at is null;
    if l.id is null then
      raise exception 'item not available' using errcode = 'P0002';
    end if;
    if l.availability = 'preorder' then
      min_notice := greatest(min_notice, coalesce(l.notice_days, 1));
    else
      has_ready := true;
    end if;
    insert into public.order_items (order_id, listing_id, title, unit, unit_price, quantity)
    values (v_order, l.id, l.title, l.unit, l.price, qty);
    v_total := v_total + l.price * qty;
    summary := summary || case when summary = '' then '' else ', ' end || qty || ' × ' || l.title;
  end loop;

  if p_pickup_date < today + min_notice then
    raise exception 'pickup too soon' using errcode = '22023';
  end if;
  if has_ready and p_pickup_date > today + 2 then
    raise exception 'ready items pickup' using errcode = '22023';
  end if;

  update public.orders set total = v_total where id = v_order;

  perform public.notify(seller.id, 'order'::text::public.notification_kind,
    'הזמנה חדשה מ' || btrim(p_name),
    summary || ' · ' || to_char(p_pickup_date, 'DD/MM') || ' ' || to_char(pickup, 'HH24:MI'),
    '/orders');

  return jsonb_build_object(
    'order_id', v_order,
    'total', v_total,
    'seller_name', seller.name,
    'seller_phone', seller.phone
  );
end;
$$;

revoke execute on function public.place_order(text, jsonb, date, text, text, text, text) from public;
grant execute on function public.place_order(text, jsonb, date, text, text, text, text) to anon, authenticated;

-- New orders follow the "orders" notification preference (on by default).
create or replace function public.notify(
  p_user uuid,
  p_kind public.notification_kind,
  p_title text,
  p_body text,
  p_href text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  prefs jsonb;
  pref_key text := case p_kind::text
    when 'newListing' then 'newListings'
    when 'tradeConfirm' then 'orders'
    when 'tradeCompleted' then 'orders'
    when 'order' then 'orders'
    when 'report' then null -- moderation alerts can't be turned off
    else 'ratings'
  end;
begin
  select notification_prefs into prefs from public.profiles where id = p_user;
  if pref_key is null or prefs is null or coalesce((prefs ->> pref_key)::boolean, true) then
    insert into public.notifications (user_id, kind, title, body, href)
    values (p_user, p_kind, p_title, coalesce(p_body, ''), p_href);
  end if;
end;
$$;

revoke execute on function public.notify(uuid, public.notification_kind, text, text, text) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Data minimisation: orders are kept 90 days after pickup
-- -----------------------------------------------------------------------------
create or replace function public.purge_old_data()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.notifications where created_at < now() - interval '180 days';
  delete from public.contact_reveals where created_at < now() - interval '30 days';
  delete from public.listing_posts where created_at < now() - interval '7 days';
  delete from public.push_tokens where updated_at < now() - interval '270 days';
  delete from public.orders where pickup_date < current_date - 90;
  delete from public.order_attempts where created_at < now() - interval '1 day';
$$;

revoke execute on function public.purge_old_data() from public, anon, authenticated;
