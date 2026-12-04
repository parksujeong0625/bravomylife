// 실제 AI 연동용 클라이언트 프로바이더 — 모두 서버 라우트(/app/api/*)를 호출합니다.
// API 키는 서버에만 두고, 브라우저는 결과만 받습니다.
import type { Libretto, StageInput } from '@/lib/types';
import type { LyricsProvider, MusicProvider, PosterProvider } from './types';

const toForm = (input: StageInput, libretto?: Libretto) => {
  const f = new FormData();
  const { photo, ...rest } = input;
  f.append('input', JSON.stringify(rest));
  if (libretto) f.append('libretto', JSON.stringify(libretto));
  if (photo) f.append('photo', photo);
  return f;
};

async function ensureOk(res: Response) {
  if (!res.ok) throw new Error(`${res.url} → ${res.status} ${await res.text()}`);
  return res;
}

export const apiLyricsProvider: LyricsProvider = {
  id: 'api',
  async generate(input) {
    const res = await ensureOk(await fetch('/api/lyrics', { method: 'POST', body: toForm(input) }));
    return (await res.json()) as Libretto;
  },
};

export const apiMusicProvider: MusicProvider = {
  id: 'api',
  async createSong(input, libretto, onProgress) {
    // 서버가 ElevenLabs에서 받은 오디오를 그대로 돌려줌. 생성 중에는 진행률을 추정해 표시.
    let fake = 0;
    const timer = setInterval(() => onProgress?.((fake = Math.min(0.92, fake + 0.012))), 1000);
    try {
      const res = await ensureOk(await fetch('/api/music', { method: 'POST', body: toForm(input, libretto) }));
      const audio = await res.blob();
      const duration = await measureDuration(audio);
      onProgress?.(1);
      return { audio, duration, timings: estimateTimings(libretto, duration), bpm: 0, key: '', provider: 'api' };
    } finally {
      clearInterval(timer);
    }
  },
};

function measureDuration(blob: Blob): Promise<number> {
  return new Promise((res) => {
    const a = new Audio();
    a.preload = 'metadata';
    a.onloadedmetadata = () => {
      res(Number.isFinite(a.duration) ? a.duration : 100);
      URL.revokeObjectURL(a.src);
    };
    a.onerror = () => res(100);
    a.src = URL.createObjectURL(blob);
  });
}

/** API가 단어 타이밍을 주지 않으므로: 인트로·아웃트로를 빼고 글자 수 비례로 줄별 구간 추정 */
export function estimateTimings(lib: Libretto, duration: number) {
  const lines = lib.sections.flatMap((s) => s.lines);
  const intro = Math.min(10, duration * 0.08);
  const outro = Math.min(8, duration * 0.06);
  const weights = lines.map((l) => Math.max(6, l.text.replace(/\s/g, '').length) + 4);
  const total = weights.reduce((a, b) => a + b, 0);
  const span = duration - intro - outro;
  let t = intro;
  return lines.map((l, i) => {
    const d = (weights[i] / total) * span;
    const timing = { lineId: l.id, start: t, end: t + d };
    t += d;
    return timing;
  });
}

export const apiPosterProvider: PosterProvider = {
  id: 'api',
  async createPoster(input, libretto) {
    const res = await ensureOk(await fetch('/api/poster', { method: 'POST', body: toForm(input, libretto) }));
    return await res.blob();
  },
};
