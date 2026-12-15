-- Order link tests (supabase/migrations/*_orders.sql). See supabase/tests/run.sh.
\set ON_ERROR_STOP 1
\set QUIET 1
insert into auth.users values
 ('00000000-0000-0000-0000-00000000000a',''), ('00000000-0000-0000-0000-00000000000b','');
create or replace function pg_temp.as_user(u text) returns void language sql as $$ select set_config('request.jwt.claim.sub', u, false) $$;
create or replace function pg_temp.from_ip(ip text) returns void language sql as $$
  select set_config('request.headers', json_build_object('x-forwarded-for', ip)::text, false) $$;
create or replace function pg_temp.today() returns date language sql as $$ select (now() at time zone 'Asia/Jerusalem')::date $$;

-- a = baker מיכל, b = another baker
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select public.create_my_profile('מיכל', '972501111111');
select public.set_my_location(31.372, 34.816);
insert into public.listings (title, category, price, unit, availability, baked_at)
  values ('עוגיות שוקולד', 'cookies', 25, 'קופסה', 'ready', current_date);
insert into public.listings (title, category, price, availability, notice_days)
  values ('עוגת יום הולדת', 'cakes', 180, 'preorder', 2);
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select public.create_my_profile('דנה', '972502222222');
select public.set_my_location(31.375, 34.817);
insert into public.listings (title, category, price, availability, baked_at)
  values ('חלה', 'breads', 20, 'ready', current_date);

do $$ begin
  -- ---------- store link ----------
  perform pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
  assert public.set_my_store('Michal', 'איסוף מרחוב הדקל') = 'michal', 'slug lowercased';
  assert (select slug from public.get_my_store()) = 'michal', 'own slug';
  raise notice 'PASS a baker sets a store link (lowercased): michal';
  begin
    perform public.set_my_store('מיכל');
    raise exception 'FAIL hebrew slug accepted';
  exception when invalid_parameter_value then raise notice 'PASS store links are latin letters, digits and dashes'; end;
  begin
    perform public.set_my_store('settings');
    raise exception 'FAIL reserved slug accepted';
  exception when unique_violation then raise notice 'PASS app words (settings, admin…) are reserved'; end;
  perform pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
  begin
    perform public.set_my_store('michal');
    raise exception 'FAIL duplicate slug accepted';
  exception when unique_violation then raise notice 'PASS each store link is unique'; end;
end $$;

-- ---------- public store page, signed out ----------
reset role;
set role anon;
select pg_temp.from_ip('10.0.0.1');
do $$ declare s jsonb; begin
  s := public.get_store('michal');
  assert s ->> 'name' = 'מיכל', 'name';
  assert jsonb_array_length(s -> 'listings') = 2, 'two listings';
  assert s::text not like '%972501111111%', 'no phone';
  assert public.get_store('nobody') is null, 'unknown store';
  raise notice 'PASS the store page opens signed out: name + 2 listings, no phone number';
  begin
    perform * from public.orders;
    raise exception 'FAIL anon read orders';
  exception when insufficient_privilege then raise notice 'PASS signed-out visitors cannot read orders'; end;
end $$;

-- ---------- placing orders (signed out) ----------
do $$ declare r jsonb; cookies uuid; cake uuid; begin
  reset role;
  select id into cookies from public.listings where title = 'עוגיות שוקולד';
  select id into cake from public.listings where title = 'עוגת יום הולדת';
  set role anon;

  r := public.place_order('michal',
        jsonb_build_array(jsonb_build_object('listing_id', cookies, 'quantity', 2)),
        pg_temp.today() + 1, '17:30', 'נועה', '052-123-4567', 'בלי אגוזים בבקשה');
  assert (r ->> 'total')::int = 50, 'total 2 × 25';
  assert r ->> 'seller_phone' = '972501111111', 'baker phone for the WhatsApp follow-up';
  raise notice 'PASS a signed-out buyer orders 2 × עוגיות for tomorrow 17:30 (total 50)';

  begin
    perform public.place_order('michal', jsonb_build_array(jsonb_build_object('listing_id', cake, 'quantity', 1)),
                               pg_temp.today() + 1, '10:00', 'נועה', '0521234567');
    raise exception 'FAIL pre-order notice ignored';
  exception when invalid_parameter_value then raise notice 'PASS a pre-order respects the notice days (cake needs 2 days)'; end;

  r := public.place_order('michal', jsonb_build_array(jsonb_build_object('listing_id', cake, 'quantity', 1)),
                          pg_temp.today() + 2, '10:00', 'יואב', '0541112222');
  assert (r ->> 'total')::int = 180, 'cake total';
  raise notice 'PASS a pre-order 2 days ahead is accepted';

  begin
    perform public.place_order('michal', jsonb_build_array(jsonb_build_object('listing_id', cookies, 'quantity', 1)),
                               pg_temp.today() + 5, '10:00', 'יואב', '0541112222');
    raise exception 'FAIL ready item far in the future';
  exception when invalid_parameter_value then raise notice 'PASS ready-now items are picked up within 2 days'; end;

  begin
    perform public.place_order('michal', jsonb_build_array(jsonb_build_object('listing_id', cookies, 'quantity', 1)),
                               pg_temp.today() + 1, '23:30', 'יואב', '0541112222');
    raise exception 'FAIL night pickup';
  exception when invalid_parameter_value then raise notice 'PASS pickup times are between 06:00 and 22:00'; end;

  begin
    perform public.place_order('michal', jsonb_build_array(jsonb_build_object('listing_id', cookies, 'quantity', 1)),
                               pg_temp.today() + 1, '10:00', 'יואב', '03-1234567');
    raise exception 'FAIL landline accepted';
  exception when invalid_parameter_value then raise notice 'PASS the buyer phone must be an Israeli mobile'; end;

  begin
    perform public.place_order('michal', jsonb_build_array(jsonb_build_object('listing_id', cookies, 'quantity', 99)),
                               pg_temp.today() + 1, '10:00', 'יואב', '0541112222');
    raise exception 'FAIL quantity 99';
  exception when invalid_parameter_value then raise notice 'PASS quantities are 1-50'; end;
end $$;

-- an item from another baker can't be slipped into the order
do $$ declare challah uuid; begin
  reset role;
  select id into challah from public.listings where title = 'חלה';
  set role anon;
  begin
    perform public.place_order('michal', jsonb_build_array(jsonb_build_object('listing_id', challah, 'quantity', 1)),
                               pg_temp.today() + 1, '10:00', 'יואב', '0541112222');
    raise exception 'FAIL foreign item';
  exception when no_data_found then raise notice 'PASS only the store''s own items can be ordered'; end;
end $$;

-- ---------- abuse limits ----------
do $$ declare cookies uuid; begin
  reset role;
  select id into cookies from public.listings where title = 'עוגיות שוקולד';
  set role anon;
  -- same phone: 3 orders a day per store (נועה already has 1)
  perform pg_temp.from_ip('10.0.0.2');
  perform public.place_order('michal', jsonb_build_array(jsonb_build_object('listing_id', cookies, 'quantity', 1)),
                             pg_temp.today() + 1, '09:00', 'נועה', '0521234567');
  perform public.place_order('michal', jsonb_build_array(jsonb_build_object('listing_id', cookies, 'quantity', 1)),
                             pg_temp.today() + 1, '09:15', 'נועה', '0521234567');
  begin
    perform public.place_order('michal', jsonb_build_array(jsonb_build_object('listing_id', cookies, 'quantity', 1)),
                               pg_temp.today() + 1, '09:30', 'נועה', '0521234567');
    raise exception 'FAIL 4th order from one phone';
  exception when raise_exception then
    if sqlerrm like 'FAIL%' then raise; end if;
    raise notice 'PASS max 3 orders a day from one phone per store (%)', sqlerrm;
  end;
  -- same device: 10 orders an hour
  perform pg_temp.from_ip('10.0.0.3');
  for i in 1..10 loop
    perform public.place_order('michal', jsonb_build_array(jsonb_build_object('listing_id', cookies, 'quantity', 1)),
                               pg_temp.today() + 1, '12:00', 'שכן', '05' || (20000000 + i)::text);
  end loop;
  begin
    perform public.place_order('michal', jsonb_build_array(jsonb_build_object('listing_id', cookies, 'quantity', 1)),
                               pg_temp.today() + 1, '12:00', 'שכן', '0559999999');
    raise exception 'FAIL 11th order from one device';
  exception when raise_exception then
    if sqlerrm like 'FAIL%' then raise; end if;
    raise notice 'PASS max 10 orders an hour from one device';
  end;
end $$;

-- ---------- the baker's side ----------
reset role;
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
do $$ declare o public.orders; n public.notifications; begin
  assert (select count(*) from public.orders) = 14, 'baker sees all 14 orders: ' || (select count(*) from public.orders);
  select * into o from public.orders where buyer_name = 'נועה' and note is not null;
  assert o.buyer_phone = '972521234567' and o.note = 'בלי אגוזים בבקשה', 'buyer details';
  assert (select sum(quantity) from public.order_items where order_id = o.id) = 2, 'items';
  raise notice 'PASS the baker sees orders with buyer name, phone, note and items';

  select * into n from public.notifications where kind = 'order' order by created_at limit 1;
  assert n.title = 'הזמנה חדשה מנועה' and n.href = '/orders', 'notification: ' || coalesce(n.title, '-');
  raise notice 'PASS each order notifies the baker: % / %', n.title, n.body;

  update public.orders set paid = true where id = o.id;
  update public.orders set status = 'done' where id = o.id;
  assert (select paid and status = 'done' from public.orders where id = o.id), 'paid + done';
  raise notice 'PASS the baker marks an order paid and done';
  begin
    update public.orders set total = 1 where id = o.id;
    raise exception 'FAIL total editable';
  exception when insufficient_privilege then raise notice 'PASS order totals and buyer details are read-only'; end;
end $$;

select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
do $$ begin
  assert (select count(*) from public.orders) = 0, 'other baker sees nothing';
  assert (select count(*) from public.order_items) = 0, 'no items either';
  raise notice 'PASS another baker cannot see these orders';
end $$;

-- ---------- hidden / suspended ----------
reset role;
update public.listings set is_active = false, moderated_at = now() where title = 'עוגיות שוקולד';
set role anon;
do $$ begin
  assert jsonb_array_length(public.get_store('michal') -> 'listings') = 1, 'hidden listing not on the page';
  raise notice 'PASS listings hidden by moderation leave the store page';
end $$;
reset role;
update public.profiles set suspended_at = now() where id = '00000000-0000-0000-0000-00000000000a';
set role anon;
do $$ begin
  assert public.get_store('michal') is null, 'suspended store';
  raise notice 'PASS a suspended baker''s store page is closed';
end $$;
reset role;
