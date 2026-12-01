-- =====================================================================
-- HANDZES.BET  ·  v3 security  (run once in Supabase → SQL Editor)
--
-- Before this, every table had row level security OFF, so any logged-in
-- player could change anyone's coins, approve their own deposit, delete
-- events, etc. straight from the browser console.
--
-- After this:
--   * Only STAFF (admins + moderators in public.staff) can change other
--     players' coins, run events, settle bets, approve deposits.
--   * Tips, rain and the monthly prize run on the server (functions below),
--     so players never write to someone else's row.
--   * Players can still only edit their own profile row.
--
-- Run it, then publish the new index.html right away (the new page calls
-- the functions below; the old page's tip/rain buttons stop working).
-- Safe to run more than once.
-- =====================================================================

-- ---------- 1. staff list (admins + moderators) ----------------------
create table if not exists public.staff (
  user_id  uuid primary key references auth.users(id) on delete cascade,
  role     text not null default 'moderator' check (role in ('admin','moderator')),
  added_at timestamptz default now()
);

create or replace function public.my_staff_role()
returns text language sql stable security definer set search_path = public as $$
  select role from public.staff where user_id = auth.uid();
$$;

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.staff where user_id = auth.uid());
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.staff where user_id = auth.uid() and role = 'admin');
$$;

-- add / remove staff by email.  From the SQL Editor:
--   select public.add_staff('someone@gmail.com', 'moderator');
--   select public.remove_staff('someone@gmail.com');
-- (the person must have signed up first)
create or replace function public.add_staff(p_email text, p_role text default 'moderator')
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  -- SQL Editor has no logged-in user (auth.uid() is null); from the site only admins may do this
  if auth.uid() is not null and not public.is_admin() then
    raise exception 'admins only';
  end if;
  select id into uid from auth.users where lower(email) = lower(trim(p_email));
  if uid is null then return 'no account with that email yet'; end if;
  insert into public.staff (user_id, role) values (uid, p_role)
  on conflict (user_id) do update set role = excluded.role;
  return 'ok: ' || p_email || ' is now ' || p_role;
end $$;

create or replace function public.remove_staff(p_email text)
returns text language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    raise exception 'admins only';
  end if;
  delete from public.staff
   where user_id in (select id from auth.users where lower(email) = lower(trim(p_email)));
  return 'ok';
end $$;

-- seed the staff that were hard-coded in the page
-- >>> add your moderators' emails here (as 'moderator') before running <<<
insert into public.staff (user_id, role)
select u.id, s.role
  from auth.users u
  join (values
    ('handzes.deal@gmail.com', 'admin'),
    ('matas1649@gmail.com',    'admin')
  ) as s(email, role) on lower(u.email) = s.email
on conflict (user_id) do nothing;

-- ---------- 2. profiles: protect fields players must not set ---------
create or replace function public.hz_profiles_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- SQL Editor / server functions running without a player: no limits
  if auth.uid() is null or public.is_staff() then return new; end if;

  if tg_op = 'INSERT' then
    -- a new player always starts with the default balance
    new.pts := 10.00; new.lifetime_wager := 0; new.month_wager := 0; new.level := 1;
    new.email := (select email from auth.users where id = auth.uid());
  else
    new.id := old.id; new.email := old.email; new.created_at := old.created_at;
  end if;
  return new;
end $$;

drop trigger if exists hz_profiles_guard on public.profiles;
create trigger hz_profiles_guard before insert or update on public.profiles
  for each row execute function public.hz_profiles_guard();

-- ---------- 3. turn row level security on ---------------------------
-- remove older rules from earlier experiments first: they were switched off
-- along with RLS, and would otherwise switch back on and open gaps
do $$
declare r record;
begin
  for r in select schemaname, tablename, policyname from pg_policies
            where schemaname = 'public'
              and tablename in ('profiles','events','event_options','bets','app_state','chat_messages',
                                'tips','rain_pool','deposits','user_stats','staff')
              and policyname not like 'hz\_%'
  loop
    execute format('drop policy %I on %I.%I', r.policyname, r.schemaname, r.tablename);
  end loop;
