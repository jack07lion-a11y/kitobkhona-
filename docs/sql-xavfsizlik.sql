-- Китобхона: тақвияти бехатарӣ (аудити 02.12.2026). Дар Supabase → SQL Editor нусха кунед ва Run кунед. Такрор бехатар аст.

-- 1) Advisor: функсия бе search_path-и собит
do $$ begin
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='profiles_staff_since') then
    execute (select 'alter function public.'||p.proname||'('||pg_get_function_identity_arguments(p.oid)||') set search_path = public'
             from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='profiles_staff_since' limit 1);
  end if;
end $$;

-- 2) Ҷадвалҳои дохилӣ: аз anon/authenticated ҳама ҳуқуқи мустақим гирифта мешавад (танҳо RPC-и SECURITY DEFINER)
do $$ declare t text; begin
  foreach t in array array['active_days','app_installs','error_log','read_budget','read_stats','read_strikes','reports','staff_removal_requests'] loop
    if to_regclass('public.'||t) is not null then
      execute format('revoke all on public.%I from anon, authenticated', t);
    end if;
  end loop;
end $$;

-- 3) Анти-спам: log_errors барои меҳмон — на бештар аз 20 сатр дар як даъват (аллакай), ҷадвал то 50 000 сатр
create or replace function public.log_errors(p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare e jsonb;
begin
  if p is null or jsonb_typeof(p) <> 'array' or jsonb_array_length(p) > 20 then return; end if;
  if (select count(*) from public.error_log where created_at > now() - interval '1 hour') > 2000 then return; end if;
  for e in select * from jsonb_array_elements(p) loop
    insert into public.error_log (user_id, kind, msg, stack, view, info)
    values (auth.uid(), left(coalesce(e->>'k', ''), 12), left(coalesce(e->>'m', ''), 300), left(coalesce(e->>'s', ''), 2500),
            left(coalesce(e->>'v', ''), 20), case when length(coalesce(e->'d','{}'::jsonb)::text) > 2000 then '{}'::jsonb else coalesce(e->'d','{}'::jsonb) end);
  end loop;
end $$;
revoke all on function public.log_errors(jsonb) from public;
grant execute on function public.log_errors(jsonb) to anon, authenticated;

-- 4) Дастурамал (дар Dashboard, на бо SQL): Authentication → Providers → Email → «Leaked password protection» ва «Minimum password length»;
--    Authentication → Rate Limits; Settings → API → «Enable Data API» танҳо схемаи public.
