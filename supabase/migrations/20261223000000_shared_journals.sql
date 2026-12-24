-- Copies of journals that their writers have chosen to share by link.
create table public.editions (
  -- 122 random bits: the link itself is the only key a reader needs.
  id text primary key default replace(gen_random_uuid()::text, '-', ''),
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Empty until every picture is in place, and again once the link is taken down.
  edition jsonb check (octet_length(edition::text) < 4000000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index editions_owner on public.editions (owner);

alter table public.editions enable row level security;
revoke all on public.editions from anon, authenticated;
grant select, delete on public.editions to authenticated;
grant insert (edition), update (edition, updated_at) on public.editions to authenticated;

create policy "Writers see their own" on public.editions for select to authenticated using (owner = (select auth.uid()));
create policy "Writers add their own" on public.editions for insert to authenticated with check (owner = (select auth.uid()));
create policy "Writers change their own" on public.editions for update to authenticated using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
create policy "Writers remove their own" on public.editions for delete to authenticated using (owner = (select auth.uid()));

-- Readers can fetch one journal by its link. They can't list them, or learn whose account it is.
create function public.read_edition(link text) returns jsonb
language sql stable security definer set search_path = ''
as $$ select e.edition from public.editions e where e.id = link $$;
revoke all on function public.read_edition(text) from public;
grant execute on function public.read_edition(text) to anon, authenticated;

-- Pictures and videos, in a folder named after the link. Anyone with a file's address can open it; nobody can list others' files.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('editions', 'editions', true, 52428800, array['image/jpeg', 'video/mp4', 'video/webm', 'video/3gpp']);

create policy "Writers see their journals' files" on storage.objects for select to authenticated
  using (bucket_id = 'editions' and exists (select 1 from public.editions e where e.id = (storage.foldername(objects.name))[1] and e.owner = (select auth.uid())));
create policy "Writers add their journals' files" on storage.objects for insert to authenticated
  with check (bucket_id = 'editions' and exists (select 1 from public.editions e where e.id = (storage.foldername(objects.name))[1] and e.owner = (select auth.uid())));
create policy "Writers remove their journals' files" on storage.objects for delete to authenticated
  using (bucket_id = 'editions' and exists (select 1 from public.editions e where e.id = (storage.foldername(objects.name))[1] and e.owner = (select auth.uid())));
