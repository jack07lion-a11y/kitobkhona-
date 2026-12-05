-- Китобхона: ТЎЛОВ — обуна (Премиум) бо ҳамён/карта (Тоҷикистон). Supabase → SQL Editor → Run. Такроран ишлатиш мумкин.
-- Талаб: sql-admin, sql-omor, sql-himoya (premium_until, is_admin). Баъд: docs/sql-tolov-test.sql
--
-- ФИКРИ АСОСӢ (барои бехатарии пули одамон):
--  * Нарх ва муддатро ФАҚАТ сервер (ҷадвали pay_plans) медонад. Барнома нарх намефиристад.
--  * Корбар ҳеҷ чиз навишта наметавонад: ҷадвалҳо барои навиштан баста, функсияҳо танҳо барои service_role
--    (яъне ТАНҲО Edge Function-и мо бо калиди махфӣ). Корбар фақат пардохтҳои ХУДРО мебинад.
--  * «Пардохт шуд» танҳо баъди хабари имзошудаи бонк (webhook) қабул мешавад, на аз гуфтаи барнома.
--  * pay_confirm такроршаванда (идемпотент) аст: хабари бонк ду бор омад — Премиум як бор дода мешавад.
--  * Маблағ мувофиқ нашавад — Премиум дода намешавад, ҳолат «review» (дастӣ санҷед). Пул гум намешавад.
--  * Пардохти дер омада (муҳлат тамом шуда) ҳам қабул мешавад: пули гирифташуда ҳатман Премиум медиҳад.
--  * Ҳар хабар дар pay_events сабт мешавад (санҷиш, баҳс).
--  * Провайдери «test» ва нақшаи «sinov» фақат барои админ: корбари оддӣ бо он Премиум гирифта наметавонад.
-- Маблағ дар ДИРАМ (1 сомонӣ = 100 дирам), то хатои нуқтаи ҳаракаткунанда нашавад.

-- ===== нақшаҳо (нарх ва муддат) =====
create table if not exists public.pay_plans (
  code text primary key,
  title text not null,
  days int not null check (days > 0),
  price int not null check (price > 0),          -- дирам
  active boolean not null default false,          -- пешфарз ХОМӮШ: то админ нею кушояд, ҳеҷ кас харида наметавонад
  staff_only boolean not null default false,      -- фақат админ (синов)
  sort int not null default 0
);
-- Нархҳои поён МУВАҚҚАТӢ ва хомӯшанд; ҳақиқиашро Ҷасурбек ва Ҷумъаназар мегузоранд.
insert into public.pay_plans(code, title, days, price, active, staff_only, sort) values
  ('sinov',  'Синов (1 рӯз, 1 сомонӣ)', 1,   100,   true,  true,  0),
  ('mohona', 'Як моҳ',                  30,  1500,  false, false, 1),
  ('solona', 'Як сол',                  365, 12000, false, false, 2)
on conflict (code) do nothing;

-- ===== провайдерҳо (роҳҳои пардохт) =====
create table if not exists public.pay_providers (
  code text primary key,
  title text not null,
  enabled boolean not null default false,         -- пешфарз ХОМӯш
  staff_only boolean not null default false,
  sort int not null default 0
);
insert into public.pay_providers(code, title, enabled, staff_only, sort) values
  ('test',   'Синов (бе пул, фақат админ)', true,  true,  0),
  ('dcnext', 'DC Next',                      false, false, 1)
on conflict (code) do nothing;

-- ===== пардохтҳо =====
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,                            -- бе FK: сабти ҳисобот ҳатто баъди нест кардани ҳисоб мемонад
  plan_code text not null,
  days int not null,
  amount int not null check (amount > 0),           -- дирам, аз pay_plans дар лаҳзаи сохтан
  currency text not null default 'TJS',
  provider text not null,
  provider_txn text,                                -- рақами пардохт дар бонк
  status text not null default 'created' check (status in ('created','pending','paid','failed','expired','refunded','review')),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  paid_at timestamptz,
  refunded_at timestamptz
);
create unique index if not exists payments_provider_txn_uq on public.payments(provider, provider_txn) where provider_txn is not null;
create index if not exists payments_user_idx on public.payments(user_id, created_at desc);
create index if not exists payments_status_idx on public.payments(status, created_at desc);

-- ===== сабти ҳамаи хабарҳо (санҷиш) =====
create table if not exists public.pay_events (
  id bigserial primary key,
  at timestamptz not null default now(),
  provider text,
  payment_id uuid,
  kind text not null,          -- create | webhook | confirm | refund | reject ...
  ok boolean,
  note text,
  raw jsonb
);

alter table public.pay_plans enable row level security;
alter table public.pay_providers enable row level security;
alter table public.payments enable row level security;
alter table public.pay_events enable row level security;

drop policy if exists "pay_plans read" on public.pay_plans;
create policy "pay_plans read" on public.pay_plans for select
  using (public.is_admin() or (active and not staff_only));
drop policy if exists "pay_providers read" on public.pay_providers;
create policy "pay_providers read" on public.pay_providers for select
  using (public.is_admin() or (enabled and not staff_only));
