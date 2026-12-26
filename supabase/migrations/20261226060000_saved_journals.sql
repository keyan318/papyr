-- Everyone's own journals, saved to their account so they open on any device they sign in on. Only the account they belong to can reach them.
-- Each journal is one item, and so is everything about the library itself. Safe to run more than once.

-- How many saves an account has made. Each one takes the next number, so a device can ask for everything since the last it saw.
create table if not exists public.saved_accounts (
  owner uuid primary key references auth.users (id) on delete cascade,
  last bigint not null default 0
);

create table if not exists public.saved_items (
  owner uuid not null references auth.users (id) on delete cascade,
  id text not null check (id ~ '^[A-Za-z0-9_-]{1,64}$'),
  version bigint not null,
  -- Empty once it has been deleted, so the other devices hear of it.
  data jsonb check (data is null or jsonb_typeof(data) = 'object'),
  bytes bigint not null default 0,
  updated_at timestamptz not null default now(),
  primary key (owner, id)
);
create unique index if not exists saved_items_version on public.saved_items (owner, version);

-- The app has no direct way in. Everything goes through the functions below, which only ever look at the account asking.
alter table public.saved_accounts enable row level security;
alter table public.saved_items enable row level security;
revoke all on public.saved_accounts, public.saved_items from public, anon, authenticated;

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

-- What has been saved since a given number, in order, a few megabytes at a time.
create or replace function public.read_saved(after bigint) returns table (id text, version bigint, data jsonb)
language sql stable security definer set search_path = ''
as $$
  select i.id, i.version, i.data
  from (
    select s.id, s.version, s.data, sum(s.bytes) over (order by s.version) - s.bytes as before, row_number() over (order by s.version) as place
    from public.saved_items s where s.owner = auth.uid() and s.version > read_saved.after
  ) i
  where i.before < 4000000 and i.place <= 200
  order by i.version
$$;

-- Saves an item, if nothing has changed it since the version the device last saw. Otherwise answers with what's there, to be put together first.
create or replace function public.save_item(item text, base bigint, body jsonb) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  now_there public.saved_items;
  content jsonb := nullif(save_item.body, 'null'::jsonb);
  size bigint := coalesce(octet_length(content::text), 0);
  others bigint;
  total numeric;
  next bigint;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if size > 4000000 then raise exception 'item_too_big'; end if;
  -- One save at a time for each account, so nobody sees a later number before an earlier one.
  insert into public.saved_accounts as a (owner) values (me) on conflict (owner) do update set last = a.last;
  select * into now_there from public.saved_items s where s.owner = me and s.id = save_item.item;
  if coalesce(now_there.version, 0) <> save_item.base then
    return jsonb_build_object('conflict', true, 'version', coalesce(now_there.version, 0), 'data', now_there.data);
  end if;
  if content is not null then
    select count(*) filter (where s.data is not null), coalesce(sum(s.bytes), 0) into others, total
      from public.saved_items s where s.owner = me and s.id <> save_item.item;
    if others >= 1000 or total + size > 50000000 then raise exception 'saved_full'; end if;
  end if;
  update public.saved_accounts a set last = a.last + 1 where a.owner = me returning a.last into next;
  insert into public.saved_items (owner, id, version, data, bytes) values (me, save_item.item, next, content, size)
    on conflict (owner, id) do update set version = excluded.version, data = excluded.data, bytes = excluded.bytes, updated_at = now();
  return jsonb_build_object('version', next);
end;
$$;

revoke all on function public.read_saved(bigint), public.save_item(text, bigint, jsonb) from public, anon, authenticated;
grant execute on function public.read_saved(bigint), public.save_item(text, bigint, jsonb) to authenticated;

-- Their photos and videos, in a folder named after the account.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('saved', 'saved', false, 52428800, array['image/jpeg', 'video/mp4', 'video/webm', 'video/3gpp'])
on conflict (id) do nothing;

-- Whether the person signed in may add this file: to their own folder, under a name Papyr gives files, with at most 500 MB in an account.
create or replace function private.may_save_file(path text) returns boolean
language plpgsql volatile security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  bytes numeric;
begin
  if me is null or path !~ '^[0-9a-f-]{36}/[A-Za-z0-9_-]{1,64}\.(jpg|mp4|webm|3gp)$' or pg_catalog.split_part(path, '/', 1) <> me::text then
    return false;
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(me::text, 2));
  select coalesce(sum((o.metadata ->> 'size')::numeric), 0) into bytes
    from storage.objects o where o.bucket_id = 'saved' and pg_catalog.split_part(o.name, '/', 1) = me::text;
  return bytes < 524288000;
end;
$$;
revoke all on function private.may_save_file(text) from public, anon;
grant execute on function private.may_save_file(text) to authenticated;

drop policy if exists "People see their own saved files" on storage.objects;
create policy "People see their own saved files" on storage.objects for select to authenticated
  using (bucket_id = 'saved' and split_part(name, '/', 1) = (select auth.uid())::text);
drop policy if exists "People save their own files" on storage.objects;
create policy "People save their own files" on storage.objects for insert to authenticated
  with check (bucket_id = 'saved' and private.may_save_file(name));
drop policy if exists "People remove their own saved files" on storage.objects;
create policy "People remove their own saved files" on storage.objects for delete to authenticated
  using (bucket_id = 'saved' and split_part(name, '/', 1) = (select auth.uid())::text);
