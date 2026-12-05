-- Китобхона: СИНОВИ ТЎЛОВ. Supabase → SQL Editor → Run. Ҳамааш дар охир ROLLBACK мешавад, ҳеч чиз мондан намегирад.
-- Талаб: ҳамаи sql-файлҳо (аз ҷумла sql-himoya, sql-tolov). Натиҷа: «NOTICE: ҲАМА ГУЗАШТ» ё хато бо «ФАЛ: …».
begin;

insert into auth.users(id, email) values
 ('00000000-0000-4000-8000-0000000000b1','p-user@test.local'),
 ('00000000-0000-4000-8000-0000000000b2','p-other@test.local'),
 ('00000000-0000-4000-8000-0000000000b3','p-admin@test.local');
insert into public.profiles(id, name, name_key, role, premium_until) values
 ('00000000-0000-4000-8000-0000000000b1','P-user','p-user','user', null),
 ('00000000-0000-4000-8000-0000000000b2','P-other','p-other','user', null),
 ('00000000-0000-4000-8000-0000000000b3','P-admin','p-admin','admin', null);

do $t$
declare
  u1 uuid := '00000000-0000-4000-8000-0000000000b1'; u2 uuid := '00000000-0000-4000-8000-0000000000b2'; ad uuid := '00000000-0000-4000-8000-0000000000b3';
  lid uuid; p public.payments; p2 public.payments; p3 public.payments; r text; pu timestamptz; pu2 timestamptz; n int; ok boolean;
