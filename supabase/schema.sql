-- Replace the all-zero UUID with the recipient's Supabase Auth user ID.
-- This placeholder intentionally denies access until it is replaced.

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
  using (auth.uid() = '00000000-0000-0000-0000-000000000000'::uuid);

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
    and auth.uid() = '00000000-0000-0000-0000-000000000000'::uuid
  );
