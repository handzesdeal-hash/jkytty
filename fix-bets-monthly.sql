-- =====================================================================
-- HANDZES.BET  ·  fix event betting + monthly prize (run after security-v3.sql)
--
-- The live database had an older layout for two tables, so the page's
-- queries failed quietly:
--   bets       had only (id, user_id, amount, created_at)
--   app_state  was a key/value table, the page expects id/current_month/...
-- Both were empty, so this only ADDS the missing columns. Safe to re-run.
-- =====================================================================

-- ---------- bets: the columns the page reads and writes ----------
alter table public.bets add column if not exists event_id   bigint references public.events(id) on delete cascade;
alter table public.bets add column if not exists option_id  bigint references public.event_options(id) on delete cascade;
alter table public.bets add column if not exists event_name text;
alter table public.bets add column if not exists opt_name   text;
alter table public.bets add column if not exists stake      numeric(14,2);
alter table public.bets add column if not exists coef       numeric(10,2);
alter table public.bets add column if not exists status     text default 'pending';
alter table public.bets add column if not exists payout     numeric(14,2) default 0;
create index if not exists bets_event_idx   on public.bets(event_id);
create index if not exists bets_user_idx    on public.bets(user_id);
create index if not exists bets_created_idx on public.bets(created_at);

-- players may only place a fresh, unpaid bet for themselves
drop policy if exists hz_bets_insert on public.bets;
create policy hz_bets_insert on public.bets for insert to authenticated
  with check (user_id = auth.uid() and coalesce(status,'pending') = 'pending' and coalesce(payout,0) = 0);

-- ---------- app_state: the columns the monthly prize uses ----------
alter table public.app_state add column if not exists id                 int;
alter table public.app_state add column if not exists current_month      text;
alter table public.app_state add column if not exists last_awarded_month text;
alter table public.app_state add column if not exists updated_at         timestamptz default now();
do $$ begin
  -- older layout has a required "key" column
  if exists (select 1 from information_schema.columns
              where table_schema='public' and table_name='app_state' and column_name='key') then
    execute $q$insert into public.app_state (key, id, current_month)
               select 'main', 1, to_char(now() at time zone 'Europe/Vilnius','YYYY-MM')
                where not exists (select 1 from public.app_state where id = 1)$q$;
  else
    insert into public.app_state (id, current_month)
    select 1, to_char(now() at time zone 'Europe/Vilnius','YYYY-MM')
     where not exists (select 1 from public.app_state where id = 1);
  end if;
end $$;
create unique index if not exists app_state_id_idx on public.app_state(id);

-- monthly prize, on Lithuanian time (the page counts months on the player's
-- clock, so a UTC roll-over could miss people who played after local midnight)
create or replace function public.roll_month()
returns boolean language plpgsql security definer set search_path = public as $$
declare cur text := to_char(now() at time zone 'Europe/Vilnius','YYYY-MM'); prev text; w uuid;
begin
  select current_month into prev from public.app_state where id = 1 for update;
  if not found then return false; end if;
  prev := coalesce(prev, cur);
  if prev = cur then return false; end if;
  select id into w from public.profiles where month_key = prev and coalesce(month_wager,0) > 0
   order by month_wager desc limit 1;
  if w is not null then update public.profiles set pts = pts + 3 where id = w; end if;
  update public.profiles set month_wager = 0, month_key = cur where true;
  update public.app_state set current_month = cur, last_awarded_month = prev, updated_at = now() where id = 1;
  return true;
exception when undefined_column or undefined_table then
  return false;
end $$;
revoke execute on function public.roll_month() from public, anon;
grant  execute on function public.roll_month() to authenticated;

select 'bets + monthly prize fixed' as status,
       (select current_month from public.app_state where id = 1) as current_month;
