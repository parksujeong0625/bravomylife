// 갤러리 클라이언트: 올리기 / 목록 / 열기 / 좋아요  (서버 /api/shows → Supabase)
import type { Production, VideoClip } from '@/lib/types';
import { authHeaders } from '@/lib/auth';

export interface ShowCard {
  id: string;
  createdAt: string;
  title: string;
  subtitle: string;
  genre: string;
  vocal: string;
  heroName: string;
  likes: number;
  posterUrl: string | null;
  hasActorVideo: boolean;
}

let ready: Promise<boolean> | null = null;
export const showsReady = () =>
  (ready ??= fetch('/api/shows?status=1', { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : { ready: false }))
    .then((j: { ready?: boolean }) => !!j.ready)
    .catch(() => false));

export async function listShows(): Promise<ShowCard[]> {
  const r = await fetch('/api/shows', { cache: 'no-store' });
  if (!r.ok) return [];
  const j = await r.json();
  return j.shows ?? [];
}

export async function publishShow(p: Production): Promise<{ id: string; url: string }> {
  const f = new FormData();
  const clips = p.clips?.slice(0, 6) ?? [];
  f.append('meta', JSON.stringify({ input: p.input, libretto: p.libretto, song: p.song, actorClip: p.actorClip, clips: clips.map(({ start, end, role }) => ({ start, end, role })) }));
  f.append('audio', p.audio);
  f.append('poster', p.poster);
  if (p.photo) f.append('photo', p.photo);
  if (p.actorPortrait) f.append('actorPortrait', p.actorPortrait);
  if (p.actorVideo) f.append('actorVideo', p.actorVideo);
  if (p.partnerPortrait) f.append('partnerPortrait', p.partnerPortrait);
  clips.forEach((c, i) => f.append(`clip${i}`, c.video));
  const r = await fetch('/api/shows', { method: 'POST', body: f, headers: await authHeaders() });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error ?? `upload failed (${r.status})`);
  // 링크는 지금 보고 있는 주소 기준으로 만듦
  return { id: j.id, url: `${window.location.origin}/?show=${j.id}` };
}

export async function openShow(id: string): Promise<Production | null> {
  const r = await fetch(`/api/shows/${encodeURIComponent(id)}`, { cache: 'no-store' });
  if (!r.ok) return null;
  const j = await r.json();
  const blob = (u?: string) => (u ? fetch(u).then((x) => x.blob()) : Promise.resolve(undefined));
  const clipMeta: { start: number; end: number; role?: VideoClip['role'] }[] = j.actorClip?.clips ?? [];
  const [audio, poster, photo, actorPortrait, actorVideo, partnerPortrait, ...clipBlobs] = await Promise.all([
    blob(j.urls.audio),
    blob(j.urls.poster),
    blob(j.urls.photo),
    blob(j.urls.actorPortrait),
    blob(j.urls.actorVideo),
    blob(j.urls.partnerPortrait),
    ...clipMeta.map((_, i) => blob(j.urls[`clip${i}`])),
  ]);
  const clips = clipMeta.flatMap((c, i) => (clipBlobs[i] ? [{ ...c, video: clipBlobs[i]! }] : []));
  if (!audio || !poster) return null;
  const url = `${window.location.origin}/?show=${j.id}`;
  return {
    id: j.id,
    createdAt: j.createdAt,
    input: j.input,
    libretto: j.libretto,
    song: j.song,
    audio,
    poster,
    photo,
    actorPortrait,
    actorVideo,
    actorClip: j.actorClip && !j.actorClip.clips ? j.actorClip : undefined,
    clips: clips.length ? clips : undefined,
    partnerPortrait,
    premium: clips.length > 0,
    published: { id: j.id, url },
    fromGallery: true,
    likes: j.likes,
  };
}

export async function likeShow(id: string): Promise<number | null> {
  const r = await fetch(`/api/shows/${encodeURIComponent(id)}/like`, { method: 'POST' });
  if (!r.ok) return null;
  return (await r.json()).likes ?? null;
}
