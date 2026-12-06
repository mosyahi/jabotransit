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
