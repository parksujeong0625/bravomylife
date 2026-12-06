// 프로바이더 레지스트리.
// 음악: 서버에 ELEVENLABS_API_KEY가 있으면 자동으로 실제 API 사용 (환경변수 MUSIC_PROVIDER=mock 으로 강제 가능)
import { mockLyricsProvider } from './lyrics/mock';
import { mockMusicProvider } from './music/mock';
import { mockPosterProvider } from './poster/mock';
import { apiLyricsProvider, apiMusicProvider, apiPosterProvider } from './api';
import type { LyricsProvider, MusicProvider, PosterProvider } from './types';

const pickProvider = <T,>(env: string | undefined, mock: T, api: T) => (env === 'api' ? api : mock);

let serverReady: Promise<boolean> | null = null;
const musicServerReady = () =>
  (serverReady ??= fetch('/api/music', { method: 'GET', cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : { ready: false }))
    .then((j: { ready?: boolean }) => !!j.ready)
    .catch(() => false));

const autoMusicProvider: MusicProvider = {
  id: 'auto',
  async createSong(input, libretto, onProgress) {
    const forced = process.env.NEXT_PUBLIC_MUSIC_PROVIDER;
    const useApi = forced === 'api' || (forced !== 'mock' && (await musicServerReady()));
    return (useApi ? apiMusicProvider : mockMusicProvider).createSong(input, libretto, onProgress);
  },
};

let lyricsReady: Promise<boolean> | null = null;
const autoLyricsProvider: LyricsProvider = {
  id: 'auto',
  async generate(input) {
    const ok = await (lyricsReady ??= fetch('/api/lyrics', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { ready: false }))
      .then((j: { ready?: boolean }) => !!j.ready)
      .catch(() => false));
    if (ok) {
      try {
        return await apiLyricsProvider.generate(input);
      } catch (e) {
        console.warn('AI lyrics failed, using template', e);
      }
    }
    return mockLyricsProvider.generate(input);
  },
};

export const providers: { lyrics: LyricsProvider; music: MusicProvider; poster: PosterProvider } = {
  lyrics: process.env.NEXT_PUBLIC_LYRICS_PROVIDER === 'mock' ? mockLyricsProvider : autoLyricsProvider,
  music: autoMusicProvider,
  poster: pickProvider(process.env.NEXT_PUBLIC_POSTER_PROVIDER, mockPosterProvider, apiPosterProvider),
};

export type { LyricsProvider, MusicProvider, PosterProvider };
