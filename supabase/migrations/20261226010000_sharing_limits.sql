-- Stops one account from filling the server. Before this, anyone who signed up could add journals and 50 MB files without end.
-- Safe to run more than once. Nothing already shared is changed.

-- Not reachable from the app: only the public schema is.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.limit_editions() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  -- One at a time for each account, so many sent at once can't all slip under the limit.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.owner::text, 0));
  if (select count(*) from public.editions e where e.owner = new.owner) >= 200 then
    raise exception 'sharing_limit';
  end if;
  return new;
end;
$$;
revoke all on function private.limit_editions() from public, anon, authenticated;

drop trigger if exists limit_editions on public.editions;
create trigger limit_editions before insert on public.editions
  for each row execute function private.limit_editions();

-- Whether the person signed in may add this file: to a journal of their own, under a name Papyr gives files,
-- with at most 1000 files in a journal and 2 GB in an account.
create or replace function private.may_add_file(path text) returns boolean
language plpgsql volatile security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  link text := pg_catalog.split_part(path, '/', 1);
  files bigint;
  bytes numeric;
begin
  if me is null or path !~ '^[0-9a-f]{32}/[A-Za-z0-9_-]{1,64}\.(jpg|video)$' then
    return false;
  end if;
  if not exists (select 1 from public.editions e where e.id = link and e.owner = me) then
    return false;
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(me::text, 0));
  select count(*) filter (where e.id = link), coalesce(sum((o.metadata ->> 'size')::numeric), 0)
    into files, bytes
    from public.editions e
    join storage.objects o on o.bucket_id = 'editions' and pg_catalog.split_part(o.name, '/', 1) = e.id
    where e.owner = me;
  return files < 1000 and bytes < 2147483648;
end;
$$;
revoke all on function private.may_add_file(text) from public, anon;
grant execute on function private.may_add_file(text) to authenticated;

drop policy if exists "Writers add their journals' files" on storage.objects;
create policy "Writers add their journals' files" on storage.objects for insert to authenticated
  with check (bucket_id = 'editions' and private.may_add_file(name));

-- A shared journal is always an object. What's inside is checked again by whoever reads it; see src/lib/clean.ts.
alter table public.editions drop constraint if exists editions_is_object;
alter table public.editions add constraint editions_is_object check (edition is null or jsonb_typeof(edition) = 'object') not valid;

-- Tables made from now on are closed to the app until a migration opens them.
alter default privileges in schema public revoke all on tables from anon, authenticated;