drop policy if exists "payments read own" on public.payments;
create policy "payments read own" on public.payments for select
  using (user_id = auth.uid() or public.is_admin());
drop policy if exists "pay_events admin" on public.pay_events;
create policy "pay_events admin" on public.pay_events for select using (public.is_admin());

-- Навиштан ҳеҷ кас наметавонад (на корбар, на админ аз барнома): танҳо service_role ва функсияҳо
revoke insert, update, delete, truncate on public.pay_plans, public.pay_providers, public.payments, public.pay_events from anon, authenticated;
grant select on public.pay_plans, public.pay_providers, public.payments to anon, authenticated;
grant select on public.pay_events to authenticated;
revoke all on public.pay_events from anon;

-- ===== дохилӣ: ҳамаи пардохтҳои кӯҳнаи бесоҳиб =====
create or replace function public.pay_expire_old() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update public.payments set status = 'expired', updated_at = now()
   where status in ('created','pending') and created_at < now() - interval '2 hours';
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.pay_expire_old() from public, anon, authenticated;
grant execute on function public.pay_expire_old() to service_role;

-- ===== 1) оғози пардохт (Edge Function бо service_role; user — аз JWT-и санҷидашуда) =====
create or replace function public.pay_start(p_user uuid, p_plan text, p_provider text) returns public.payments
language plpgsql security definer set search_path = public as $$
declare pl public.pay_plans; pv public.pay_providers; isadm boolean; n int; r public.payments;
begin
  if p_user is null then raise exception 'no_user'; end if;
  select * into pl from public.pay_plans where code = p_plan;
  if not found then raise exception 'bad_plan'; end if;
  select * into pv from public.pay_providers where code = p_provider;
  if not found then raise exception 'bad_provider'; end if;
  select coalesce((select role = 'admin' from public.profiles where id = p_user), false) into isadm;
  if (pl.staff_only or pv.staff_only) and not isadm then raise exception 'forbidden'; end if;
  if not isadm and (not pl.active or not pv.enabled) then raise exception 'unavailable'; end if;
  if not exists (select 1 from public.profiles where id = p_user) then raise exception 'no_profile'; end if;
  perform public.pay_expire_old();
  select count(*) into n from public.payments
   where user_id = p_user and status in ('created','pending') and created_at > now() - interval '1 hour';
  if n >= 5 then raise exception 'too_many'; end if;
  insert into public.payments(user_id, plan_code, days, amount, provider)
    values (p_user, pl.code, pl.days, pl.price, pv.code) returning * into r;
  insert into public.pay_events(provider, payment_id, kind, ok, note) values (pv.code, r.id, 'create', true, pl.code);
  return r;
end $$;
revoke all on function public.pay_start(uuid, text, text) from public, anon, authenticated;
grant execute on function public.pay_start(uuid, text, text) to service_role;

-- ===== 2) рақами бонкро мепайвандем (ҳолат: интизор) =====
create or replace function public.pay_attach(p_id uuid, p_txn text) returns text
language plpgsql security definer set search_path = public as $$
begin
  begin
    update public.payments set provider_txn = p_txn, status = 'pending', updated_at = now()
     where id = p_id and status = 'created';
  exception when unique_violation then return 'dup_txn'; end;
  return case when found then 'ok' else 'ignored' end;
end $$;
revoke all on function public.pay_attach(uuid, text) from public, anon, authenticated;
grant execute on function public.pay_attach(uuid, text) to service_role;

-- ===== 3) тасдиқи пардохт (аз webhook-и имзошуда) — идемпотент =====
create or replace function public.pay_confirm(p_id uuid, p_txn text, p_amount int, p_raw jsonb default null) returns text
language plpgsql security definer set search_path = public as $$
declare r public.payments; cur timestamptz; res text;
begin
  select * into r from public.payments where id = p_id for update;
  if not found then
    insert into public.pay_events(kind, ok, note, raw) values ('confirm', false, 'not_found '||coalesce(p_id::text,'null'), p_raw);
    return 'not_found';
  end if;
  if r.status = 'paid' then
    insert into public.pay_events(provider, payment_id, kind, ok, note, raw) values (r.provider, r.id, 'confirm', true, 'already', p_raw);
    return 'already';
  end if;
  if r.status = 'refunded' then
    insert into public.pay_events(provider, payment_id, kind, ok, note, raw) values (r.provider, r.id, 'confirm', false, 'refunded', p_raw);
    return 'refunded';
  end if;
  if r.status = 'review' then
    insert into public.pay_events(provider, payment_id, kind, ok, note, raw) values (r.provider, r.id, 'confirm', false, 'in_review', p_raw);
    return 'review';
  end if;
  -- маблағи бонк бояд айнан баробар бошад
  if p_amount is distinct from r.amount then
    update public.payments set status = 'review', note = 'amount_mismatch: омад '||coalesce(p_amount::text,'null')||', интизор '||r.amount, updated_at = now() where id = r.id;
    insert into public.pay_events(provider, payment_id, kind, ok, note, raw) values (r.provider, r.id, 'confirm', false, 'amount_mismatch', p_raw);
    return 'amount_mismatch';
  end if;
  if not exists (select 1 from public.profiles where id = r.user_id) then
    update public.payments set status = 'review', note = 'no_profile: корбар нест (пулро баргардонед)', updated_at = now() where id = r.id;
    insert into public.pay_events(provider, payment_id, kind, ok, note, raw) values (r.provider, r.id, 'confirm', false, 'no_profile', p_raw);
    return 'review';
  end if;
  begin
    update public.payments set provider_txn = coalesce(p_txn, provider_txn) where id = r.id;
  exception when unique_violation then
    update public.payments set status = 'review', note = 'dup_txn', updated_at = now() where id = r.id;
    insert into public.pay_events(provider, payment_id, kind, ok, note, raw) values (r.provider, r.id, 'confirm', false, 'dup_txn', p_raw);
    return 'review';
  end;
  select premium_until into cur from public.profiles where id = r.user_id for update;
  update public.profiles
     set premium_until = greatest(now(), coalesce(cur, now())) + make_interval(days => r.days)
   where id = r.user_id;
  update public.payments set status = 'paid', paid_at = now(), updated_at = now(), note = null where id = r.id;
  insert into public.pay_events(provider, payment_id, kind, ok, note, raw) values (r.provider, r.id, 'confirm', true, 'ok', p_raw);
  return 'ok';
