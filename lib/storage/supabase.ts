// Supabase 저장소: 메타데이터는 productions 테이블, 오디오·포스터는 Storage 버킷.
// 스키마는 supabase/schema.sql 참고.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Production } from '@/lib/types';
import type { ProductionRepository } from './types';

const BUCKET = 'productions';
let client: SupabaseClient | null = null;
const sb = () =>
  (client ??= createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!));

interface Row {
  id: string;
  created_at: string;
  input: Production['input'];
  libretto: Production['libretto'];
  song: Production['song'];
  photo_thumb: string | null;
  photo_path: string | null;
  audio_path: string;
  poster_path: string;
}

const publicUrl = (path: string) => sb().storage.from(BUCKET).getPublicUrl(path).data.publicUrl;

async function fromRow(r: Row): Promise<Production> {
  const audioUrl = publicUrl(r.audio_path);
  const posterUrl = publicUrl(r.poster_path);
  const [audio, poster, photo] = await Promise.all([
    fetch(audioUrl).then((x) => x.blob()),
    fetch(posterUrl).then((x) => x.blob()),
    r.photo_path ? fetch(publicUrl(r.photo_path)).then((x) => x.blob()) : Promise.resolve(undefined),
  ]);
  return {
    id: r.id,
    createdAt: r.created_at,
    input: r.input,
    libretto: r.libretto,
    song: r.song,
    audio,
    poster,
    photo,
    photoThumb: r.photo_thumb ?? undefined,
    remote: { audioUrl, posterUrl },
  };
}

export const supabaseRepository: ProductionRepository = {
  id: 'supabase',
  async save(p) {
    const ext = p.audio.type.includes('mpeg') ? 'mp3' : 'wav';
    const audioPath = `${p.id}/song.${ext}`;
    const posterPath = `${p.id}/poster.jpg`;
    const photoPath = p.photo ? `${p.id}/photo.jpg` : null;
    const up = await Promise.all([
      ...(p.photo && photoPath ? [sb().storage.from(BUCKET).upload(photoPath, p.photo, { upsert: true, contentType: 'image/jpeg' })] : []),
      sb().storage.from(BUCKET).upload(audioPath, p.audio, { upsert: true, contentType: p.audio.type }),
      sb().storage.from(BUCKET).upload(posterPath, p.poster, { upsert: true, contentType: 'image/jpeg' }),
    ]);
    const err = up.find((u) => u.error)?.error;
    if (err) throw err;
    const { error } = await sb()
      .from('productions')
      .upsert({
        id: p.id,
        created_at: p.createdAt,
        input: p.input,
        libretto: p.libretto,
        song: p.song,
        photo_thumb: p.photoThumb ?? null,
        photo_path: photoPath,
        audio_path: audioPath,
        poster_path: posterPath,
      });
    if (error) throw error;
    return { ...p, remote: { audioUrl: publicUrl(audioPath), posterUrl: publicUrl(posterPath) } };
  },
  async list() {
    const { data, error } = await sb().from('productions').select('*').order('created_at', { ascending: false }).limit(50);
    if (error) throw error;
    return Promise.all((data as Row[]).map(fromRow));
  },
  async get(id) {
    const { data } = await sb().from('productions').select('*').eq('id', id).maybeSingle();
    return data ? fromRow(data as Row) : null;
  },
  async remove(id) {
    await sb().storage.from(BUCKET).remove([`${id}/song.wav`, `${id}/song.mp3`, `${id}/poster.jpg`, `${id}/photo.jpg`]);
    await sb().from('productions').delete().eq('id', id);
  },
  shareUrl(p) {
    if (typeof window === 'undefined') return null;
    return `${window.location.origin}/?show=${p.id}`;
  },
};
