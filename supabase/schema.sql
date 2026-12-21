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

-- Tidak ada policy INSERT/UPDATE/DELETE untuk anon/authenticated!
-- Semua penulisan WAJIB melalui Next.js API Route (service_role) yang dilengkapi
-- rate-limit per-IP, honeypot anti-bot, dan deteksi kata kasar/tautan.
drop policy if exists "Public insert transit reports" on public.transit_reports;

-- Konfirmasi ("Masih Terjadi") hanya dapat dieksekusi oleh service_role (API server):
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

revoke all on function public.confirm_transit_report(uuid) from public, anon, authenticated;
grant execute on function public.confirm_transit_report(uuid) to service_role;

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

-- Tidak ada policy INSERT/UPDATE/DELETE langsung untuk anon/authenticated!
-- Semua kiriman saran/keluhan & upvote WAJIB melalui Next.js API Route (service_role).
drop policy if exists "Public insert community posts" on public.community_posts;

-- Upvote aman melalui RPC (hanya boleh dipanggil service_role dari API server)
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

revoke all on function public.upvote_community_post(uuid) from public, anon, authenticated;
grant execute on function public.upvote_community_post(uuid) to service_role;

-- ============================================================================
-- JaboTransit — Schema Live Online & Total Pengunjung (Ringan, O(1), Tanpa WebSocket)
-- ============================================================================

create table if not exists public.site_metrics (
  id text primary key,
  total_visits bigint not null default 0 check (total_visits >= 0),
  unique_visitors bigint not null default 0 check (unique_visitors >= 0),
  started_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.site_metrics (id, total_visits, unique_visitors)
values ('global', 0, 0)
on conflict (id) do nothing;

create table if not exists public.active_visitors (
  visitor_id text primary key check (char_length(visitor_id) between 8 and 64),
  last_seen timestamptz not null default now()
);

create index if not exists idx_active_visitors_last_seen
  on public.active_visitors (last_seen desc);

alter table public.site_metrics enable row level security;
alter table public.active_visitors enable row level security;

-- Publik hanya boleh membaca agregat angka total, tidak boleh menulis atau melihat daftar visitor_id
drop policy if exists "Public read site metrics" on public.site_metrics;
create policy "Public read site metrics"
  on public.site_metrics
  for select
  to anon, authenticated
  using (id = 'global');

-- Atomic heartbeat + prune + counter increment (khusus dipanggil server via service_role)
create or replace function public.ping_visitor(
  p_visitor_id text,
  p_is_new_visit boolean default false,
  p_is_unique boolean default false
)
returns table (
  online_now integer,
  total_visits bigint,
  unique_visitors bigint
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_already_active boolean;
begin
  select exists(
    select 1
    from public.active_visitors
    where visitor_id = p_visitor_id
      and last_seen >= now() - interval '3 minutes 30 seconds'
  ) into v_already_active;

  insert into public.active_visitors (visitor_id, last_seen)
  values (p_visitor_id, now())
  on conflict (visitor_id)
  do update set last_seen = now();

  delete from public.active_visitors
  where last_seen < now() - interval '5 minutes';

  if (p_is_new_visit and not v_already_active) or p_is_unique then
    update public.site_metrics
    set
      total_visits = site_metrics.total_visits + case when (p_is_new_visit and not v_already_active) then 1 else 0 end,
      unique_visitors = site_metrics.unique_visitors + case when p_is_unique then 1 else 0 end,
      updated_at = now()
    where id = 'global';
  end if;

  return query
  select
    greatest(1, (
      select count(*)::integer
      from public.active_visitors
      where last_seen >= now() - interval '3 minutes 30 seconds'
    )) as online_now,
    m.total_visits,
    m.unique_visitors
  from public.site_metrics m
  where m.id = 'global';
end;
$$;

create or replace function public.get_presence_stats()
returns table (
  online_now integer,
  total_visits bigint,
  unique_visitors bigint
)
language sql
security definer
set search_path = public
as $$
  select
    (
      select count(*)::integer
      from public.active_visitors
      where last_seen >= now() - interval '3 minutes 30 seconds'
    ) as online_now,
    m.total_visits,
    m.unique_visitors
  from public.site_metrics m
  where m.id = 'global';
$$;

revoke all on function public.ping_visitor(text, boolean, boolean) from public, anon, authenticated;
grant execute on function public.ping_visitor(text, boolean, boolean) to service_role;

revoke all on function public.get_presence_stats() from public, anon, authenticated;
grant execute on function public.get_presence_stats() to service_role;

-- ============================================================================
-- JaboTransit — Distributed API Rate Limiter (Serverless-Safe, Service-Role Only)
-- ============================================================================

create table if not exists public.api_rate_limits (
  bucket_key text not null check (char_length(bucket_key) between 4 and 128),
  window_start timestamptz not null,
  hit_count integer not null default 1 check (hit_count >= 1),
  expires_at timestamptz not null,
  primary key (bucket_key, window_start)
);

create index if not exists idx_api_rate_limits_expires_at
  on public.api_rate_limits (expires_at);

alter table public.api_rate_limits enable row level security;
-- Tidak ada policy untuk anon/authenticated: hanya boleh diakses service_role lewat RPC.

create or replace function public.check_rate_limit(
  p_bucket_key text,
  p_max_requests integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_window_start timestamptz;
  v_expires_at timestamptz;
  v_count integer;
begin
  if p_window_seconds <= 0 or p_max_requests <= 0 then
    return false;
  end if;

  v_window_start := to_timestamp(
    floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds
  );
  v_expires_at := v_window_start + make_interval(secs => p_window_seconds * 2);

  insert into public.api_rate_limits (bucket_key, window_start, hit_count, expires_at)
  values (p_bucket_key, v_window_start, 1, v_expires_at)
  on conflict (bucket_key, window_start)
  do update set
    hit_count = api_rate_limits.hit_count + 1,
    expires_at = greatest(api_rate_limits.expires_at, excluded.expires_at)
  returning hit_count into v_count;

  -- Prune expired rate-limit rows opportunistically to keep table tiny
  delete from public.api_rate_limits
  where expires_at < now();

  return v_count > p_max_requests;
end;
$$;

revoke all on function public.check_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.check_rate_limit(text, integer, integer) to service_role;
