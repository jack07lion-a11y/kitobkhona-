-- Меҳмон (бе ҳисоб) ҳам ҳамаи китобҳои нашршударо бинад.
-- Иҷро: Supabase → SQL Editor → ин матнро гузоред → Run. Бехатар аст, такроран ҳам мешавад.
-- Он чизе ки месозад: ба нақши «anon» (корбари бе ҳисоб) хондани китобҳои нашршударо мекушояд.
-- Китобҳои нашрнашуда (пинҳон) ба меҳмон НАМЕОЯНД: ҳамеша шарти «published».
-- Қоидаи мавҷудаи «books read»-ро тағйир намедиҳад, фақат як қоидаи иловагӣ мегузорад.

grant usage on schema public to anon;
grant select on public.books to anon, authenticated;
grant select on public.app_flags to anon, authenticated;

drop policy if exists "books read anon" on public.books;
create policy "books read anon" on public.books for select to anon using (published);

-- Файлҳои китоб (муқова, матн) барои меҳмон: агар ин функсияҳо ҳастанд, иҷозати иҷро медиҳем.
do $$ begin
  if to_regprocedure('public.can_read_book_file(text)') is not null then
    execute 'grant execute on function public.can_read_book_file(text) to anon, authenticated';
  end if;
  if to_regprocedure('public.has_perm(text)') is not null then
    execute 'grant execute on function public.has_perm(text) to anon, authenticated';
  end if;
  if to_regprocedure('public.is_premium()') is not null then
    execute 'grant execute on function public.is_premium() to anon, authenticated';
  end if;
  if to_regprocedure('public.has_access(text,text)') is not null then
    execute 'grant execute on function public.has_access(text,text) to anon, authenticated';
  end if;
end $$;

-- Санҷиш: меҳмон чанд китоб мебинад? (бояд ба шумораи китобҳои нашршуда баробар бошад)
do $$ declare n int; m int; begin
  select count(*) into m from public.books where published;
  set local role anon;
  select count(*) into n from public.books;
  reset role;
  raise notice 'Меҳмон мебинад: % аз % китоби нашршуда', n, m;
end $$;
