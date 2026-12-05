// 작품 하나 (공유 링크로 열 때)
import { publicUrl, supabase, type ShowRow } from '@/lib/server/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = supabase();
  if (!sb) return Response.json({ error: 'Supabase not configured' }, { status: 501 });
  const { data, error } = await sb.from('shows').select('*').eq('id', id).eq('hidden', false).maybeSingle();
  if (error || !data) return Response.json({ error: error?.message ?? 'not found' }, { status: 404 });
  const r = data as ShowRow;
  const urls = Object.fromEntries(Object.entries(r.files ?? {}).map(([k, path]) => [k, publicUrl(sb, path)]));
  return Response.json({
    id: r.id,
    createdAt: r.created_at,
    input: { locale: r.locale, heroName: r.hero_name, genre: r.genre, vocal: r.vocal, theme: '', story: '' },
    libretto: r.libretto,
    song: r.song,
    actorClip: r.actor_clip,
    likes: r.likes,
    urls,
  });
}
