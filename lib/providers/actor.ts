// 배우 연출 클라이언트: 무대 의상 사진 + 후렴 립싱크 영상 (서버 /api/actor → fal.ai)
import type { GenreId, Libretto, Song, VocalId } from '@/lib/types';
import { encodeWav } from '@/lib/audio/wav';
import { authHeaders } from '@/lib/auth';

let ready: Promise<boolean> | null = null;
export const actorReady = () =>
  (ready ??= fetch('/api/actor', { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : { ready: false }))
    .then((j: { ready?: boolean }) => !!j.ready)
    .catch(() => false));

async function post(form: FormData): Promise<Blob> {
  const res = await fetch('/api/actor', { method: 'POST', body: form, headers: await authHeaders() });
  if (!res.ok) {
    let msg = `${res.status}`;
    try {
      const j = await res.json();
      msg = j.error ?? msg;
    } catch {}
    if (res.status === 401 || res.status === 403) msg = `fal.ai 키를 확인해 주세요 (${msg})`;
    if (res.status === 402 || /balance|credit|quota/i.test(msg)) msg = `fal.ai 크레딧이 부족해요 (${msg})`;
    throw new Error(msg);
  }
  return res.blob();
}

export function makePortrait(photo: Blob, genre: GenreId, vocal: VocalId) {
  const f = new FormData();
  f.append('action', 'portrait');
  f.append('photo', photo);
  f.append('genre', genre);
  f.append('vocal', vocal);
  return post(f);
}

/** 첫 후렴 구간(기본 최대 10초 — 립싱크 영상은 초당 과금이라 짧게)을 고름 */
export function pickChorus(lib: Libretto, song: Omit<Song, 'audio'>, maxSec = 10) {
  const chorus = lib.sections.find((s) => s.type === 'chorus') ?? lib.sections[0];
  const ids = new Set(chorus.lines.map((l) => l.id));
  const ts = song.timings.filter((x) => ids.has(x.lineId));
  const start = Math.max(0, (ts[0]?.start ?? 0) - 0.3);
  const end = Math.min(song.duration, start + maxSec, (ts[ts.length - 1]?.end ?? start + maxSec) + 0.5);
  return { start, end };
}

/** 노래에서 구간만 잘라 WAV로 */
export async function sliceAudio(audio: Blob, start: number, end: number): Promise<Blob> {
  const buf = await audio.arrayBuffer();
  const sr = 24000;
  const decodeCtx = new OfflineAudioContext(1, sr, sr);
  const decoded = await decodeCtx.decodeAudioData(buf);
  const len = Math.max(1, Math.floor((end - start) * sr));
  const ctx = new OfflineAudioContext(1, len, sr);
  const src = ctx.createBufferSource();
  src.buffer = decoded;
  const g = ctx.createGain();
  // 앞뒤 살짝 페이드
  g.gain.setValueAtTime(0, 0);
  g.gain.linearRampToValueAtTime(1, 0.15);
  g.gain.setValueAtTime(1, Math.max(0.15, end - start - 0.3));
  g.gain.linearRampToValueAtTime(0, end - start);
  src.connect(g).connect(ctx.destination);
  src.start(0, start, end - start);
  return encodeWav(await ctx.startRendering());
}

export function makeSingingClip(portrait: Blob, clip: Blob) {
  const f = new FormData();
  f.append('action', 'sing');
  f.append('portrait', portrait, 'portrait.jpg');
  f.append('audio', clip, 'chorus.wav');
  return post(f);
}
