-- "New order" email to the baker (supabase/migrations/*_order_email.sql). See supabase/tests/run.sh.
\set ON_ERROR_STOP 1
\set QUIET 1
insert into auth.users (id, phone, email) values
 ('00000000-0000-0000-0000-00000000000a', '', 'michal@example.com'),
 ('00000000-0000-0000-0000-00000000000b', '', null);
create or replace function pg_temp.as_user(u text) returns void language sql as $$ select set_config('request.jwt.claim.sub', u, false) $$;
create or replace function pg_temp.today() returns date language sql as $$ select (now() at time zone 'Asia/Jerusalem')::date $$;

set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select public.create_my_profile('מיכל', '972501111111');
select public.set_my_location(31.372, 34.816);
insert into public.listings (title, category, price, unit, availability, baked_at)
  values ('עוגיות שוקולד', 'cookies', 25, 'קופסה', 'ready', current_date);
select public.set_my_store('michal');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select public.create_my_profile('דנה', '972502222222');
select public.set_my_location(31.375, 34.817);
insert into public.listings (title, category, price, availability, baked_at)
  values ('חלה', 'breads', 20, 'ready', current_date);
select public.set_my_store('dana');
reset role;

create function pg_temp.order_from(store text, title text) returns void language plpgsql as $$
declare l uuid; phone text; begin
  select id into l from public.listings where listings.title = order_from.title;
  -- a different buyer each time (max 3 orders a day per phone per store)
  phone := '052' || lpad((select count(*) from public.orders)::text, 7, '0');
  set local role anon;
  perform set_config('request.headers', '{"x-forwarded-for": "10.0.0.9"}', true);
  perform public.place_order(store, jsonb_build_array(jsonb_build_object('listing_id', l, 'quantity', 2)),
                             pg_temp.today() + 1, '17:30', 'נועה', phone, 'בלי אגוזים');
end $$;

-- 1. Not set up yet: ordering works, nothing is sent.
select pg_temp.order_from('michal', 'עוגיות שוקולד');
do $$ begin
  assert (select count(*) from public.orders) = 1;
  assert (select count(*) from net.test_calls) = 0;
  raise notice 'PASS before setup, an order goes through and no email is sent';
end $$;

-- 2. Settings are server-only.
do $$ begin
  set local role anon;
  begin
    perform * from public.app_settings;
    raise exception 'FAIL anon read app_settings';
  exception when insufficient_privilege then null; end;
  set local role authenticated;
  begin
    perform * from public.app_settings;
    raise exception 'FAIL user read app_settings';
  exception when insufficient_privilege then null; end;
  begin
    perform public.send_order_email(gen_random_uuid());
    raise exception 'FAIL user called send_order_email';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS app users cannot read the email settings or trigger emails themselves';
end $$;

insert into public.app_settings (key, value) values
  ('order_email_url', 'https://script.google.com/macros/s/TEST/exec'),
  ('order_email_secret', 'test-secret');

-- 3. A new order emails the baker with the full order.
select pg_temp.order_from('michal', 'עוגיות שוקולד');
do $$ declare b jsonb; begin
  assert (select count(*) from net.test_calls) = 1, 'one email';
  select body into b from net.test_calls;
  assert (select url from net.test_calls) = 'https://script.google.com/macros/s/TEST/exec';
  assert b ->> 'secret' = 'test-secret';
  assert b ->> 'to' = 'michal@example.com';
  assert b ->> 'buyerName' = 'נועה';
  assert b ->> 'buyerPhone' = '052-000-0001', b ->> 'buyerPhone';
  assert b ->> 'pickupTime' = '17:30';
  assert b ->> 'pickupDate' = to_char(pg_temp.today() + 1, 'DD/MM');
  assert (b ->> 'total')::int = 50, 'total after items';
  assert b -> 'items' -> 0 ->> 'title' = 'עוגיות שוקולד' and (b -> 'items' -> 0 ->> 'quantity')::int = 2;
  assert b ->> 'note' = 'בלי אגוזים';
  raise notice 'PASS a new order emails the baker: items, total 50, pickup day and time, buyer phone 052-000-0001';
end $$;

-- 4. A rejected order sends nothing.
do $$ declare l uuid; begin
  select id into l from public.listings where title = 'עוגיות שוקולד';
  set local role anon;
  perform set_config('request.headers', '{"x-forwarded-for": "10.0.0.9"}', true);
  perform public.place_order('michal', jsonb_build_array(jsonb_build_object('listing_id', l, 'quantity', 1)),
                             pg_temp.today() + 1, '23:30', 'יואב', '0541112222');
exception when invalid_parameter_value then null;
end $$;
do $$ begin
  assert (select count(*) from net.test_calls) = 1;
  raise notice 'PASS a rejected order sends no email';
end $$;

-- 5. Baker turned off "הזמנות חדשות" → no email (and a baker without an email gets none).
update public.profiles set notification_prefs = notification_prefs || '{"orders": false}' where name = 'מיכל';
select pg_temp.order_from('michal', 'עוגיות שוקולד');
select pg_temp.order_from('dana', 'חלה');
do $$ begin
  assert (select count(*) from public.orders) = 4;
  assert (select count(*) from net.test_calls) = 1;
  raise notice 'PASS no email when the baker turned off new-order alerts, or has no email address';
end $$;
update public.profiles set notification_prefs = notification_prefs || '{"orders": true}' where name = 'מיכל';

-- 6. Only a Google Apps Script address is ever called.
update public.app_settings set value = 'https://evil.example.com/hook' where key = 'order_email_url';
select pg_temp.order_from('michal', 'עוגיות שוקולד');
do $$ begin
  assert (select count(*) from net.test_calls) = 1;
  raise notice 'PASS order details are only sent to script.google.com';
end $$;
update public.app_settings set value = 'https://script.google.com/macros/s/TEST/exec' where key = 'order_email_url';

-- 7. A failing email never loses the order.
create or replace function net.http_post(url text, body jsonb default '{}', params jsonb default '{}', headers jsonb default '{}', timeout_milliseconds integer default 5000)
returns bigint language plpgsql as $$ begin raise exception 'network down'; end $$;
set client_min_messages = error;
select pg_temp.order_from('michal', 'עוגיות שוקולד');
set client_min_messages = notice;
do $$ begin
  assert (select count(*) from public.orders) = 6;
  raise notice 'PASS a failed email does not block the order';
end $$;
