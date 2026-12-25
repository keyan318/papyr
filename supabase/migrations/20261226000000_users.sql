-- One row for each account, to see in the dashboard how many people have signed up.
-- Supabase keeps the accounts themselves in auth.users; this table follows it.
create table if not exists public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  name text,
  signed_up_with text,
  joined_at timestamptz not null default now(),
  -- Empty until they open the link in their email.
  confirmed_at timestamptz
);

-- Only the dashboard can read it. The app has no way in, so nobody can list other people's emails.
alter table public.users enable row level security;
revoke all on public.users from anon, authenticated;

create or replace function public.keep_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.users (id, email, name, signed_up_with, joined_at, confirmed_at)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.raw_app_meta_data ->> 'provider',
    coalesce(new.created_at, now()),
    new.email_confirmed_at
  )
  on conflict (id) do update
    set email = excluded.email, name = excluded.name, signed_up_with = excluded.signed_up_with, confirmed_at = excluded.confirmed_at;
  return new;
exception when others then
  -- Counting someone must never stop them signing up.
  raise warning 'keep_user: %', sqlerrm;
  return new;
end;
$$;
revoke all on function public.keep_user() from public, anon, authenticated;

drop trigger if exists keep_user on auth.users;
create trigger keep_user
  after insert or update of email, raw_user_meta_data, raw_app_meta_data, email_confirmed_at on auth.users
  for each row execute function public.keep_user();

-- Everyone who signed up before this table existed.
insert into public.users (id, email, name, signed_up_with, joined_at, confirmed_at)
select id, email, coalesce(raw_user_meta_data ->> 'full_name', raw_user_meta_data ->> 'name'), raw_app_meta_data ->> 'provider', coalesce(created_at, now()), email_confirmed_at
from auth.users
on conflict (id) do nothing;
