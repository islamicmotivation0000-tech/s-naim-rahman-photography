-- Run this in Supabase SQL Editor. Review policies before production use.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  bio text default '',
  is_private boolean not null default false,
  created_at timestamptz default now()
);
create table if not exists public.photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  caption text default '',
  image_url text not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz default now()
);
create table if not exists public.likes (
  id uuid primary key default gen_random_uuid(),
  photo_id uuid not null references public.photos(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz default now(),
  unique(photo_id,user_id)
);
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  photo_id uuid not null references public.photos(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz default now()
);
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  photo_id uuid not null references public.photos(id) on delete cascade,
  reason text not null,
  status text not null default 'open' check (status in ('open','reviewed','actioned','dismissed')),
  created_at timestamptz default now()
);

alter table public.profiles enable row level security;
alter table public.photos enable row level security;
alter table public.likes enable row level security;
alter table public.comments enable row level security;
alter table public.reports enable row level security;

create policy "profiles are readable" on public.profiles for select using (true);
create policy "users insert own profile" on public.profiles for insert with check (auth.uid() = id);
create policy "users update own profile" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

create policy "approved photos are public; owners see own" on public.photos for select
using (status = 'approved' or auth.uid() = user_id);
create policy "signed in users submit pending photos" on public.photos for insert
with check (auth.uid() = user_id and status = 'pending');
create policy "owners can delete own photos" on public.photos for delete using (auth.uid() = user_id);

create policy "likes visible" on public.likes for select using (true);
create policy "users like as themselves" on public.likes for insert with check (auth.uid() = user_id);
create policy "users remove own likes" on public.likes for delete using (auth.uid() = user_id);

create policy "comments visible on approved photos" on public.comments for select
using (exists(select 1 from public.photos p where p.id=photo_id and p.status='approved'));
create policy "signed in users comment as themselves" on public.comments for insert
with check (auth.uid() = user_id and exists(select 1 from public.photos p where p.id=photo_id and p.status='approved'));
create policy "users delete own comments" on public.comments for delete using (auth.uid() = user_id);

create policy "users submit reports" on public.reports for insert with check (auth.uid() = reporter_id);
create policy "reporters see own reports" on public.reports for select using (auth.uid() = reporter_id);

-- Create a Storage bucket named 'photos' and set it to PUBLIC for this starter.
-- Storage policies: authenticated users may upload only to a folder named with their auth uid.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('photos','photos',true,10485760,array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy "authenticated upload own folder" on storage.objects for insert
to authenticated with check (bucket_id='photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "public read photo files" on storage.objects for select
using (bucket_id='photos');
create policy "users delete own files" on storage.objects for delete
to authenticated using (bucket_id='photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- IMPORTANT:
-- 1) The starter deliberately does NOT let ordinary users approve photos.
-- 2) Add a trusted server-side admin workflow (Edge Function/service role) to review reports
--    and change photos.status. Never put the service_role key in the browser.
-- 3) Add follower approval/RLS before claiming private profiles are fully private.
-- 4) Configure rate limits, image scanning, abuse reporting and retention before public launch.
