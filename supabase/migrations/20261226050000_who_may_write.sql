-- Lets the owner of a journal written with others remove someone, and lets a journal go on when its owner deletes theirs.
-- Safe to run more than once. Nothing already written is changed.

-- What one writer is known by to the others, instead of their account.
alter table public.journal_writers add column if not exists seat text not null default replace(gen_random_uuid()::text, '-', '');
-- The end of the journal's private topics. Whoever is listening is only checked when they start, so when someone is
-- removed the journal moves to new topics that they can't join. Empty until then.
alter table public.journals add column if not exists line text not null default '';

create or replace function private.topic_of(kind text, link text, line text) returns text
language sql immutable set search_path = ''
as $$ select kind || ':' || link || case when line = '' then '' else ':' || line end $$;

-- Whether the person signed in may be on this topic: they write in the journal, and it hasn't moved on.
create or replace function private.may_tune(kind text, topic text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.journals j join public.journal_writers w on w.journal = j.id and w.writer = auth.uid()
    where j.id = split_part(may_tune.topic, ':', 2) and may_tune.topic = private.topic_of(may_tune.kind, j.id, j.line)
  )
$$;

-- Asks everyone who has the journal open to see how it stands. It looks like a change that's yet to be fetched.
create or replace function private.nudge(j public.journals) returns void
language sql security definer set search_path = ''
as $$ select realtime.send(jsonb_build_object('seq', j.last + 1), 'change', private.topic_of('journal', j.id, j.line), true) $$;

revoke all on function private.topic_of(text, text, text), private.may_tune(text, text), private.nudge(public.journals) from public, anon, authenticated;
grant execute on function private.may_tune(text, text) to authenticated;

drop policy if exists "Writers hear their journals" on realtime.messages;
create policy "Writers hear their journals" on realtime.messages for select to authenticated
  using (realtime.messages.extension = 'broadcast' and private.may_tune('journal', (select realtime.topic())));
drop policy if exists "Writers see where the others are" on realtime.messages;
create policy "Writers see where the others are" on realtime.messages for select to authenticated
  using (realtime.messages.extension = 'broadcast' and private.may_tune('places', (select realtime.topic())));
drop policy if exists "Writers say where they are" on realtime.messages;
create policy "Writers say where they are" on realtime.messages for insert to authenticated
  with check (realtime.messages.extension = 'broadcast' and private.may_tune('places', (select realtime.topic())));

-- As before, with what each writer is known by, and where to listen.
create or replace function public.read_journal(link text) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'last', j.last, 'packed', j.packed, 'invite', j.invite, 'line', j.line,
    'writers', (select jsonb_agg(jsonb_build_object('seat', w.seat, 'name', w.name, 'me', w.writer = auth.uid(), 'owner', w.writer = j.owner) order by w.joined_at, w.seat) from public.journal_writers w where w.journal = j.id)
  )
  from public.journals j where j.id = link and private.writes_in(link)
$$;

-- As before, but told on the journal's present topic, and checked again once it's this change's turn.
create or replace function public.write_change(link text, data text) returns bigint
language plpgsql security definer set search_path = ''
as $$
declare
  j public.journals;
begin
  if not private.writes_in(link) then raise exception 'not_a_writer'; end if;
  if char_length(write_change.data) not between 1 and 4000000 or write_change.data !~ '^[A-Za-z0-9+/]+={0,2}$' then raise exception 'bad_change'; end if;
  update public.journals x set last = x.last + 1, bytes = x.bytes + char_length(write_change.data) where x.id = link returning * into j;
  -- They were removed, or the journal ended, while this waited.
  if not found or not exists (select 1 from public.journal_writers w where w.journal = link and w.writer = auth.uid()) then raise exception 'not_a_writer'; end if;
  if j.bytes > 30000000 then raise exception 'journal_too_big'; end if;
  insert into public.journal_changes (journal, seq, data) values (link, j.last, write_change.data);
  -- A long change is only announced: messages have a size limit, and the others can fetch it.
  perform realtime.send(
    case when char_length(write_change.data) <= 100000 then jsonb_build_object('seq', j.last, 'data', write_change.data) else jsonb_build_object('seq', j.last) end,
    'change', private.topic_of('journal', link, j.line), true);
  return j.last;
end;
$$;

-- The owner removes someone. The invitation they came by stops working, and so does the line they may be listening on.
create or replace function public.remove_writer(link text, seat text) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  j public.journals;
begin
  select * into j from public.journals x where x.id = link and x.owner = auth.uid() for update;
  if not found then raise exception 'not_the_owner'; end if;
  delete from public.journal_writers w where w.journal = link and w.seat = remove_writer.seat and w.writer <> j.owner;
  -- They had left already.
  if not found then return; end if;
  perform private.nudge(j);
  update public.journals x set invite = replace(gen_random_uuid()::text, '-', ''), line = replace(gen_random_uuid()::text, '-', '') where x.id = link;
end;
$$;

-- Leaves a journal to the others. If its owner goes, whoever has written in it longest becomes the owner, starting with those
-- who have room for another. Answers false, and does nothing, if there's nobody to leave it to.
create or replace function public.pass_on_journal(link text) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  j public.journals;
  heir uuid;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  select * into j from public.journals x where x.id = link for update;
  if not found then return true; end if;
  if j.owner = me then
    select w.writer into heir from public.journal_writers w where w.journal = link and w.writer <> me
      order by (select count(*) from public.journals o where o.owner = w.writer) >= 50, w.joined_at, w.seat limit 1;
    if heir is null then return false; end if;
    update public.journals x set owner = heir where x.id = link;
  end if;
  delete from public.journal_writers w where w.journal = link and w.writer = me;
  if found then perform private.nudge(j); end if;
  return true;
end;
$$;
revoke all on function public.remove_writer(text, text), public.pass_on_journal(text) from public, anon, authenticated;
grant execute on function public.remove_writer(text, text), public.pass_on_journal(text) to authenticated;

-- However a journal ends, those who have it open hear of it at once.
create or replace function private.say_ended() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.nudge(old);
  return null;
end;
$$;
revoke all on function private.say_ended() from public, anon, authenticated;
drop trigger if exists say_ended on public.journals;
create trigger say_ended after delete on public.journals for each row execute function private.say_ended();
