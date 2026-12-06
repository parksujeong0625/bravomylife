// 내 정보: 로그인 상태와 남은 작품 수
import { getProfile, getUser, loginRequired } from '@/lib/server/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const user = await getUser(req);
  if (!user) return Response.json({ user: null, requireLogin: loginRequired() }, { headers: { 'cache-control': 'no-store' } });
  const p = await getProfile(user);
  return Response.json({ user, credits: p.credits, requireLogin: loginRequired() }, { headers: { 'cache-control': 'no-store' } });
}
