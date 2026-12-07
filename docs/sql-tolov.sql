-- Китобхона: ТЎЛОВ — обуна, китоб, аудиокитоб ва ҳар хизмат бо ҳамён/карта (Тоҷикистон). Supabase → SQL Editor → Run. Такроран ишлатиш мумкин.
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
--
-- ЯК РОҲ БАРОИ ҲАМА (7.12.2026): ҳар чизи фурӯхтанӣ = як сатр дар pay_plans («маҳсулот»):
--  kind='sub'     обуна (Премиум): days ҳатмӣ, ба profiles.premium_until илова мешавад
--  kind='book'    матни як китоб: target = id-и китоб
--  kind='audio'   аудиои як китоб: target = id-и китоб
--  kind='service' ҳар хизмати дигар (озмун, машварат…): target = рамзи хизмат
--  Барои book/audio/service: days холӣ = абадӣ, рақам = иҷора (ҳамон қадар рӯз). Натиҷа дар ҷадвали entitlements.
--  Пардохт, бонк, ҳимоя, баргардонидан — барои ҳама ЯКХЕЛ (як функсия, як webhook).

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

-- ===== маҳсулот: навъ ва объект (такрор бехатар) =====
alter table public.pay_plans add column if not exists kind text not null default 'sub';
alter table public.pay_plans add column if not exists target text;
alter table public.pay_plans alter column days drop not null;
alter table public.pay_plans drop constraint if exists pay_plans_days_check;
alter table public.pay_plans drop constraint if exists pay_plans_kind_ck;
alter table public.pay_plans add constraint pay_plans_kind_ck check (
  kind in ('sub','book','audio','service') and (days is null or days > 0)
  and case when kind = 'sub' then days is not null and target is null
           else target is not null and length(target) between 1 and 64 end);
create index if not exists pay_plans_target_idx on public.pay_plans(kind, target);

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
alter table public.payments add column if not exists kind text not null default 'sub';   -- нусха аз pay_plans дар лаҳзаи сохтан
alter table public.payments add column if not exists target text;
alter table public.payments alter column days drop not null;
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

-- ===== чӣ харида шуд (китоб, аудио, хизмат). Обуна дар profiles.premium_until =====
create table if not exists public.entitlements (
  id bigserial primary key,
  user_id uuid not null,
  kind text not null check (kind in ('book','audio','service')),
  target text not null,
  payment_id uuid unique,                          -- як пардохт = як ҳуқуқ (хабари такрорӣ дубора намедиҳад)
  granted_at timestamptz not null default now(),
  until timestamptz,                               -- холӣ = абадӣ
  revoked_at timestamptz                           -- баргардонида шуд
);
create index if not exists entitlements_user_idx on public.entitlements(user_id, kind, target);
alter table public.entitlements enable row level security;
drop policy if exists "entitlements read own" on public.entitlements;
create policy "entitlements read own" on public.entitlements for select using (user_id = auth.uid() or public.is_admin());
revoke insert, update, delete, truncate on public.entitlements from anon, authenticated;
revoke all on public.entitlements from anon;
grant select on public.entitlements to authenticated;

-- Корбари ҳозира ба ин дастрасӣ дорад? Обуна китоб ва аудиоро мекушояд; хизмат — фақат бо харид.
create or replace function public.has_access(p_kind text, p_target text) returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (
    (p_kind in ('book','audio') and public.is_premium())
    or exists (select 1 from public.entitlements e
                where e.user_id = auth.uid() and e.kind = p_kind and e.target = p_target
                  and e.revoked_at is null and (e.until is null or e.until > now())));
$$;
revoke all on function public.has_access(text, text) from public;
grant execute on function public.has_access(text, text) to anon, authenticated;

