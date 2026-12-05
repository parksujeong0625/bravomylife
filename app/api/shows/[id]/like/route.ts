// 좋아요 +1
import { supabase } from '@/lib/server/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = supabase();
  if (!sb) return Response.json({ error: 'Supabase not configured' }, { status: 501 });
  const { data } = await sb.from('shows').select('likes').eq('id', id).maybeSingle();
  if (!data) return Response.json({ error: 'not found' }, { status: 404 });
  const likes = (data.likes ?? 0) + 1;
  await sb.from('shows').update({ likes }).eq('id', id);
  return Response.json({ likes });
}
