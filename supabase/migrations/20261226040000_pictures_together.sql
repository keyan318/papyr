-- Photos and videos in journals written with others. Unlike shared copies, only the journal's writers can open them.
-- Safe to run more than once.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('together', 'together', false, 52428800, array['image/jpeg', 'video/mp4', 'video/webm', 'video/3gpp'])
on conflict (id) do nothing;

create or replace function private.owns_journal(link text) returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.journals j where j.id = link and j.owner = auth.uid()) $$;

-- Whether the person signed in may add this file: to a journal they write in, under a name Papyr gives files,
-- with at most 1000 files in a journal, and 1 GB in all the journals its owner started.
create or replace function private.may_add_picture(path text) returns boolean
language plpgsql volatile security definer set search_path = ''
as $$
declare
  link text := pg_catalog.split_part(path, '/', 1);
  host uuid;
  files bigint;
  bytes numeric;
begin
  if path !~ '^[0-9a-f]{32}/[A-Za-z0-9_-]{1,64}\.(jpg|video)$' or not private.writes_in(link) then
    return false;
  end if;
  select j.owner into host from public.journals j where j.id = link;
  -- One at a time for each owner, so many sent at once can't all slip under the limit.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(host::text, 1));
  select count(*) filter (where j.id = link), coalesce(sum((o.metadata ->> 'size')::numeric), 0)
    into files, bytes
    from public.journals j
    join storage.objects o on o.bucket_id = 'together' and pg_catalog.split_part(o.name, '/', 1) = j.id
    where j.owner = host;
  return files < 1000 and bytes < 1073741824;
end;
$$;
revoke all on function private.owns_journal(text), private.may_add_picture(text) from public, anon;
grant execute on function private.owns_journal(text), private.may_add_picture(text) to authenticated;

drop policy if exists "Writers see their journals' pictures" on storage.objects;
create policy "Writers see their journals' pictures" on storage.objects for select to authenticated
  using (bucket_id = 'together' and private.writes_in(split_part(name, '/', 1)));
drop policy if exists "Writers add their journals' pictures" on storage.objects;
create policy "Writers add their journals' pictures" on storage.objects for insert to authenticated
  with check (bucket_id = 'together' and private.may_add_picture(name));
-- Nobody can replace a file. Only whoever started the journal can remove them, when it's taken offline.
drop policy if exists "Owners remove their journals' pictures" on storage.objects;
create policy "Owners remove their journals' pictures" on storage.objects for delete to authenticated
  using (bucket_id = 'together' and private.owns_journal(split_part(name, '/', 1)));

-- The journals someone started, so their files can be removed before the account is deleted.
create or replace function public.my_journals() returns setof text
language sql stable security definer set search_path = ''
as $$ select j.id from public.journals j where j.owner = auth.uid() $$;

-- What the invitation calls the journal, when it's given another title.
create or replace function public.rename_journal(link text, title text) returns void
language sql security definer set search_path = ''
as $$ update public.journals j set title = left(rename_journal.title, 500) where j.id = link and private.writes_in(link) $$;
revoke all on function public.my_journals(), public.rename_journal(text, text) from public, anon, authenticated;
grant execute on function public.my_journals(), public.rename_journal(text, text) to authenticated;

-- An account can't be deleted while it owns files. The ones it added to other people's journals stay there, as nobody's.
create or replace function public.delete_account() returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then return; end if;
  begin
    update storage.objects set owner = null, owner_id = null where bucket_id = 'together' and owner_id = auth.uid()::text;
  exception when others then
    raise warning 'delete_account: %', sqlerrm;
  end;
  delete from auth.users where id = auth.uid();
end;
$$;
revoke all on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;