-- Файлҳои китоб (Storage): ба шартҳои sql-himoya харид илова мешавад.
--   харидани «book» — ҳамаи файлҳои китоб; харидани «audio» — ҳама ғайр аз матн (text_path).
create or replace function public.can_read_book_file(p_name text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_perm('books') or exists (
    select 1 from public.books b
     where b.published and b.slug = split_part(p_name, '/', 1)
       and ( coalesce(b.premium, false) = false
          or p_name = b.cover_path
          or public.is_premium()
          or not coalesce((select f.premium_on from public.app_flags f where f.id = 1), false)
          or public.has_access('book', b.id::text)
          or (p_name is distinct from b.text_path and public.has_access('audio', b.id::text)) ));
$$;
revoke all on function public.can_read_book_file(text) from public;
grant execute on function public.can_read_book_file(text) to anon, authenticated;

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
  -- абадӣ харида шуда бошад — дубора пул гирифта намешавад
  if pl.kind <> 'sub' and exists (select 1 from public.entitlements e where e.user_id = p_user and e.kind = pl.kind
       and e.target = pl.target and e.revoked_at is null and e.until is null) then raise exception 'owned'; end if;
  perform public.pay_expire_old();
  select count(*) into n from public.payments
   where user_id = p_user and status in ('created','pending') and created_at > now() - interval '1 hour';
  if n >= 5 then raise exception 'too_many'; end if;
  insert into public.payments(user_id, plan_code, kind, target, days, amount, provider)
    values (p_user, pl.code, pl.kind, pl.target, pl.days, pl.price, pv.code) returning * into r;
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
declare r public.payments; cur timestamptz; res text; eu timestamptz;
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
  if r.kind = 'sub' then
    select premium_until into cur from public.profiles where id = r.user_id for update;
    update public.profiles
       set premium_until = greatest(now(), coalesce(cur, now())) + make_interval(days => r.days)
     where id = r.user_id;
  else
    -- иҷора: аз охири иҷораи ҳозира дароз мешавад; абадӣ: until холӣ
    select max(e.until) into eu from public.entitlements e where e.user_id = r.user_id and e.kind = r.kind
       and e.target = r.target and e.revoked_at is null and e.until > now();
    insert into public.entitlements(user_id, kind, target, payment_id, until)
      values (r.user_id, r.kind, r.target, r.id,
              case when r.days is null then null else greatest(now(), coalesce(eu, now())) + make_interval(days => r.days) end)
      on conflict (payment_id) do nothing;
  end if;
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
  if r.kind = 'sub' then
    select premium_until into cur from public.profiles where id = r.user_id for update;
    if found and cur is not null then
      nv := cur - make_interval(days => r.days);
      update public.profiles set premium_until = case when nv > now() then nv else now() end where id = r.user_id;
    end if;
  else
    update public.entitlements set revoked_at = now() where payment_id = r.id and revoked_at is null;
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

-- ===== Админ: маҳсулоти нав ё тағйири нарх (Идоракунӣ → Пардохтҳо) =====
-- Нархи нав ба пардохтҳои пештара таъсир намекунад (маблағ дар payments нусха шудааст).
create or replace function public.admin_product_save(p_code text, p_title text, p_kind text, p_target text,
  p_days int, p_price int, p_active boolean) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_code is null or p_code !~ '^[a-z0-9_-]{2,40}$' then return 'bad_code'; end if;
  if coalesce(length(trim(p_title)), 0) not between 1 and 120 then return 'bad_title'; end if;
  if p_kind not in ('sub','book','audio','service') then return 'bad_kind'; end if;
  if p_price is null or p_price <= 0 or p_price > 100000000 then return 'bad_price'; end if;
  if p_days is not null and (p_days <= 0 or p_days > 36500) then return 'bad_days'; end if;
  if p_kind = 'sub' and p_days is null then return 'bad_days'; end if;
  if p_kind in ('book','audio') and not exists (select 1 from public.books b where b.id::text = p_target) then return 'bad_target'; end if;
  if p_kind = 'service' and (p_target is null or p_target !~ '^[a-z0-9_-]{1,64}$') then return 'bad_target'; end if;
  if exists (select 1 from public.pay_plans where code = p_code and staff_only) then return 'forbidden'; end if;
  insert into public.pay_plans(code, title, kind, target, days, price, active, sort)
    values (p_code, trim(p_title), p_kind, case when p_kind = 'sub' then null else p_target end, p_days, p_price,
            coalesce(p_active, false), coalesce((select max(sort) + 1 from public.pay_plans), 0))
  on conflict (code) do update set title = excluded.title, kind = excluded.kind, target = excluded.target,
    days = excluded.days, price = excluded.price, active = excluded.active;
  return 'ok';
end $$;
revoke all on function public.admin_product_save(text, text, text, text, int, int, boolean) from public, anon;
grant execute on function public.admin_product_save(text, text, text, text, int, int, boolean) to authenticated;
