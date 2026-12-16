-- Email the baker about every new order.
--
-- The web app has no push notifications, so a baker would only see a new order by opening the
-- dashboard. After an order is committed, the database posts its details to a small Google Apps
-- Script web app (scripts/order-email.gs). The script sends the email from the owner's Gmail.
-- That's free, needs no domain, and no API key lives in the app.
--
-- Setup (once): deploy the script, then in the SQL Editor:
--   insert into public.app_settings (key, value) values
--     ('order_email_url', 'https://script.google.com/macros/s/…/exec'),
--     ('order_email_secret', '<the same secret as in the script>')
--   on conflict (key) do update set value = excluded.value;
-- Until both rows exist, nothing is sent and ordering works as before.

-- Server-only settings: RLS on, no policies, and no grants, so only SECURITY DEFINER functions
-- can read them.
create table public.app_settings (
  key text primary key,
  value text not null
);
alter table public.app_settings enable row level security;
revoke all on public.app_settings from public, anon, authenticated;

create function public.send_order_email(p_order uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
  o record;
  v_items jsonb;
  days constant text[] := array['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
begin
  select value into v_url from public.app_settings where key = 'order_email_url';
  select value into v_secret from public.app_settings where key = 'order_email_secret';
  if v_url is null or v_secret is null or v_url !~ '^https://script\.google\.com/' then
    return;
  end if;

  select ord.*, p.name as baker_name, p.notification_prefs as prefs, u.email as baker_email
    into o
    from public.orders ord
    join public.profiles p on p.id = ord.seller_id
    join auth.users u on u.id = ord.seller_id
   where ord.id = p_order;
  if not found or coalesce(o.baker_email, '') = '' then
    return;
  end if;
  -- Same switch as the in-app alert: Settings → "הזמנות חדשות".
  if not coalesce((o.prefs ->> 'orders')::boolean, true) then
    return;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
           'title', i.title, 'unit', i.unit, 'quantity', i.quantity, 'price', i.unit_price)
           order by i.title), '[]'::jsonb)
    into v_items
    from public.order_items i
   where i.order_id = p_order;

  perform net.http_post(
    url := v_url,
    body := jsonb_build_object(
      'secret', v_secret,
      'to', o.baker_email,
      'bakerName', o.baker_name,
      'buyerName', o.buyer_name,
      -- 9725XXXXXXXX → 05X-XXX-XXXX
      'buyerPhone', '0' || substr(o.buyer_phone, 4, 2) || '-' || substr(o.buyer_phone, 6, 3) || '-' || substr(o.buyer_phone, 9),
      'pickupDay', days[extract(dow from o.pickup_date)::int + 1],
      'pickupDate', to_char(o.pickup_date, 'DD/MM'),
      'pickupTime', to_char(o.pickup_time, 'HH24:MI'),
      'note', o.note,
      'total', o.total,
      'items', v_items
    ),
    headers := '{"Content-Type": "application/json"}'::jsonb
  );
exception when others then
  -- An email problem must never lose an order.
  raise warning 'order email failed: %', sqlerrm;
end;
$$;

revoke execute on function public.send_order_email(uuid) from public, anon, authenticated;

-- Deferred to commit, so the email sees the order's items and final total, and a rolled-back
-- order sends nothing.
create function public.orders_after_insert_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.send_order_email(new.id);
  return null;
end;
$$;

revoke execute on function public.orders_after_insert_email() from public, anon, authenticated;

create constraint trigger orders_email_baker
  after insert on public.orders
  deferrable initially deferred
  for each row execute function public.orders_after_insert_email();
