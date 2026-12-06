-- ============================================================================
-- JaboTransit — Schema Laporan Kondisi Lapangan Real-Time (Supabase PostgreSQL)
-- Jalankan seluruh skrip ini satu kali di Supabase Dashboard -> SQL Editor
-- ============================================================================

create extension if not exists pgcrypto;

create table if not exists public.transit_reports (
  id uuid primary key default gen_random_uuid(),
  area text not null check (char_length(trim(area)) between 2 and 80),
  category text not null check (
    category in (
      'Kepadatan',
      'Hujan / Genangan',
      'Fasilitas',
      'Pengalihan',
      'Lancar'
    )
  ),
  message text not null check (char_length(trim(message)) between 6 and 280),
  reporter_name text not null default 'Komuter' check (char_length(trim(reporter_name)) between 1 and 40),
  confirm_count integer not null default 1 check (confirm_count >= 1),
  created_at timestamptz not null default now()
);

-- Index untuk query feed terbaru 24 jam terakhir dengan cepat
create index if not exists idx_transit_reports_created_at
  on public.transit_reports (created_at desc);

create index if not exists idx_transit_reports_category_created
  on public.transit_reports (category, created_at desc);

-- Aktifkan Row Level Security (RLS)
alter table public.transit_reports enable row level security;

-- Policy 1: Publik hanya bisa membaca laporan 24 jam terakhir
drop policy if exists "Public read recent transit reports" on public.transit_reports;
create policy "Public read recent transit reports"
  on public.transit_reports
  for select
  to anon, authenticated
  using (created_at >= now() - interval '24 hours');

-- Policy 2: Publik dapat mengirim laporan baru (dibatasi check constraint tabel)
drop policy if exists "Public insert transit reports" on public.transit_reports;
create policy "Public insert transit reports"
  on public.transit_reports
  for insert
  to anon, authenticated
  with check (
    confirm_count = 1
    and char_length(trim(area)) between 2 and 80
    and char_length(trim(message)) between 6 and 280
    and char_length(trim(reporter_name)) between 1 and 40
  );

-- Tidak ada policy UPDATE/DELETE langsung agar laporan tidak bisa diubah/dihapus sembarangan.
-- Konfirmasi ("Masih Terjadi") dilakukan secara aman melalui fungsi RPC berikut:
create or replace function public.confirm_transit_report(target_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  new_count integer;
begin
  update public.transit_reports
  set confirm_count = confirm_count + 1
  where id = target_id
    and created_at >= now() - interval '24 hours'
  returning confirm_count into new_count;

  return coalesce(new_count, 0);
end;
$$;

grant execute on function public.confirm_transit_report(uuid) to anon, authenticated;

-- Aktifkan Supabase Realtime agar update langsung muncul di semua perangkat
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'transit_reports'
  ) then
    alter publication supabase_realtime add table public.transit_reports;
  end if;
end $$;

-- ============================================================================
-- JaboTransit — Schema Papan Saran Komunitas & Form Keluhan/Lapor Data
-- ============================================================================

create table if not exists public.community_posts (
  id uuid primary key default gen_random_uuid(),
  post_type text not null check (post_type in ('saran', 'keluhan', 'data_salah', 'bug')),
  visibility text not null default 'public' check (visibility in ('public', 'private')),
  category text not null check (
    category in (
      'Fitur Baru',
      'Rute & Stasiun',
      'Tampilan / UX',
      'Data Kurang / Salah',
      'Bug / Error',
      'Lainnya'
    )
  ),
  title text not null check (char_length(trim(title)) between 4 and 100),
  body text not null check (char_length(trim(body)) between 10 and 600),
  author_name text not null default 'Komuter' check (char_length(trim(author_name)) between 1 and 40),
  status text not null default 'Ditinjau' check (status in ('Ditinjau', 'Direncanakan', 'Selesai')),
  admin_reply text,
  upvote_count integer not null default 1 check (upvote_count >= 1),
  is_hidden boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_community_posts_public_votes
  on public.community_posts (visibility, is_hidden, upvote_count desc, created_at desc);

create index if not exists idx_community_posts_created_at
  on public.community_posts (created_at desc);

alter table public.community_posts enable row level security;

-- Publik hanya bisa membaca saran publik yang tidak disembunyikan
-- Keluhan/bug/data_salah (visibility = 'private') hanya bisa dibaca admin di Supabase Dashboard
drop policy if exists "Public read public community posts" on public.community_posts;
create policy "Public read public community posts"
  on public.community_posts
  for select
  to anon, authenticated
  using (visibility = 'public' and is_hidden = false);

-- Publik dapat mengirim saran atau keluhan baru dengan nilai awal aman
drop policy if exists "Public insert community posts" on public.community_posts;
create policy "Public insert community posts"
  on public.community_posts
  for insert
  to anon, authenticated
  with check (
    status = 'Ditinjau'
    and upvote_count = 1
    and is_hidden = false
    and admin_reply is null
    and char_length(trim(title)) between 4 and 100
    and char_length(trim(body)) between 10 and 600
    and char_length(trim(author_name)) between 1 and 40
  );

-- Upvote aman melalui RPC (tanpa memberi akses UPDATE/DELETE langsung ke publik)
create or replace function public.upvote_community_post(target_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  new_count integer;
begin
  update public.community_posts
  set upvote_count = upvote_count + 1
  where id = target_id
    and visibility = 'public'
    and is_hidden = false
  returning upvote_count into new_count;

  return coalesce(new_count, 0);
end;
$$;

grant execute on function public.upvote_community_post(uuid) to anon, authenticated;
