// 서버 전용: 로그인 사용자 확인 + 크레딧(무료 1편) 관리
import { supabase } from './supabase';

/** REQUIRE_LOGIN=on 일 때만 로그인/크레딧을 강제 (카카오 설정 전에는 꺼둠) */
export const loginRequired = () => /^(on|true|1|yes)$/i.test(process.env.REQUIRE_LOGIN?.trim() ?? '');
export const FREE_CREDITS = Number(process.env.FREE_CREDITS ?? 1);
/** ADMIN_EMAILS (쉼표 구분) 계정은 크레딧 무제한 — 운영자 테스트용 */
export const isAdmin = (email: string | null) =>
  !!email && (process.env.ADMIN_EMAILS ?? '').toLowerCase().split(/[,\s]+/).filter(Boolean).includes(email.toLowerCase());

export interface AuthedUser {
  id: string;
  email: string | null;
  name: string | null;
}

export async function getUser(req: Request): Promise<AuthedUser | null> {
  const sb = supabase();
  const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!sb || !token) return null;
  const { data, error } = await sb.auth.getUser(token);
  if (error || !data.user) return null;
  const meta = data.user.user_metadata ?? {};
  return { id: data.user.id, email: data.user.email ?? null, name: meta.name ?? meta.full_name ?? meta.nickname ?? null };
}

export interface Profile {
  id: string;
  credits: number;
  last_song_at: string | null;
  admin?: boolean;
}

/** 프로필이 없으면 무료 크레딧으로 생성 */
export async function getProfile(user: AuthedUser): Promise<Profile> {
  const p = await loadProfile(user);
  return isAdmin(user.email) ? { ...p, credits: Math.max(p.credits, 999), admin: true } : p;
}

async function loadProfile(user: AuthedUser): Promise<Profile> {
  const sb = supabase()!;
  const { data } = await sb.from('profiles').select('id,credits,last_song_at').eq('id', user.id).maybeSingle();
  if (data) return data as Profile;
  const row = { id: user.id, credits: FREE_CREDITS, email: user.email, name: user.name };
  const ins = await sb.from('profiles').insert(row).select('id,credits,last_song_at').single();
  if (ins.error) {
    // 동시에 만들어진 경우
    const again = await sb.from('profiles').select('id,credits,last_song_at').eq('id', user.id).single();
    return again.data as Profile;
  }
  return ins.data as Profile;
}

export async function consumeCredit(userId: string, current: number, admin = false) {
  const sb = supabase()!;
  const now = new Date().toISOString();
  if (admin) await sb.from('profiles').update({ last_song_at: now }).eq('id', userId);
  else await sb.from('profiles').update({ credits: Math.max(0, current - 1), last_song_at: now }).eq('id', userId);
}

/** 노래를 만든 직후(30분 이내)에만 배우 연출 허용 — 크레딧 없이 비싼 기능만 쓰는 것 방지 */
export function recentlyCreated(p: Profile, minutes = 30) {
  return !!p.last_song_at && Date.now() - new Date(p.last_song_at).getTime() < minutes * 60_000;
}

/** 게이트 결과: null 이면 통과, Response 면 그대로 반환 */
export async function requireCredit(req: Request): Promise<{ user: AuthedUser; profile: Profile } | Response | null> {
  if (!loginRequired()) return null;
  const user = await getUser(req);
  if (!user) return Response.json({ code: 'login_required', error: '로그인이 필요해요' }, { status: 401 });
  const profile = await getProfile(user);
  if (profile.credits <= 0) return Response.json({ code: 'no_credits', error: '무료 작품을 모두 사용했어요' }, { status: 402 });
  return { user, profile };
}