end $$;

alter table public.profiles      enable row level security;
alter table public.events        enable row level security;
alter table public.event_options enable row level security;
alter table public.bets          enable row level security;
alter table public.app_state     enable row level security;
alter table public.chat_messages enable row level security;
alter table public.tips          enable row level security;
alter table public.rain_pool     enable row level security;
alter table public.deposits      enable row level security;
alter table public.user_stats    enable row level security;
alter table public.staff         enable row level security;
-- old unused table from an earlier version: lock it (no rules = nobody from the site)
do $$ begin
  if to_regclass('public.event_bets') is not null then
    execute 'alter table public.event_bets enable row level security';
  end if;
end $$;

-- profiles: everyone logged in can see players (chat, leaderboard);
-- you edit only yourself; staff edit anyone
drop policy if exists hz_profiles_read   on public.profiles;
drop policy if exists hz_profiles_insert on public.profiles;
drop policy if exists hz_profiles_update on public.profiles;
drop policy if exists hz_profiles_delete on public.profiles;
create policy hz_profiles_read   on public.profiles for select to authenticated using (true);
create policy hz_profiles_insert on public.profiles for insert to authenticated with check (id = auth.uid());
create policy hz_profiles_update on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_staff()) with check (id = auth.uid() or public.is_staff());
create policy hz_profiles_delete on public.profiles for delete to authenticated using (public.is_staff());

-- events + options: read for all, write for staff
drop policy if exists hz_events_read  on public.events;
drop policy if exists hz_events_write on public.events;
create policy hz_events_read  on public.events for select to authenticated using (true);
create policy hz_events_write on public.events for all    to authenticated using (public.is_staff()) with check (public.is_staff());

drop policy if exists hz_options_read  on public.event_options;
drop policy if exists hz_options_write on public.event_options;
create policy hz_options_read  on public.event_options for select to authenticated using (true);
create policy hz_options_write on public.event_options for all    to authenticated using (public.is_staff()) with check (public.is_staff());

-- bets: everyone can read (leaderboard / stats); you place your own pending bet;
-- only staff settle or delete
drop policy if exists hz_bets_read   on public.bets;
drop policy if exists hz_bets_insert on public.bets;
drop policy if exists hz_bets_staff  on public.bets;
drop policy if exists hz_bets_delete on public.bets;
create policy hz_bets_read   on public.bets for select to authenticated using (true);
-- (the live bets table has no status/payout columns, so only the owner is checked)
create policy hz_bets_insert on public.bets for insert to authenticated
  with check (user_id = auth.uid());
create policy hz_bets_staff  on public.bets for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy hz_bets_delete on public.bets for delete to authenticated using (public.is_staff());

-- app_state: read only (the month roll-over runs in roll_month())
drop policy if exists hz_app_state_read  on public.app_state;
drop policy if exists hz_app_state_staff on public.app_state;
create policy hz_app_state_read  on public.app_state for select to authenticated using (true);
create policy hz_app_state_staff on public.app_state for update to authenticated using (public.is_staff()) with check (public.is_staff());

-- chat: read all, post as yourself, staff can delete
drop policy if exists hz_chat_read   on public.chat_messages;
drop policy if exists hz_chat_insert on public.chat_messages;
drop policy if exists hz_chat_delete on public.chat_messages;
create policy hz_chat_read   on public.chat_messages for select to authenticated using (true);
create policy hz_chat_insert on public.chat_messages for insert to authenticated with check (user_id = auth.uid());
create policy hz_chat_delete on public.chat_messages for delete to authenticated using (user_id = auth.uid() or public.is_staff());

-- tips: see your own; new tips only through send_tip()
drop policy if exists hz_tips_read on public.tips;
create policy hz_tips_read on public.tips for select to authenticated
  using (from_id = auth.uid() or to_id = auth.uid() or public.is_staff());

