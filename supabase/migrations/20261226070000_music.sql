-- Lets a shared journal carry a song, which plays while it's read. Safe to run more than once. Nothing already shared is changed.

update storage.buckets
set allowed_mime_types = array['image/jpeg', 'video/mp4', 'video/webm', 'video/3gpp', 'audio/mpeg', 'audio/mp4', 'audio/aac', 'audio/wav']
where id = 'editions';

-- The same as in 20261226010000_sharing_limits.sql, with songs among the names Papyr gives files.
create or replace function private.may_add_file(path text) returns boolean
language plpgsql volatile security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  link text := pg_catalog.split_part(path, '/', 1);
  files bigint;
  bytes numeric;
begin
  if me is null or path !~ '^[0-9a-f]{32}/[A-Za-z0-9_-]{1,64}\.(jpg|video|song)$' then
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
