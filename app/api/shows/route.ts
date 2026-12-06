// 갤러리: 공개된 뮤지컬 목록(GET) / 올리기(POST, multipart)
import { BUCKET, ensureBucket, keyKind, publicUrl, SETUP_SQL, supabase, type ShowRow } from '@/lib/server/supabase';
import { getUser } from '@/lib/server/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

const FILE_KINDS = ['audio', 'poster', 'photo', 'actorPortrait', 'actorVideo', 'partnerPortrait', 'clip0', 'clip1', 'clip2', 'clip3', 'clip4', 'clip5'] as const;
const EXT: Record<string, string> = { 'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'image/jpeg': 'jpg', 'image/png': 'png', 'video/mp4': 'mp4', 'video/webm': 'webm' };

export async function GET(req: Request) {
  const sb = supabase();
  const params = new URL(req.url).searchParams;
  const status = params.has('status');
  const mine = params.has('mine');
  if (!sb) return Response.json(status ? { ready: false } : { ready: false, shows: [] }, { headers: { 'cache-control': 'no-store' } });
  let q = sb.from('shows').select('id,created_at,title,subtitle,genre,vocal,hero_name,likes,files').eq('hidden', false);
  if (mine) {
    const user = await getUser(req);
    if (!user) return Response.json({ ready: true, shows: [] }, { headers: { 'cache-control': 'no-store' } });
    q = q.eq('user_id', user.id);
  }
  const { data, error } = await q.order('created_at', { ascending: false }).limit(status ? 1 : 60);
  if (error) {
    const missing = /relation .*shows.* does not exist|Could not find the table/i.test(error.message);
    return Response.json({ ready: false, setupNeeded: missing, error: error.message, keyKind: keyKind(), sql: missing ? SETUP_SQL : undefined }, { status: status ? 200 : 500 });
  }
  if (status) return Response.json({ ready: true }, { headers: { 'cache-control': 'no-store' } });
  const shows = (data as Pick<ShowRow, 'id' | 'created_at' | 'title' | 'subtitle' | 'genre' | 'vocal' | 'hero_name' | 'likes' | 'files'>[]).map((r) => ({
    id: r.id,
    createdAt: r.created_at,
    title: r.title,
    subtitle: r.subtitle,
    genre: r.genre,
    vocal: r.vocal,
    heroName: r.hero_name,
    likes: r.likes,
    posterUrl: r.files?.poster ? publicUrl(sb, r.files.poster) : null,
    hasActorVideo: !!(r.files?.actorVideo || r.files?.clip0),
  }));
  return Response.json({ ready: true, shows }, { headers: { 'cache-control': 'no-store' } });
}

export async function POST(req: Request) {
  const sb = supabase();
  if (!sb) return Response.json({ error: 'Supabase not configured' }, { status: 501 });
  try {
    await ensureBucket(sb);
    const form = await req.formData();
    const meta = JSON.parse(String(form.get('meta')));
    const id = crypto.randomUUID();
    const files: Record<string, string> = {};
    for (const kind of FILE_KINDS) {
      const f = form.get(kind) as Blob | null;
      if (!f || !f.size) continue;
      const path = `${id}/${kind}.${EXT[f.type] ?? 'bin'}`;
      const { error } = await sb.storage.from(BUCKET).upload(path, f, { contentType: f.type || undefined, upsert: true });
      if (error) throw new Error(`upload ${kind}: ${error.message}`);
      files[kind] = path;
    }
    if (!files.audio || !files.poster) throw new Error('audio and poster are required');
    const user = await getUser(req);
    const { error } = await sb.from('shows').insert({
      id,
      ...(user ? { user_id: user.id } : {}),
      title: String(meta.libretto?.title ?? '').slice(0, 120),
      subtitle: meta.libretto?.subtitle ?? '',
      tagline: meta.libretto?.tagline ?? '',
      genre: meta.input?.genre,
      vocal: meta.input?.vocal,
      hero_name: String(meta.input?.heroName ?? '').slice(0, 40),
      locale: meta.input?.locale,
      libretto: meta.libretto,
      song: meta.song,
      // 프리미엄 장면 구간은 actor_clip 칸에 함께 보관 (테이블 변경 없이)
      actor_clip: meta.clips?.length ? { clips: meta.clips } : (meta.actorClip ?? null),
      files,
    });
    if (error) throw new Error(error.message);
    // Render 등 프록시 뒤에서는 실제 주소를 x-forwarded-* 헤더로 알 수 있음
    const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
    const proto = req.headers.get('x-forwarded-proto') ?? 'https';
    const origin = host ? `${proto}://${host}` : new URL(req.url).origin;
    return Response.json({ id, url: `${origin}/?show=${id}` });
  } catch (e) {
    return Response.json({ error: (e as Error).message, sql: /does not exist|Could not find the table/i.test((e as Error).message) ? SETUP_SQL : undefined }, { status: 500 });
  }
}
