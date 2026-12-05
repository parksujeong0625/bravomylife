-- Casty Stage 갤러리 — Supabase SQL Editor에 붙여넣고 Run
-- (Storage 버킷 'shows'는 첫 업로드 때 서버가 자동으로 만듭니다)
create table if not exists public.shows (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  title text not null, subtitle text, tagline text,
  genre text, vocal text, hero_name text, locale text,
  libretto jsonb not null, song jsonb not null, actor_clip jsonb,
  files jsonb not null default '{}'::jsonb,
  likes integer not null default 0,
  hidden boolean not null default false   -- 부적절한 작품은 true 로 바꾸면 갤러리에서 숨겨짐
);
alter table public.shows enable row level security;
create index if not exists shows_recent_idx on public.shows (created_at desc) where hidden = false;
