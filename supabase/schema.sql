-- Replace both example addresses with the approved emails in the SQL Editor.
-- Do not commit real email addresses to this public repository.

create or replace function public.is_birthday_email_allowed(candidate_email text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.lower(pg_catalog.coalesce(candidate_email, '')) in (
    'replace-with-first-recipient@example.invalid',
    'replace-with-second-recipient@example.invalid'
  );
$$;

revoke all on function public.is_birthday_email_allowed(text) from public;
grant execute on function public.is_birthday_email_allowed(text)
  to anon, authenticated;

create table if not exists public.birthday_content (
  id text primary key check (id = 'main'),
  content jsonb not null
);

alter table public.birthday_content enable row level security;
revoke all on table public.birthday_content from anon, authenticated;
grant select on table public.birthday_content to authenticated;

drop policy if exists "recipient reads birthday content"
  on public.birthday_content;
create policy "recipient reads birthday content"
  on public.birthday_content
  for select
  to authenticated
  using (public.is_birthday_email_allowed(auth.jwt() ->> 'email'));

insert into storage.buckets (id, name, public)
values ('birthday-private', 'birthday-private', false)
on conflict (id) do update set public = false;

drop policy if exists "recipient reads birthday photos"
  on storage.objects;
create policy "recipient reads birthday photos"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'birthday-private'
    and (storage.foldername(name))[1] = 'photos'
    and public.is_birthday_email_allowed(auth.jwt() ->> 'email')
  );
