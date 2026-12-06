// 브라우저용 공개 설정 (공개 키만). 로그인 화면이 런타임에 읽음
import { loginRequired } from '@/lib/server/auth';
import { supabaseConfig } from '@/lib/server/supabase';

export const dynamic = 'force-dynamic';

// Supabase publishable 키는 브라우저 공개용 키 (서버 환경변수로 바꿀 수 있음)
const DEFAULT_PUBLISHABLE = 'sb_publishable_-UBbJYk0LeTzh3n6r8RhqA_nawEK1XV';

export async function GET() {
  const cfg = supabaseConfig();
  return Response.json(
    {
      supabaseUrl: cfg?.url ?? null,
      publishableKey: process.env.SUPABASE_PUBLISHABLE_KEY?.trim() || process.env.SUPABASE_ANON_KEY?.trim() || DEFAULT_PUBLISHABLE,
      requireLogin: loginRequired(),
      kakao: !/^(off|false|0)$/i.test(process.env.KAKAO_LOGIN?.trim() ?? 'on'),
    },
    { headers: { 'cache-control': 'no-store' } },
  );
}