-- rain pool: read only (changes go through the rain functions)
drop policy if exists hz_rain_read on public.rain_pool;
create policy hz_rain_read on public.rain_pool for select to authenticated using (true);

-- deposits: you see + request your own; staff see and approve all
drop policy if exists hz_dep_read   on public.deposits;
drop policy if exists hz_dep_insert on public.deposits;
drop policy if exists hz_dep_staff  on public.deposits;
drop policy if exists hz_dep_delete on public.deposits;
create policy hz_dep_read   on public.deposits for select to authenticated using (user_id = auth.uid() or public.is_staff());
create policy hz_dep_insert on public.deposits for insert to authenticated with check (user_id = auth.uid() and status = 'pending');
create policy hz_dep_staff  on public.deposits for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy hz_dep_delete on public.deposits for delete to authenticated using (public.is_staff());

-- lifetime stats: your own row
drop policy if exists hz_stats_read  on public.user_stats;
drop policy if exists hz_stats_write on public.user_stats;
create policy hz_stats_read  on public.user_stats for select to authenticated using (user_id = auth.uid() or public.is_staff());
create policy hz_stats_write on public.user_stats for all    to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- staff list: readable (so the page can show badges), editable by admins
drop policy if exists hz_staff_read  on public.staff;
drop policy if exists hz_staff_admin on public.staff;
create policy hz_staff_read  on public.staff for select to authenticated using (true);
create policy hz_staff_admin on public.staff for all    to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- 4. server-side money moves -------------------------------

-- tip another player. Returns your new balance.
create or replace function public.send_tip(p_to uuid, p_amount numeric)
returns numeric language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); amt numeric := round(p_amount, 2); bal numeric;
begin
  if me is null then raise exception 'not signed in'; end if;
  if p_to is null or p_to = me then raise exception 'pick another player'; end if;
  if amt is null or amt < 0.01 then raise exception 'min tip 0.01'; end if;
  select pts into bal from public.profiles where id = me for update;
  if bal is null or bal < amt then raise exception 'not enough balance'; end if;
  if not exists (select 1 from public.profiles where id = p_to) then raise exception 'player not found'; end if;
  update public.profiles set pts = pts - amt where id = me returning pts into bal;
  update public.profiles set pts = pts + amt where id = p_to;
  insert into public.tips (from_id, to_id, amount) values (me, p_to, amt);
  return bal;
end $$;

-- who chatted in the last 15 minutes (rain goes to them)
create or replace function public.hz_active_chatters(p_exclude uuid default null)
returns setof uuid language sql stable security definer set search_path = public as $$
  select distinct c.user_id
    from public.chat_messages c
    join public.profiles p on p.id = c.user_id
   where c.kind = 'msg' and c.created_at >= now() - interval '15 minutes'
     and c.user_id is not null and c.user_id is distinct from p_exclude
   limit 300;
$$;

-- a player makes it rain from their own balance
-- returns {"ok":true,"share":..,"count":..,"balance":..} or {"ok":false,"reason":..}
create or replace function public.make_rain(p_amount numeric)
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); amt numeric := round(p_amount, 2);
        ids uuid[]; n int; share numeric; bal numeric;
begin
  if me is null then return jsonb_build_object('ok',false,'reason','not signed in'); end if;
  if amt is null or amt < 1 then return jsonb_build_object('ok',false,'reason','Min rain 1.00'); end if;
  select array_agg(x) into ids from public.hz_active_chatters(me) as x;
  n := coalesce(array_length(ids,1), 0);
  if n = 0 then return jsonb_build_object('ok',false,'reason','No active chatters in the last 15 min'); end if;
  share := floor(amt / n * 100) / 100;
  if share < 0.01 then return jsonb_build_object('ok',false,'reason','Amount too small for ' || n || ' players'); end if;
  select pts into bal from public.profiles where id = me for update;
  if bal is null or bal < amt then return jsonb_build_object('ok',false,'reason','Not enough balance'); end if;
  update public.profiles set pts = pts - amt where id = me returning pts into bal;
  update public.profiles set pts = pts + share where id = any(ids);
  return jsonb_build_object('ok',true,'share',share,'count',n,'balance',bal);
