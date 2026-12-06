// 배우 연출: 1) 내 사진 → 뮤지컬 의상을 입은 무대 사진  2) 무대 사진 + 노래 구간 → 노래하는 립싱크 영상
// FAL_KEY 가 서버에 있을 때만 동작. 없으면 앱은 기존 연출로 진행합니다.
import type { GenreId, VocalId } from '@/lib/types';
import { falClient, findFalKey, LIPSYNC_MODEL, PORTRAIT_MODEL } from '@/lib/server/fal';
import { getProfile, getUser, loginRequired, recentlyCreated } from '@/lib/server/auth';

export const runtime = 'nodejs';
export const maxDuration = 300;
export const dynamic = 'force-dynamic';

const COSTUME: Record<GenreId, string> = {
  romance: 'an elegant romantic period costume (velvet gown or tailored tailcoat), warm rose stage lighting, falling petals',
  comedy: 'a colorful playful showtime costume with sequins and a bow tie or sparkly dress, bright cheerful stage lights',
  drama: 'a dramatic dark long coat or flowing gown, single soft spotlight, emotional atmosphere, light haze',
  fantasy: 'a magical fantasy costume with a starry cape and glowing embroidery, blue and violet magical light, sparkles',
  broadway: 'a glamorous Broadway showstopper costume with gold sequins, top hat or feathered gown, marquee lights behind',
  rock: 'a rock musical outfit with a studded leather jacket, red and white concert lights, smoke',
  hiphop: 'a stylish hip-hop musical outfit with a bomber jacket, gold chains and sneakers, graffiti stage backdrop, colorful street lights',
  jazz: 'a 1920s jazz club outfit (sparkly flapper dress or pinstripe suit with fedora), smoky warm amber spotlight, vintage microphone',
  kpop: 'a glamorous K-pop idol stage outfit with embellished jacket and shiny accessories, LED stage lights, confetti',
  fairytale: 'a whimsical storybook costume like a picture-book hero, pastel colors, painted fairytale castle backdrop, soft dreamy light',
  trot: 'a flashy Korean trot singer outfit with a sequined suit or glittering hanbok-inspired dress, colorful festival stage lights',
  latin: 'a vibrant Latin dance costume with ruffled red dress or open-collar shirt, warm golden lights, flowers',
};

export async function GET() {
  return Response.json({ ready: !!findFalKey() }, { headers: { 'cache-control': 'no-store' } });
}

export async function POST(req: Request) {
  const fal = falClient();
  if (!fal) return Response.json({ code: 'no_key', error: 'FAL_KEY not set' }, { status: 501 });

  if (loginRequired()) {
    const user = await getUser(req);
    if (!user) return Response.json({ code: 'login_required', error: '로그인이 필요해요' }, { status: 401 });
    if (!recentlyCreated(await getProfile(user))) return Response.json({ code: 'no_session', error: '새 작품을 만들 때만 쓸 수 있어요' }, { status: 403 });
  }

  const form = await req.formData();
  const action = String(form.get('action'));
  try {
    if (action === 'portrait') {
      const photo = form.get('photo') as Blob | null;
      const genre = String(form.get('genre')) as GenreId;
      const vocal = String(form.get('vocal')) as VocalId;
      if (!photo) return Response.json({ error: 'photo required' }, { status: 400 });
      const photoUrl = await fal.storage.upload(photo);
      const prompt = [
        'Turn this exact person into the lead performer of a big Broadway musical, singing on stage.',
        `They wear ${COSTUME[genre] ?? COSTUME.broadway}.`,
        vocal === 'duet' ? 'Solo shot of this person only.' : '',
        'Keep the same face, identity, age and skin tone exactly. Upper body, facing the camera, mouth slightly open as if singing,',
        'theatrical red velvet curtains and spotlight, cinematic, photorealistic, sharp focus on the face. No text, no logos.',
      ].join(' ');
      const r = await fal.subscribe(PORTRAIT_MODEL, {
        input: { prompt, image_urls: [photoUrl], aspect_ratio: '9:16', num_images: 1, output_format: 'jpeg', resolution: '1K' },
      });
      const url = (r.data as { images?: { url: string }[] }).images?.[0]?.url;
      if (!url) throw new Error('portrait: no image returned');
      const img = await fetch(url);
      return new Response(img.body, { headers: { 'content-type': img.headers.get('content-type') ?? 'image/jpeg' } });
    }

    if (action === 'sing') {
      const portrait = form.get('portrait') as Blob | null;
      const audio = form.get('audio') as Blob | null;
      if (!portrait || !audio) return Response.json({ error: 'portrait and audio required' }, { status: 400 });
      const [imageUrl, audioUrl] = await Promise.all([fal.storage.upload(portrait), fal.storage.upload(audio)]);
      const r = await fal.subscribe(LIPSYNC_MODEL, {
        input: {
          image_url: imageUrl,
          audio_url: audioUrl,
          prompt: 'A musical theatre star passionately singing on stage, expressive face, natural head movement, spotlight',
        },
      });
      const url = (r.data as { video?: { url: string } }).video?.url;
      if (!url) throw new Error('sing: no video returned');
      const vid = await fetch(url);
      return new Response(vid.body, { headers: { 'content-type': vid.headers.get('content-type') ?? 'video/mp4' } });
    }
    return Response.json({ error: 'unknown action' }, { status: 400 });
  } catch (e) {
    const err = e as { status?: number; message?: string; body?: unknown };
    return Response.json(
      { code: `fal_${err.status ?? 'error'}`, error: `${err.message ?? 'fal error'} ${err.body ? JSON.stringify(err.body).slice(0, 400) : ''}` },
      { status: err.status && err.status >= 400 ? err.status : 502 },
    );
  }
}
