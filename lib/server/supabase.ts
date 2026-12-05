// 서버 전용 Supabase (갤러리·공유 링크). 서비스 키는 서버에만 있고 브라우저로 나가지 않음.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const pick = (re: RegExp) => {
  for (const [name, raw] of Object.entries(process.env)) if (re.test(name.trim()) && raw?.trim()) return raw.trim();
  return null;
};

export function supabaseConfig() {
  const url = process.env.SUPABASE_URL?.trim() || pick(/^(next_public_)?supabase_?(project_)?url$/i);
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    pick(/^supabase_?(service_?role|secret)(_?key)?$/i) ||
    pick(/^service_?role(_?key)?$/i);
  return url && key ? { url, key } : null;
}

let client: SupabaseClient | null = null;
export function supabase(): SupabaseClient | null {
  const cfg = supabaseConfig();
  if (!cfg) return null;
  return (client ??= createClient(cfg.url, cfg.key, { auth: { persistSession: false } }));
}

export const BUCKET = 'shows';
let bucketChecked = false;
export async function ensureBucket(sb: SupabaseClient) {
  if (bucketChecked) return;
  const { data } = await sb.storage.getBucket(BUCKET);
  if (!data) await sb.storage.createBucket(BUCKET, { public: true, fileSizeLimit: '50MB' });
  bucketChecked = true;
}

export const publicUrl = (sb: SupabaseClient, path: string) => sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;

export interface ShowRow {
  id: string;
  created_at: string;
  title: string;
  subtitle: string;
  tagline: string;
  genre: string;
  vocal: string;
  hero_name: string;
  locale: string;
  libretto: unknown;
  song: unknown;
  actor_clip: unknown;
  files: Record<string, string>; // 종류 → 스토리지 경로
  likes: number;
  hidden: boolean;
}

export const SETUP_SQL = `create table if not exists public.shows (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  title text not null, subtitle text, tagline text,
  genre text, vocal text, hero_name text, locale text,
  libretto jsonb not null, song jsonb not null, actor_clip jsonb,
  files jsonb not null default '{}'::jsonb,
  likes integer not null default 0,
  hidden boolean not null default false
);
alter table public.shows enable row level security;
create index if not exists shows_recent_idx on public.shows (created_at desc) where hidden = false;`;

/** 진단용: 키 값 자체는 숨기고 종류만 */
export function keyKind(): string {
  const k = supabaseConfig()?.key ?? '';
  if (!k) return 'none';
  if (k.startsWith('sb_secret_')) return `sb_secret (len ${k.length})`;
  if (k.startsWith('sb_publishable_')) return 'sb_publishable — 이 키는 공개용이라 안 돼요. Secret key를 넣어주세요';
  if (k.startsWith('eyJ')) return `legacy JWT (len ${k.length})`;
  return `unknown format (len ${k.length}, starts '${k.slice(0, 3)}')`;
}
