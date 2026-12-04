// 제작 파이프라인: 가사 → 작곡·보컬 → 포스터. UI는 진행 상황만 구독합니다.
import { providers } from '@/lib/providers';
import { uid } from '@/lib/random';
import type { Production, ProgressFn, StageInput } from '@/lib/types';

const minDelay = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function produceMusical(input: StageInput, onProgress: ProgressFn): Promise<Production> {
  onProgress('lyrics', 0);
  const [libretto] = await Promise.all([providers.lyrics.generate(input), minDelay(1600)]);
  onProgress('lyrics', 1);

  onProgress('music', 0);
  const [song] = await Promise.all([
    providers.music.createSong(input, libretto, (r) => onProgress(r < 0.5 ? 'music' : 'vocal', r < 0.5 ? r * 2 : (r - 0.5) * 2)),
    minDelay(3200),
  ]);
  onProgress('vocal', 1);

  onProgress('poster', 0);
  const [poster, photoThumb, photoSmall] = await Promise.all([
    providers.poster.createPoster(input, libretto),
    input.photo ? makeThumb(input.photo) : Promise.resolve(undefined),
    input.photo ? shrink(input.photo) : Promise.resolve(undefined),
    minDelay(1500),
  ]);
  onProgress('done', 1);

  const { photo, ...rest } = input;
  void photo;
  const { audio, ...songMeta } = song;
  return { id: uid(), createdAt: new Date().toISOString(), input: rest, libretto, song: songMeta, audio, poster, photo: photoSmall, photoThumb };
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
