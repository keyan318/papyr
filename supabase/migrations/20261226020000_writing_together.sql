-- Journals that several people write in at once. Only people who were invited can reach one.
-- A journal is kept as a numbered list of changes; each writer's app puts them together (see src/lib/room.ts).

create table public.journals (
  id text primary key default replace(gen_random_uuid()::text, '-', ''),
  owner uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(title) <= 500),
  -- The secret in the invitation. It isn't the journal's id, so it can be changed without moving the journal.
  invite text not null unique default replace(gen_random_uuid()::text, '-', ''),
  -- The number of the last change, and of the last one that holds everything before it.
  last bigint not null default 0,
  packed bigint not null default 0,
  bytes bigint not null default 0,
  created_at timestamptz not null default now()
);
create index journals_owner on public.journals (owner);

create table public.journal_writers (
  journal text not null references public.journals (id) on delete cascade,
  writer uuid not null references auth.users (id) on delete cascade,
  name text not null default '' check (char_length(name) <= 80),
  joined_at timestamptz not null default now(),
  primary key (journal, writer)
);
create index journal_writers_writer on public.journal_writers (writer);

create table public.journal_changes (
  journal text not null references public.journals (id) on delete cascade,
  seq bigint not null,
  data text not null,
  primary key (journal, seq)
);

-- The app has no direct way into these tables. Everything goes through the functions below, which check who is asking.
alter table public.journals enable row level security;
alter table public.journal_writers enable row level security;
alter table public.journal_changes enable row level security;
revoke all on public.journals, public.journal_writers, public.journal_changes from anon, authenticated;

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create function private.writes_in(link text) returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.journal_writers w where w.journal = link and w.writer = (select auth.uid())) $$;
revoke all on function private.writes_in(text) from public, anon;
grant execute on function private.writes_in(text) to authenticated;

-- Puts a journal online and makes the person asking its owner.
create function public.start_journal(title text, name text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  made public.journals;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(me::text, 0));
  if (select count(*) from public.journals j where j.owner = me) >= 50 then raise exception 'too_many_journals'; end if;
  insert into public.journals (owner, title) values (me, left(start_journal.title, 500)) returning * into made;
  insert into public.journal_writers (journal, writer, name) values (made.id, me, left(coalesce(start_journal.name, ''), 80));
  return jsonb_build_object('id', made.id, 'invite', made.invite);
end;
$$;

-- What an invitation says before it's accepted: the journal's title and who sent it.
create function public.read_invite(token text) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('title', j.title, 'from', w.name)
  from public.journals j join public.journal_writers w on w.journal = j.id and w.writer = j.owner
  where j.invite = token
$$;

create function public.join_journal(token text, name text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  found_one public.journals;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  -- Locked, so two people can't both take the last place.
  select * into found_one from public.journals j where j.invite = token for update;
  if not found then raise exception 'no_invite'; end if;
  if not exists (select 1 from public.journal_writers w where w.journal = found_one.id and w.writer = me) then
    if (select count(*) from public.journal_writers w where w.journal = found_one.id) >= 5 then raise exception 'journal_full'; end if;
    insert into public.journal_writers (journal, writer, name) values (found_one.id, me, left(coalesce(join_journal.name, ''), 80));
  end if;
  return jsonb_build_object('id', found_one.id, 'title', found_one.title, 'mine', found_one.owner = me);
end;
$$;

-- How a journal stands, or null once it's gone or the person asking is no longer one of its writers.
create function public.read_journal(link text) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'last', j.last, 'packed', j.packed, 'invite', j.invite,
    'writers', (select jsonb_agg(jsonb_build_object('name', w.name, 'me', w.writer = auth.uid(), 'owner', w.writer = j.owner) order by w.joined_at) from public.journal_writers w where w.journal = j.id)
  )
  from public.journals j where j.id = link and private.writes_in(link)
$$;

create function public.read_changes(link text, after bigint) returns table (seq bigint, data text)
language sql stable security definer set search_path = ''
as $$
  select c.seq, c.data from public.journal_changes c
  where c.journal = link and c.seq > after and private.writes_in(link)
  order by c.seq limit 200
$$;

-- Adds a change, and tells everyone who has the journal open. Numbers are given out one at a time under
-- the journal's lock, so nobody can see a later change before an earlier one.
create function public.write_change(link text, data text) returns bigint
language plpgsql security definer set search_path = ''
as $$
declare
  n bigint;
  size bigint;
begin
  if not private.writes_in(link) then raise exception 'not_a_writer'; end if;
  if char_length(write_change.data) not between 1 and 4000000 or write_change.data !~ '^[A-Za-z0-9+/]+={0,2}$' then raise exception 'bad_change'; end if;
  update public.journals j set last = j.last + 1, bytes = j.bytes + char_length(write_change.data) where j.id = link returning j.last, j.bytes into n, size;
  if size > 30000000 then raise exception 'journal_too_big'; end if;
  insert into public.journal_changes (journal, seq, data) values (link, n, write_change.data);
  -- A long change is only announced: messages have a size limit, and the others can fetch it.
  perform realtime.send(
    case when char_length(write_change.data) <= 100000 then jsonb_build_object('seq', n, 'data', write_change.data) else jsonb_build_object('seq', n) end,
    'change', 'journal:' || link, true);
  return n;
end;
$$;

-- Swaps every change up to a number for a single one that holds them all, so a long-kept journal still opens quickly.
create function public.pack_journal(link text, upto bigint, data text) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  j public.journals;
begin
  if not private.writes_in(link) then raise exception 'not_a_writer'; end if;
  if char_length(pack_journal.data) not between 1 and 4000000 or pack_journal.data !~ '^[A-Za-z0-9+/]+={0,2}$' then raise exception 'bad_change'; end if;
  select * into j from public.journals x where x.id = link for update;
  -- Someone else has just done it.
  if upto <= j.packed or upto > j.last then return; end if;
  delete from public.journal_changes c where c.journal = link and c.seq <= upto;
  insert into public.journal_changes (journal, seq, data) values (link, upto, pack_journal.data);
  update public.journals x set packed = upto, bytes = (select sum(char_length(c.data)) from public.journal_changes c where c.journal = link) where x.id = link;
end;
$$;

-- The owner takes the journal offline for everyone; anyone else only leaves it. Copies on people's devices stay.
create function public.leave_journal(link text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  delete from public.journals j where j.id = link and j.owner = auth.uid();
  delete from public.journal_writers w where w.journal = link and w.writer = auth.uid();
end;
$$;

revoke all on function public.start_journal(text, text), public.read_invite(text), public.join_journal(text, text), public.read_journal(text), public.read_changes(text, bigint),
  public.write_change(text, text), public.pack_journal(text, bigint, text), public.leave_journal(text) from public, anon, authenticated;
grant execute on function public.start_journal(text, text), public.read_invite(text), public.join_journal(text, text), public.read_journal(text), public.read_changes(text, bigint),
  public.write_change(text, text), public.pack_journal(text, bigint, text), public.leave_journal(text) to authenticated;
-- An invitation can be read before signing in.
grant execute on function public.read_invite(text) to anon;

-- Writers may listen for changes to their journals. Only the server sends them, so nobody can slip one in.
create policy "Writers hear their journals" on realtime.messages for select to authenticated
  using (realtime.messages.extension = 'broadcast' and (select realtime.topic()) like 'journal:%' and private.writes_in(substr((select realtime.topic()), 9)));
