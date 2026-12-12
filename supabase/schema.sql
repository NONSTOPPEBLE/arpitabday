-- Replace the placeholder with the recipient's verified email in the SQL
-- Editor. Do not commit a real email address to this public repository.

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
  using (
    lower(coalesce(auth.jwt() ->> 'email', '')) =
      'replace-with-recipient@example.invalid'
  );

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
    and lower(coalesce(auth.jwt() ->> 'email', '')) =
      'replace-with-recipient@example.invalid'
  );
