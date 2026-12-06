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

-- 로그인·무료 작품(크레딧)·출시 알림
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text, name text,
  credits integer not null default 1,      -- 남은 작품 수 (무료 1편). Table Editor에서 직접 늘려줄 수 있음
  last_song_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create table if not exists public.interest (
  id bigserial primary key, user_id uuid, email text, plan text,
  created_at timestamptz not null default now()
);
alter table public.interest enable row level security;
alter table public.shows add column if not exists user_id uuid;