end $$;

-- the shared rain pot: whoever's timer fires first claims it, the server
-- splits it between active chatters. Returns null if someone else got it.
create or replace function public.rain_claim_split(mins int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare pot numeric; ids uuid[]; n int; share numeric; names text;
begin
  if auth.uid() is null then return null; end if;
  select amount into pot from public.rain_pool where id = 1 and next_at <= now() for update;
  if pot is null then return null; end if;
  update public.rain_pool
     set amount = 0, next_at = now() + make_interval(mins => greatest(least(mins, 240), 1)), updated_at = now()
   where id = 1;
  if pot <= 0 then return jsonb_build_object('pot',0,'count',0); end if;

  select array_agg(x) into ids from public.hz_active_chatters(null) as x;
  n := coalesce(array_length(ids,1), 0);
  share := case when n > 0 then floor(pot / n * 100) / 100 else 0 end;
  if n = 0 or share < 0.01 then
    update public.rain_pool set amount = amount + pot where id = 1;   -- roll over
    return jsonb_build_object('pot',pot,'count',0,'rolled',true);
  end if;
  update public.profiles set pts = pts + share where id = any(ids);
  select string_agg(coalesce(display_name,'Player'), ', ') into names
    from (select display_name from public.profiles where id = any(ids) limit 6) t;
  return jsonb_build_object('pot',pot,'share',share,'count',n,'names',names,
                            'me', auth.uid() = any(ids));
end $$;

-- only logged-in players may feed the pot (was open to anyone)
revoke execute on function public.rain_add(numeric) from anon;
revoke execute on function public.rain_claim(int)   from anon, authenticated;

-- monthly prize: +3 to last month's top wagerer, then reset month wager.
-- Safe for every client to call; only the first call each month does anything.
create or replace function public.roll_month()
returns boolean language plpgsql security definer set search_path = public as $$
declare st public.app_state; cur text := to_char(now(),'YYYY-MM'); prev text; w uuid;
begin
  select * into st from public.app_state where id = 1 for update;
  if st is null then return false; end if;
  prev := coalesce(st.current_month, cur);
  if prev = cur then return false; end if;
  select id into w from public.profiles where month_key = prev
   order by month_wager desc nulls last limit 1;
  if w is not null then update public.profiles set pts = pts + 3 where id = w; end if;
  update public.profiles set month_wager = 0, month_key = cur where true;
  update public.app_state set current_month = cur, last_awarded_month = prev, updated_at = now() where id = 1;
  return true;
exception when undefined_column or undefined_table then
  return false;   -- app_state has a different layout on this database: skip quietly
end $$;

revoke execute on function public.my_staff_role(), public.is_staff(), public.is_admin(),
  public.send_tip(uuid, numeric), public.make_rain(numeric), public.rain_claim_split(int),
  public.roll_month(), public.add_staff(text, text), public.remove_staff(text),
  public.hz_active_chatters(uuid) from public, anon;
grant execute on function public.my_staff_role()          to authenticated;
grant execute on function public.is_staff()               to authenticated;
grant execute on function public.is_admin()               to authenticated;
grant execute on function public.send_tip(uuid, numeric)  to authenticated;
grant execute on function public.make_rain(numeric)       to authenticated;
grant execute on function public.rain_claim_split(int)    to authenticated;
grant execute on function public.roll_month()             to authenticated;
grant execute on function public.add_staff(text, text)    to authenticated;
grant execute on function public.remove_staff(text)       to authenticated;
revoke execute on function public.hz_active_chatters(uuid) from authenticated;
