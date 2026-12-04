-- CASTY STAGE — Supabase 스키마
-- 1) SQL Editor에서 실행  2) Storage에 공개 버킷 'productions' 생성

create table if not exists public.productions (
  id uuid primary key,
  created_at timestamptz not null default now(),
  user_id uuid references auth.users (id) on delete cascade default auth.uid(),
  input jsonb not null,        -- 주인공 이름, 주제, 스토리, 장르, 보컬, 언어
  libretto jsonb not null,     -- 작품명, 부제, 태그라인, 가사 섹션
  song jsonb not null,         -- 길이, 가사 타이밍, BPM, 키
  photo_thumb text,
  photo_path text,             -- 뮤직비디오용 사진
  audio_path text not null,
  poster_path text not null
);

create index if not exists productions_user_idx on public.productions (user_id, created_at desc);

alter table public.productions enable row level security;

-- 공유 링크로 누구나 작품을 볼 수 있음
create policy "public read" on public.productions for select using (true);
-- 작성자만 생성/수정/삭제 (로그인 도입 전 프로토타입이면 아래 두 정책을 using (true)로 완화)
create policy "owner write" on public.productions for insert with check (auth.uid() = user_id or user_id is null);
create policy "owner update" on public.productions for update using (auth.uid() = user_id);
create policy "owner delete" on public.productions for delete using (auth.uid() = user_id);
