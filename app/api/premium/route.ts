// 프리미엄 뮤직비디오: 상대역 캐스팅 → 장면별 움직이는 영상 → 입 모양 맞추기 (fal.ai)
// 각 단계는 따로 호출되어 클라이언트가 진행률을 보여주고, 장면은 병렬로 만듭니다.
// GET: 준비 여부
import type { GenreId, VocalId } from '@/lib/types';
import { falClient } from '@/lib/server/fal';
import { getProfile, getUser, loginRequired, recentlyCreated } from '@/lib/server/auth';

export const runtime = 'nodejs';
export const maxDuration = 300;
export const dynamic = 'force-dynamic';

const EDIT_MODEL = process.env.FAL_PORTRAIT_MODEL || 'fal-ai/nano-banana-2/edit';
const I2V_MODEL = process.env.FAL_I2V_MODEL || 'fal-ai/kling-video/v2.5-turbo/pro/image-to-video';
const LIPSYNC_MODEL = process.env.FAL_VIDEO_LIPSYNC_MODEL || 'fal-ai/kling-video/lipsync/audio-to-video';

const COSTUME: Record<GenreId, string> = {
  romance: 'elegant romantic period costume, warm rose stage light',
  comedy: 'colorful playful showtime costume with sequins',
  drama: 'dramatic dark costume, single soft spotlight, light haze',
  fantasy: 'magical fantasy costume with glowing embroidery, violet light',
  broadway: 'glamorous gold-sequined Broadway costume, marquee lights',
  rock: 'rock musical outfit with studded leather, red concert lights',
  hiphop: 'hip-hop musical outfit with bomber jacket and gold chains, graffiti backdrop',
  jazz: '1920s jazz club outfit, smoky amber spotlight',
  kpop: 'K-pop idol stage outfit, LED stage lights and confetti',
  fairytale: 'whimsical storybook costume, pastel fairytale castle backdrop',
  trot: 'flashy sequined Korean trot stage outfit, festival lights',
  latin: 'vibrant Latin dance costume, warm golden lights and flowers',
};

async function fetchBlobResponse(url: string, fallbackType: string) {
  const r = await fetch(url);
  return new Response(r.body, { headers: { 'content-type': r.headers.get('content-type') ?? fallbackType } });
}

export async function GET() {
  return Response.json({ ready: !!falClient() }, { headers: { 'cache-control': 'no-store' } });
}

export async function POST(req: Request) {
  const fal = falClient();
  if (!fal) return Response.json({ code: 'no_key', error: 'FAL_KEY not set' }, { status: 501 });
  if (loginRequired()) {
    const user = await getUser(req);
    if (!user) return Response.json({ code: 'login_required', error: '로그인이 필요해요' }, { status: 401 });
    if (!recentlyCreated(await getProfile(user), 60)) return Response.json({ code: 'no_session', error: '새 작품을 만들 때만 쓸 수 있어요' }, { status: 403 });
  }

  const form = await req.formData();
  const action = String(form.get('action'));
  const genre = (String(form.get('genre') ?? 'broadway') as GenreId) || 'broadway';
  try {
    // 1) 상대역: 친구 사진이 있으면 그 얼굴로, 없으면 AI가 새 배우를 캐스팅 (내 무대 사진과 같은 무대·조명)
    if (action === 'partner') {
      const me = form.get('me') as Blob | null;
      const friend = form.get('friend') as Blob | null;
      const vocal = String(form.get('vocal') ?? 'female') as VocalId;
      const partnerGender = vocal === 'male' ? 'woman' : vocal === 'female' ? 'man' : 'man';
      const refs = await Promise.all([friend, me].filter(Boolean).map((b) => fal.storage.upload(b as Blob)));
      const prompt = friend
        ? `Turn the person in the first image into a musical theatre co-star singing on the same stage as the second image, wearing a ${COSTUME[genre]}. Keep the first person's face and identity exactly. Upper body, 9:16, photorealistic, no text.`
        : `Cast a completely different, attractive ${partnerGender} as the co-star of this musical. Same stage, same lighting and costume style as the reference (${COSTUME[genre]}). The new person must NOT look like the person in the reference image. Upper body, facing camera, singing, photorealistic, 9:16, no text.`;
      const r = await fal.subscribe(EDIT_MODEL, { input: { prompt, image_urls: refs, aspect_ratio: '9:16', num_images: 1, output_format: 'jpeg', resolution: '1K' } });
      const url = (r.data as { images?: { url: string }[] }).images?.[0]?.url;
      if (!url) throw new Error('partner: no image');
      return fetchBlobResponse(url, 'image/jpeg');
    }

    // 2) 두 배우가 함께 있는 무대 장면
    if (action === 'duo') {
      const me = form.get('me') as Blob;
      const partner = form.get('partner') as Blob;
      const refs = await Promise.all([fal.storage.upload(me), fal.storage.upload(partner)]);
      const prompt = `The two people from the images together on a musical theatre stage, facing each other and singing a duet, both clearly visible from the waist up, ${COSTUME[genre]}. Keep both faces exactly. Cinematic, photorealistic, 9:16, no text.`;
      const r = await fal.subscribe(EDIT_MODEL, { input: { prompt, image_urls: refs, aspect_ratio: '9:16', num_images: 1, output_format: 'jpeg', resolution: '1K' } });
      const url = (r.data as { images?: { url: string }[] }).images?.[0]?.url;
      if (!url) throw new Error('duo: no image');
      return fetchBlobResponse(url, 'image/jpeg');
    }

    // 3) 장면: 사진 → 5초 움직이는 영상 → (노래 소절이 있으면) 입 모양 맞추기. 한 번에 처리해 영상 왕복을 줄임
    if (action === 'scene') {
      const image = form.get('image') as Blob;
      const audio = form.get('audio') as Blob | null;
      const motion = String(form.get('motion') ?? '');
      const imageUrl = await fal.storage.upload(image);
      const r = await fal.subscribe(I2V_MODEL, {
        input: {
          image_url: imageUrl,
          prompt: `${motion}. Musical theatre performance on stage, cinematic camera movement, smooth natural motion, keep faces consistent.`,
          duration: '5',
          negative_prompt: 'blur, distorted face, extra limbs, text, watermark',
        },
      });
      const shotUrl = (r.data as { video?: { url: string } }).video?.url;
      if (!shotUrl) throw new Error('scene: no video');
      let finalUrl = shotUrl;
      let lipErr = '';
      if (audio && audio.size) {
        try {
          const audioUrl = await fal.storage.upload(audio);
          const l = await fal.subscribe(LIPSYNC_MODEL, { input: { video_url: shotUrl, audio_url: audioUrl } });
          finalUrl = (l.data as { video?: { url: string } }).video?.url ?? shotUrl;
        } catch (e) {
          lipErr = ((e as Error).message ?? 'lipsync failed').slice(0, 160);
        }
      }
      const v = await fetch(finalUrl);
      return new Response(v.body, {
        headers: { 'content-type': v.headers.get('content-type') ?? 'video/mp4', ...(lipErr ? { 'x-lipsync-error': encodeURIComponent(lipErr) } : {}) },
      });
    }

    return Response.json({ error: 'unknown action' }, { status: 400 });
  } catch (e) {
    const err = e as { status?: number; message?: string; body?: unknown };
    return Response.json(
      { code: `fal_${err.status ?? 'error'}`, error: `${action}: ${err.message ?? 'fal error'} ${err.body ? JSON.stringify(err.body).slice(0, 300) : ''}` },
      { status: err.status && err.status >= 400 ? err.status : 502 },
    );
  }
}