end $$;
revoke all on function public.pay_confirm(uuid, text, int, jsonb) from public, anon, authenticated;
grant execute on function public.pay_confirm(uuid, text, int, jsonb) to service_role;

-- ===== 4) бонк гуфт «нашуд» =====
create or replace function public.pay_fail(p_id uuid, p_note text default null, p_raw jsonb default null) returns text
language plpgsql security definer set search_path = public as $$
declare r public.payments;
begin
  update public.payments set status = 'failed', note = p_note, updated_at = now()
   where id = p_id and status in ('created','pending') returning * into r;
  insert into public.pay_events(provider, payment_id, kind, ok, note, raw) values (r.provider, p_id, 'fail', r.id is not null, p_note, p_raw);
  return case when r.id is null then 'ignored' else 'ok' end;
end $$;
revoke all on function public.pay_fail(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.pay_fail(uuid, text, jsonb) to service_role;

-- ===== 5) баргардонидани пул: Премиуми ҳамон пардохт бекор мешавад (пулро худи бонк дар кабинет медиҳад) =====
create or replace function public.pay_refund(p_id uuid, p_note text default null) returns text
language plpgsql security definer set search_path = public as $$
declare r public.payments; cur timestamptz; nv timestamptz;
begin
  select * into r from public.payments where id = p_id for update;
  if not found then return 'not_found'; end if;
  if r.status = 'refunded' then return 'already'; end if;
  if r.status <> 'paid' then return 'not_paid'; end if;
  select premium_until into cur from public.profiles where id = r.user_id for update;
  if found and cur is not null then
    nv := cur - make_interval(days => r.days);
    update public.profiles set premium_until = case when nv > now() then nv else now() end where id = r.user_id;
  end if;
  update public.payments set status = 'refunded', refunded_at = now(), updated_at = now(), note = p_note where id = r.id;
  insert into public.pay_events(provider, payment_id, kind, ok, note) values (r.provider, r.id, 'refund', true, p_note);
  return 'ok';
end $$;
revoke all on function public.pay_refund(uuid, text) from public, anon, authenticated;
grant execute on function public.pay_refund(uuid, text) to service_role;

-- ===== админ аз барнома (Идоракунӣ) =====
create or replace function public.admin_pay_refund(p_id uuid, p_note text default null) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  return public.pay_refund(p_id, p_note);
end $$;
revoke all on function public.admin_pay_refund(uuid, text) from public, anon;
grant execute on function public.admin_pay_refund(uuid, text) to authenticated;

-- ёфтани «кушодан/пӯшидан»: p_kind = 'plan' | 'provider'
create or replace function public.admin_pay_toggle(p_kind text, p_code text, p_on boolean) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_kind = 'plan' then update public.pay_plans set active = p_on where code = p_code and not staff_only;
  elsif p_kind = 'provider' then update public.pay_providers set enabled = p_on where code = p_code and not staff_only;
  else raise exception 'bad_kind'; end if;
  return case when found then 'ok' else 'not_found' end;
end $$;
revoke all on function public.admin_pay_toggle(text, text, boolean) from public, anon;
grant execute on function public.admin_pay_toggle(text, text, boolean) to authenticated;

-- хулосаи пардохтҳо (барои Идоракунӣ): шумора ва маблағи ҳар ҳолат
create or replace function public.admin_pay_summary() returns table(status text, n bigint, total bigint)
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  perform public.pay_expire_old();
  return query select p.status, count(*), coalesce(sum(p.amount), 0)::bigint from public.payments p group by p.status order by p.status;
end $$;
revoke all on function public.admin_pay_summary() from public, anon;
grant execute on function public.admin_pay_summary() to authenticated;
