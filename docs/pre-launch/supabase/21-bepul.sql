-- Ҳоло ҳамаи китобҳо ройгон (пули воқеӣ нест). Премиум дар код мемонад, фақат дар китобҳо хомӯш.
-- Supabase → SQL Editor → Run. Такроран ҳам мешавад.
update public.books set premium = false where premium;
update public.app_flags set premium_on = false where id = 1;
select count(*) as китоби_премиум_монд from public.books where premium;
