// 브라우저 로그인 (Supabase Auth: 카카오 / 이메일 링크). 설정은 /api/config 에서 런타임에 받음
import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';

export interface PublicConfig {
  supabaseUrl: string | null;
  publishableKey: string;
  requireLogin: boolean;
  kakao: boolean;
}

let cfgP: Promise<PublicConfig | null> | null = null;
export const publicConfig = () =>
  (cfgP ??= fetch('/api/config', { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null));

let clientP: Promise<SupabaseClient | null> | null = null;
export const authClient = () =>
  (clientP ??= publicConfig().then((c) =>
    c?.supabaseUrl
      ? createClient(c.supabaseUrl, c.publishableKey, { auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true } })
      : null,
  ));

export async function getSession(): Promise<Session | null> {
  const c = await authClient();
  if (!c) return null;
  return (await c.auth.getSession()).data.session;
}

/** API 호출에 붙일 인증 헤더 */
export async function authHeaders(): Promise<Record<string, string>> {
  const s = await getSession().catch(() => null);
  return s ? { authorization: `Bearer ${s.access_token}` } : {};
}

export async function signInKakao() {
  const c = await authClient();
  if (!c) throw new Error('login not configured');
  // 이메일 동의는 카카오 비즈앱만 가능해서 닉네임·프로필 사진만 요청 (Supabase에서 'Allow users without an email' 켜기)
  const { error } = await c.auth.signInWithOAuth({ provider: 'kakao', options: { redirectTo: window.location.origin + '/', scopes: 'profile_nickname profile_image' } });
  if (error) throw error;
}

export async function signInEmail(email: string) {
  const c = await authClient();
  if (!c) throw new Error('login not configured');
  const { error } = await c.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.origin + '/' } });
  if (error) throw error;
}

export async function signOut() {
  const c = await authClient();
  await c?.auth.signOut();
}

export interface Me {
  user: { id: string; email: string | null; name: string | null } | null;
  credits?: number;
  requireLogin: boolean;
}

export async function fetchMe(): Promise<Me> {
  const r = await fetch('/api/me', { headers: await authHeaders(), cache: 'no-store' }).catch(() => null);
  if (!r || !r.ok) return { user: null, requireLogin: false };
  return r.json();
}

export async function registerInterest(plan: string) {
  await fetch('/api/interest', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(await authHeaders()) },
    body: JSON.stringify({ plan }),
  });
}
