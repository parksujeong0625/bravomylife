// 실제 AI 연동용 클라이언트 프로바이더 — 모두 서버 라우트(/app/api/*)를 호출합니다.
// API 키는 서버에만 두고, 브라우저는 결과만 받습니다.
import type { Libretto, StageInput } from '@/lib/types';
import type { LyricsProvider, MusicProvider, PosterProvider } from './types';
import { authHeaders } from '@/lib/auth';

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
      const once = async (retry: boolean) => {
        const form = toForm(input, libretto);
        if (retry) form.append('retry', '1');
        const res = await fetch('/api/music', { method: 'POST', body: form, headers: await authHeaders() });
        if (!res.ok) throw new Error(await friendlyMusicError(res));
        return { res, audio: await res.blob() };
      };
      let { res, audio } = await once(false);
      // 중간에 소리가 끊긴(무음 구간) 노래면 한 번 자동으로 다시 만듦 (추가 크레딧 없음)
      if (await hasDeadAir(audio)) {
        console.warn('song has silent gap, regenerating once');
        try {
          ({ res, audio } = await once(true));
        } catch (e) {
          console.warn('retry failed', e);
        }
      }
      const duration = await measureDuration(audio);
      let sections: number[] | null = null;
      try {
        const h = res.headers.get('x-sections');
        if (h) sections = JSON.parse(h);
      } catch {}
      onProgress?.(1);
      const timings = sections ? planTimings(libretto, sections) : estimateTimings(libretto, duration);
      return { audio, duration, timings, bpm: 0, key: '', provider: 'api' };
    } finally {
      clearInterval(timer);
    }
  },
};

/** 노래 중간(앞 1초·끝 2초 제외)에 3초 이상 무음이 있는지 */
async function hasDeadAir(blob: Blob): Promise<boolean> {
  try {
    const Ctx = window.OfflineAudioContext || (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext }).webkitOfflineAudioContext;
    const ab = await new Ctx(1, 22050, 22050).decodeAudioData(await blob.arrayBuffer());
    const ch = ab.getChannelData(0);
    const sr = ab.sampleRate;
    const win = Math.floor(sr * 0.5);
    let silentRun = 0;
    for (let i = sr; i + win < ch.length - sr * 2; i += win) {
      let sum = 0;
      for (let j = i; j < i + win; j += 16) sum += ch[j] * ch[j];
      const rms = Math.sqrt(sum / (win / 16));
      silentRun = rms < 0.004 ? silentRun + 0.5 : 0;
      if (silentRun >= 3) return true;
    }
    return false;
  } catch {
    return false;
  }
}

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

/** ElevenLabs 오류를 사람이 이해할 수 있는 문장으로 */
async function friendlyMusicError(res: Response): Promise<string> {
  let raw = '';
  let code = '';
  try {
    const j = await res.json();
    raw = typeof j.error === 'string' ? j.error : JSON.stringify(j);
    code = String(j.code ?? '');
  } catch {
    raw = res.statusText;
  }
  const s = res.status;
  const low = raw.toLowerCase();
  if (code === 'no_credits') return 'NO_CREDITS';
  if (code === 'login_required') return 'LOGIN_REQUIRED';
  let msg: string;
  if (s === 401) msg = 'ElevenLabs 키가 올바르지 않아요. Render의 ELEVENLABS_API_KEY 값을 새 키로 다시 붙여넣어 주세요.';
  else if (s === 402 || low.includes('subscription') || low.includes('paid') || low.includes('quota') || low.includes('credits'))
    msg = 'ElevenLabs 요금제나 크레딧 문제예요. Music API는 유료 플랜이 필요하고, 크레딧이 남아 있어야 해요.';
  else if (s === 403) msg = 'ElevenLabs 키에 Music 사용 권한이 없어요. 키를 만들 때 Music 권한을 허용해 주세요.';
  else if (s === 422 || low.includes('bad_prompt')) msg = 'ElevenLabs가 가사나 요청 내용을 거절했어요. 주제나 이야기를 조금 바꿔 다시 시도해 주세요.';
  else if (s === 429) msg = 'ElevenLabs 요청이 몰렸어요. 1분 뒤 다시 시도해 주세요.';
  else if (s === 501) msg = '서버에 ElevenLabs 키가 없어요. Render Environment에 ELEVENLABS_API_KEY를 추가해 주세요.';
  else if (s === 502 || s === 504) msg = 'ElevenLabs 연결이 끊겼어요. 잠시 후 다시 시도해 주세요.';
  else msg = `노래 생성 중 오류가 났어요 (${s}).`;
  return `${msg}\n\n[상세] ${raw.slice(0, 300)}`;
}

/** 구간 길이를 알 때: 각 구간 안에서 글자 수 비례로 줄 배치 (인트로 없음) */
export function planTimings(lib: Libretto, sectionMs: number[]) {
  const out: { lineId: string; start: number; end: number }[] = [];
  let t = 0;
  lib.sections.forEach((s, i) => {
    const span = (sectionMs[i] ?? 9000) / 1000;
    const tail = i === lib.sections.length - 1 ? 1.2 : 0;
    const w = s.lines.map((l) => Math.max(6, l.text.replace(/\s/g, '').length) + 4);
    const total = w.reduce((a, b) => a + b, 0);
    let c = t;
    s.lines.forEach((l, k) => {
      const d = (w[k] / total) * (span - tail);
      out.push({ lineId: l.id, start: c, end: c + d });
      c += d;
    });
    t += span;
  });
  return out;
}