begin
  -- ===== нақша ва провайдер пешфарз баста =====
  begin perform public.pay_start(u1, 'mohona', 'dcnext'); raise exception 'ФАЛ: нақшаи хомӯш бо провайдери хомӯш харида шуд';
  exception when others then if sqlerrm not like '%unavailable%' then raise; end if; end;
  begin perform public.pay_start(u1, 'sinov', 'test'); raise exception 'ФАЛ: корбари оддӣ нақшаи синовӣ гирифт';
  exception when others then if sqlerrm not like '%forbidden%' then raise; end if; end;
  begin perform public.pay_start(u1, 'nope', 'test'); raise exception 'ФАЛ: нақшаи нодуруст қабул шуд';
  exception when others then if sqlerrm not like '%bad_plan%' then raise; end if; end;

  -- ===== админ бо провайдери синовӣ =====
  p := public.pay_start(ad, 'sinov', 'test');
  if p.status <> 'created' or p.amount <> 100 or p.days <> 1 then raise exception 'ФАЛ: сохтани пардохт: % % %', p.status, p.amount, p.days; end if;

  -- ===== корбар барои худаш (мо pay_start-ро бо service_role мехонем); нархро корбар таъин карда наметавонад =====
  update public.pay_plans set active = true where code = 'mohona';
  update public.pay_providers set enabled = true where code = 'dcnext';
  p := public.pay_start(u1, 'mohona', 'dcnext');
  if p.amount <> 1500 or p.days <> 30 then raise exception 'ФАЛ: нарх аз сервер нест'; end if;
  r := public.pay_attach(p.id, 'TXN-1'); if r <> 'ok' then raise exception 'ФАЛ: pay_attach %', r; end if;
  select status into r from public.payments where id = p.id; if r <> 'pending' then raise exception 'ФАЛ: ҳолат pending нест: %', r; end if;

  -- маблағи нодуруст → Премиум НЕ, ҳолат review
  r := public.pay_confirm(p.id, 'TXN-1', 100, '{"x":1}');
  if r <> 'amount_mismatch' then raise exception 'ФАЛ: маблағи нодуруст қабул шуд: %', r; end if;
  select premium_until into pu from public.profiles where id = u1; if pu is not null then raise exception 'ФАЛ: бо маблағи нодуруст Премиум дода шуд'; end if;
  select status into r from public.payments where id = p.id; if r <> 'review' then raise exception 'ФАЛ: ҳолат review нест: %', r; end if;
  -- review-ро худкор тасдиқ намекунем
  r := public.pay_confirm(p.id, 'TXN-1', 1500, null); if r <> 'review' then raise exception 'ФАЛ: review худкор тасдиқ шуд: %', r; end if;

  -- ===== пардохти дуруст, баъд хабари такрорӣ =====
  p2 := public.pay_start(u1, 'mohona', 'dcnext');
  r := public.pay_confirm(p2.id, 'TXN-2', 1500, '{"ok":1}'); if r <> 'ok' then raise exception 'ФАЛ: тасдиқ %', r; end if;
  select premium_until into pu from public.profiles where id = u1;
  if pu is null or pu < now() + interval '29 days 23 hours' or pu > now() + interval '30 days 1 hour' then raise exception 'ФАЛ: муддат нодуруст: %', pu; end if;
  r := public.pay_confirm(p2.id, 'TXN-2', 1500, '{"ok":1}'); if r <> 'already' then raise exception 'ФАЛ: такрор «already» нест: %', r; end if;
  select premium_until into pu2 from public.profiles where id = u1;
  if pu2 <> pu then raise exception 'ФАЛ: хабари такрорӣ Премиумро дубора дароз кард'; end if;

  -- ===== рақами бонк дубора = қатъ (ду пардохт як рақам) =====
  p3 := public.pay_start(u1, 'mohona', 'dcnext');
  r := public.pay_attach(p3.id, 'TXN-2'); if r <> 'dup_txn' then raise exception 'ФАЛ: рақами такрорӣ қабул шуд: %', r; end if;

  -- ===== рӯйхати дароз кардан: дар болои ҳозираи муддат =====
  r := public.pay_confirm(p3.id, 'TXN-3', 1500, null); if r <> 'ok' then raise exception 'ФАЛ: тасдиқи дуюм %', r; end if;
  select premium_until into pu2 from public.profiles where id = u1;
  if pu2 < pu + interval '29 days 23 hours' then raise exception 'ФАЛ: харидҳо ҷамъ нашуданд'; end if;

  -- ===== муҳлат тамом шуд, вале пул омад → ҳатман Премиум =====
  p := public.pay_start(u2, 'mohona', 'dcnext'); lid := p.id;
  update public.payments set status = 'expired', created_at = now() - interval '5 hours' where id = lid;
  r := public.pay_confirm(lid, 'TXN-LATE', 1500, null); if r <> 'ok' then raise exception 'ФАЛ: пардохти дер омада рад шуд: %', r; end if;
  select premium_until into pu from public.profiles where id = u2; if pu is null or pu < now() then raise exception 'ФАЛ: пардохти дер омада Премиум надод'; end if;

  -- ===== баргардонидан =====
  select premium_until into pu from public.profiles where id = u1;
  r := public.pay_refund(p2.id, 'тест'); if r <> 'ok' then raise exception 'ФАЛ: refund %', r; end if;
  select premium_until into pu2 from public.profiles where id = u1;
  if pu2 > pu - interval '29 days 23 hours' then raise exception 'ФАЛ: баргардонидан муддатро кам накард'; end if;
  if pu2 < now() then raise exception 'ФАЛ: баргардонидан аз ҳад зиёд кам кард (харидҳои дигар)'; end if;
  r := public.pay_refund(p2.id); if r <> 'already' then raise exception 'ФАЛ: refund-и такрорӣ %', r; end if;
  r := public.pay_confirm(p2.id, 'TXN-2', 1500, null); if r <> 'refunded' then raise exception 'ФАЛ: баъди refund тасдиқ шуд: %', r; end if;
  select premium_until into pu from public.profiles where id = u1;
  if pu <> pu2 then raise exception 'ФАЛ: баъди refund хабар Премиумро баргардонд'; end if;

  -- ===== бонк «нашуд» гуфт =====
  p := public.pay_start(u2, 'mohona', 'dcnext');
  r := public.pay_fail(p.id, 'отказ'); if r <> 'ok' then raise exception 'ФАЛ: pay_fail %', r; end if;
  r := public.pay_fail(p.id); if r <> 'ignored' then raise exception 'ФАЛ: pay_fail-и такрорӣ %', r; end if;

  -- ===== пардохти нест, рақами нест =====
  r := public.pay_confirm(gen_random_uuid(), 'X', 1, null); if r <> 'not_found' then raise exception 'ФАЛ: not_found %', r; end if;

  -- ===== корбар нест шуд, пул омад → review, не гум =====
  insert into auth.users(id, email) values ('00000000-0000-4000-8000-0000000000b9','p-gone@test.local');
  insert into public.profiles(id, name, name_key, role) values ('00000000-0000-4000-8000-0000000000b9','P-gone','p-gone','user');
  p := public.pay_start('00000000-0000-4000-8000-0000000000b9', 'mohona', 'dcnext');
  delete from public.profiles where id = '00000000-0000-4000-8000-0000000000b9';
  r := public.pay_confirm(p.id, 'TXN-GONE', 1500, null); if r <> 'review' then raise exception 'ФАЛ: ҳисоби нестшуда %', r; end if;
  select status into r from public.payments where id = p.id; if r <> 'review' then raise exception 'ФАЛ: ҳолат review нест'; end if;

  -- ===== маҳдудият: 5 пардохти кушода дар як соат =====
  for n in 1..5 loop perform public.pay_start(u2, 'mohona', 'dcnext'); end loop;
  begin perform public.pay_start(u2, 'mohona', 'dcnext'); raise exception 'ФАЛ: маҳдудияти шумора кор накард';
  exception when others then if sqlerrm not like '%too_many%' then raise; end if; end;

  -- ================= RLS: чӣ корбар мебинад ва навишта метавонад =================
  perform set_config('request.jwt.claim.sub', u1::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', u1)::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.payments where user_id <> u1;
  if n <> 0 then execute 'reset role'; raise exception 'ФАЛ: корбар пардохти дигаронро мебинад'; end if;
  select count(*) into n from public.payments where user_id = u1;
  if n = 0 then execute 'reset role'; raise exception 'ФАЛ: корбар пардохти худро намебинад'; end if;
  select count(*) into n from public.pay_events;
  if n <> 0 then execute 'reset role'; raise exception 'ФАЛ: корбар сабти хабарҳоро мебинад'; end if;
  select count(*) into n from public.pay_plans where staff_only or not active;
  if n <> 0 then execute 'reset role'; raise exception 'ФАЛ: корбар нақшаи хомӯш/синовиро мебинад'; end if;
  select count(*) into n from public.pay_providers where staff_only or not enabled;
  if n <> 0 then execute 'reset role'; raise exception 'ФАЛ: корбар провайдери хомӯшро мебинад'; end if;
  -- навиштан наметавонад
  begin insert into public.payments(user_id, plan_code, days, amount, provider, status) values (u1,'mohona',30,1,'dcnext','paid'); execute 'reset role'; raise exception 'ФАЛ: корбар пардохт сохт';
  exception when others then if sqlerrm like 'ФАЛ%' then raise; end if; execute 'set local role authenticated'; end;
  begin update public.payments set status = 'paid' where user_id = u1; get diagnostics n = row_count; if n <> 0 then execute 'reset role'; raise exception 'ФАЛ: корбар ҳолати пардохтро тағйир дод'; end if;
  exception when others then if sqlerrm like 'ФАЛ%' then raise; end if; execute 'set local role authenticated'; end;
  begin update public.pay_plans set price = 1; get diagnostics n = row_count; if n <> 0 then execute 'reset role'; raise exception 'ФАЛ: корбар нархро тағйир дод'; end if;
  exception when others then if sqlerrm like 'ФАЛ%' then raise; end if; execute 'set local role authenticated'; end;
  -- функсияҳои сервер
  begin perform public.pay_confirm(p.id, 'EVIL', 1500, null); execute 'reset role'; raise exception 'ФАЛ: корбар pay_confirm-ро даъват кард';
  exception when others then if sqlerrm like 'ФАЛ%' then raise; end if; execute 'set local role authenticated'; end;
  begin perform public.pay_start(u1, 'sinov', 'test'); execute 'reset role'; raise exception 'ФАЛ: корбар pay_start-ро даъват кард';
  exception when others then if sqlerrm like 'ФАЛ%' then raise; end if; execute 'set local role authenticated'; end;
  begin perform public.admin_pay_refund(p.id); execute 'reset role'; raise exception 'ФАЛ: корбар admin_pay_refund-ро даъват кард';
  exception when others then if sqlerrm like 'ФАЛ%' then raise; end if; execute 'set local role authenticated'; end;
  begin perform public.admin_pay_toggle('plan','mohona',true); execute 'reset role'; raise exception 'ФАЛ: корбар admin_pay_toggle-ро даъват кард';
  exception when others then if sqlerrm like 'ФАЛ%' then raise; end if; execute 'set local role authenticated'; end;
  execute 'reset role';

  -- ===== админ: мебинад, мекушояд, баргардонида метавонад =====
  perform set_config('request.jwt.claim.sub', ad::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', ad)::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.payments; if n < 3 then execute 'reset role'; raise exception 'ФАЛ: админ пардохтҳоро намебинад'; end if;
  select count(*) into n from public.pay_plans where staff_only; if n = 0 then execute 'reset role'; raise exception 'ФАЛ: админ нақшаи синовиро намебинад'; end if;
  r := public.admin_pay_toggle('plan','solona',true); if r <> 'ok' then execute 'reset role'; raise exception 'ФАЛ: toggle %', r; end if;
  r := public.admin_pay_toggle('plan','sinov',false); if r <> 'not_found' then execute 'reset role'; raise exception 'ФАЛ: нақшаи синовиро хомӯш кардан мумкин: %', r; end if;
  select count(*) into n from public.admin_pay_summary(); if n = 0 then execute 'reset role'; raise exception 'ФАЛ: summary холӣ'; end if;
  execute 'reset role';

  raise notice 'ҲАМА ГУЗАШТ';
end $t$;

rollback;
