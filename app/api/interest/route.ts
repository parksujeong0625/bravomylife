// 유료 요금제 관심 표시(출시 알림) — 반응 측정용
import { getUser } from '@/lib/server/auth';
import { supabase } from '@/lib/server/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const sb = supabase();
  if (!sb) return Response.json({ error: 'not configured' }, { status: 501 });
  const user = await getUser(req);
  const body = await req.json().catch(() => ({}));
  const { error } = await sb.from('interest').insert({ user_id: user?.id ?? null, email: user?.email ?? null, plan: String(body.plan ?? '').slice(0, 40) });
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ ok: true });
}
