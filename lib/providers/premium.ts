// 프리미엄 뮤직비디오 감독: 상대역 캐스팅 → 소절별 장면 콘티 → 장면 영상(입 모양 포함) 병렬 촬영
import type { GenreId, Libretto, Song, VideoClip, VocalId } from '@/lib/types';
import { authHeaders } from '@/lib/auth';
import { sliceAudio } from '@/lib/providers/actor';

const MAX_SCENES = 5; // 장면 수 (비용·시간 상한)
const SCENE_SEC = 5;

let ready: Promise<boolean> | null = null;
export const premiumReady = () =>
  (ready ??= fetch('/api/premium', { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : { ready: false }))
    .then((j: { ready?: boolean }) => !!j.ready)
    .catch(() => false));

async function post(form: FormData): Promise<Response> {
  const res = await fetch('/api/premium', { method: 'POST', body: form, headers: await authHeaders() });
  if (!res.ok) {
    let msg = `${res.status}`;
    try {
      msg = (await res.json()).error ?? msg;
    } catch {}
    if (res.status === 402 || /balance|credit|quota|exhausted/i.test(msg)) msg = `fal.ai 크레딧이 부족해요 (${msg})`;
    throw new Error(msg);
  }
  return res;
}

export async function castPartner(me: Blob, genre: GenreId, vocal: VocalId, friend?: Blob | null) {
  const f = new FormData();
  f.append('action', 'partner');
  f.append('me', me, 'me.jpg');
  if (friend) f.append('friend', friend, 'friend.jpg');
  f.append('genre', genre);
  f.append('vocal', vocal);
  return (await post(f)).blob();
}

export async function makeDuo(me: Blob, partner: Blob, genre: GenreId) {
  const f = new FormData();
  f.append('action', 'duo');
  f.append('me', me, 'me.jpg');
  f.append('partner', partner, 'partner.jpg');
  f.append('genre', genre);
  return (await post(f)).blob();
}

export type Role = 'me' | 'partner' | 'duo';
export interface ScenePlan {
  start: number;
  end: number;
  role: Role;
  lipsync: boolean;
  motion: string;
}

const MOTIONS: Record<Role, string[]> = {
  me: [
    'The performer sings with emotion, slowly raising one hand toward the audience, camera slowly pushes in',
    'The performer sings while stepping forward into the spotlight, camera arcs gently around',
    'The performer sings powerfully, arms opening wide, hair moving, camera tilts up slightly',
  ],
  partner: [
    'The co-star sings back passionately, hand on heart, camera slowly pushes in',
    'The co-star turns toward the camera and sings, soft spotlight sweep',
  ],
  duo: [
    'The two performers take each other by the hand and turn together in a slow waltz, camera orbits around them',
    'The two performers lean toward each other and sing together, then face the audience, camera pulls back to reveal the stage',
    'The two performers move apart then reach out to each other dramatically, sparkling stage lights',
  ],
};

const REACT = 'The co-star listens with a warm smile, eyes shining, then sways gently to the music, camera slowly pushes in';

/** 노래 타이밍으로 장면 콘티를 짬. 듀엣이면 가사의 A/B/AB를 따르고, 솔로면 나 → 후렴 후반은 함께 */
export function planScenes(lib: Libretto, song: Omit<Song, 'audio'>, vocal: VocalId): ScenePlan[] {
  const lines = lib.sections.flatMap((s) => s.lines.map((l, i) => ({ ...l, section: s.type, idx: i })));
  const timed = lines
    .map((l) => ({ l, t: song.timings.find((x) => x.lineId === l.id) }))
    .filter((x): x is { l: (typeof lines)[number]; t: NonNullable<typeof x.t> } => !!x.t && x.t.end - x.t.start > 1)
    .sort((a, b) => a.t.start - b.t.start);
  // 후렴 소절을 우선으로, 최대 MAX_SCENES 개
  const ranked = [...timed].sort((a, b) => Number(b.l.section === 'chorus') - Number(a.l.section === 'chorus') || a.t.start - b.t.start);
  const picked = ranked.slice(0, MAX_SCENES).sort((a, b) => a.t.start - b.t.start);
  const used: Record<Role, number> = { me: 0, partner: 0, duo: 0 };
  return picked.map(({ l, t }, i) => {
    let role: Role;
    if (vocal === 'duet') role = l.singer === 'A' ? 'me' : l.singer === 'B' ? 'partner' : 'duo';
    else if ((l.section === 'chorus' && l.idx >= 2) || (l.section !== 'chorus' && i % 3 === 2)) role = 'duo';
    else role = l.section === 'chorus' && l.idx === 1 ? 'partner' : 'me'; // 솔로곡: 상대역은 노래를 듣고 반응하는 장면
    const singing = vocal === 'duet' ? role !== 'duo' : role === 'me';
    const start = Math.max(0, t.start - 0.25);
    const next = picked[i + 1] ? Math.max(0, picked[i + 1].t.start - 0.25) : song.duration;
    const end = Math.min(start + SCENE_SEC, Math.max(t.end + 0.3, start + 2.2), next - 0.05, song.duration);
    const motion = singing || role !== 'partner' ? MOTIONS[role][used[role]++ % MOTIONS[role].length] : REACT;
    return { start, end, role, lipsync: singing, motion };
  });
}

/** 장면들을 병렬로 촬영. 실패한 장면은 빠지고 나머지로 영상이 완성됨 */
export async function shootScenes(
  plan: ScenePlan[],
  images: Record<Role, Blob>,
  audio: Blob,
  onScene: (done: number, total: number) => void,
): Promise<{ clips: VideoClip[]; errors: string[] }> {
  let done = 0;
  const errors: string[] = [];
  const results = await Promise.all(
    plan.map(async (s) => {
      try {
        const f = new FormData();
        f.append('action', 'scene');
        f.append('image', images[s.role], `${s.role}.jpg`);
        f.append('motion', s.motion);
        if (s.lipsync && s.end - s.start >= 2) f.append('audio', await sliceAudio(audio, s.start, s.end), 'line.wav');
        const res = await post(f);
        const lip = res.headers.get('x-lipsync-error');
        if (lip) errors.push(`입 모양: ${decodeURIComponent(lip)}`);
        const video = await res.blob();
        return { start: s.start, end: s.end, video, role: s.role } as VideoClip;
      } catch (e) {
        errors.push((e as Error).message);
        return null;
      } finally {
        onScene(++done, plan.length);
      }
    }),
  );
  return { clips: results.filter((x): x is VideoClip => !!x), errors };
}
