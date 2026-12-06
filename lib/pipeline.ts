// 제작 파이프라인: 가사 → 작곡·보컬 → 포스터. UI는 진행 상황만 구독합니다.
import { providers } from '@/lib/providers';
import { uid } from '@/lib/random';
import { makePortrait, makeSingingClip, pickChorus, sliceAudio } from '@/lib/providers/actor';
import { castPartner, makeDuo, planScenes, shootScenes } from '@/lib/providers/premium';
import type { Production, ProgressFn, StageInput, VideoClip } from '@/lib/types';

const minDelay = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function produceMusical(input: StageInput, onProgress: ProgressFn, opts: { actor?: boolean; actorVideo?: boolean; premium?: boolean; partnerPhoto?: Blob | null } = {}): Promise<Production> {
  onProgress('lyrics', 0);
  const [libretto] = await Promise.all([providers.lyrics.generate(input), minDelay(1600)]);
  onProgress('lyrics', 1);

  onProgress('music', 0);
  const [song] = await Promise.all([
    providers.music.createSong(input, libretto, (r) => onProgress(r < 0.5 ? 'music' : 'vocal', r < 0.5 ? r * 2 : (r - 0.5) * 2)),
    minDelay(3200),
  ]);
  onProgress('vocal', 1);

  // 배우 연출 (fal.ai 키가 있고 사진이 있을 때만). 실패해도 작품은 계속 만들어짐
  let actorPortrait: Blob | undefined;
  let actorVideo: Blob | undefined;
  let actorClip: { start: number; end: number } | undefined;
  let actorError: string | undefined;
  let partnerPortrait: Blob | undefined;
  let clips: VideoClip[] | undefined;
  if (opts.actor && input.photo) {
    try {
      onProgress('actor', 0);
      actorPortrait = await makePortrait(input.photo, input.genre, input.vocal);
      if (opts.premium) {
        // 프리미엄: 상대역 캐스팅 → 함께 있는 장면 → 소절별 장면 촬영(병렬)
        onProgress('partner', 0);
        partnerPortrait = await castPartner(actorPortrait, input.genre, input.vocal, opts.partnerPhoto);
        onProgress('partner', 0.5);
        const duo = await makeDuo(actorPortrait, partnerPortrait, input.genre).catch(() => actorPortrait!);
        onProgress('scenes', 0);
        const { audio: _a, ...meta } = song;
        void _a;
        const plan = planScenes(libretto, meta, input.vocal);
        const shot = await shootScenes(plan, { me: actorPortrait, partner: partnerPortrait, duo }, song.audio, (d, n) => onProgress('scenes', d / n));
        clips = shot.clips;
        if (!clips.length) actorError = shot.errors[0] ?? '장면을 만들지 못했어요';
        else if (shot.errors.length) console.warn('premium scenes:', shot.errors);
      } else if (opts.actorVideo) {
        onProgress('actorVideo', 0);
        const { audio: _a, ...meta } = song;
        void _a;
        actorClip = pickChorus(libretto, meta);
        const clip = await sliceAudio(song.audio, actorClip.start, actorClip.end);
        actorVideo = await makeSingingClip(actorPortrait, clip);
      }
    } catch (e) {
      console.error(e);
      actorError = (e as Error).message;
      if (!actorVideo) actorClip = undefined;
      if (!clips?.length) clips = undefined;
    }
  }

  onProgress('poster', 0);
  const [poster, photoThumb, photoSmall] = await Promise.all([
    providers.poster.createPoster(actorPortrait ? { ...input, photo: actorPortrait } : input, libretto),
    input.photo ? makeThumb(input.photo) : Promise.resolve(undefined),
    input.photo ? shrink(input.photo) : Promise.resolve(undefined),
    minDelay(1500),
  ]);
  onProgress('done', 1);

  const { photo, ...rest } = input;
  void photo;
  const { audio, ...songMeta } = song;
  return {
    id: uid(),
    createdAt: new Date().toISOString(),
    input: rest,
    libretto,
    song: songMeta,
    audio,
    poster,
    photo: photoSmall,
    photoThumb,
    actorPortrait,
    actorVideo,
    actorClip,
    actorError,
    clips,
    partnerPortrait,
    premium: !!opts.premium && !!clips?.length,
  };
}

async function makeThumb(photo: Blob, size = 160): Promise<string | undefined> {
  try {
    const bmp = await createImageBitmap(photo);
    const c = document.createElement('canvas');
    const s = Math.min(bmp.width, bmp.height);
    c.width = c.height = size;
    c.getContext('2d')!.drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, size, size);
    return c.toDataURL('image/jpeg', 0.7);
  } catch {
    return undefined;
  }
}

async function shrink(photo: Blob, max = 1080): Promise<Blob | undefined> {
  try {
    const bmp = await createImageBitmap(photo);
    const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * s);
    c.height = Math.round(bmp.height * s);
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise<Blob | undefined>((r) => c.toBlob((b) => r(b ?? undefined), 'image/jpeg', 0.88));
  } catch {
    return photo;
  }
}
