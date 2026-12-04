// 프로바이더 레지스트리 — 환경변수로 mock ↔ api 전환.
import { mockLyricsProvider } from './lyrics/mock';
import { mockMusicProvider } from './music/mock';
import { mockPosterProvider } from './poster/mock';
import { apiLyricsProvider, apiMusicProvider, apiPosterProvider } from './api';
import type { LyricsProvider, MusicProvider, PosterProvider } from './types';

const pickProvider = <T,>(env: string | undefined, mock: T, api: T) => (env === 'api' ? api : mock);

export const providers: { lyrics: LyricsProvider; music: MusicProvider; poster: PosterProvider } = {
  lyrics: pickProvider(process.env.NEXT_PUBLIC_LYRICS_PROVIDER, mockLyricsProvider, apiLyricsProvider),
  music: pickProvider(process.env.NEXT_PUBLIC_MUSIC_PROVIDER, mockMusicProvider, apiMusicProvider),
  poster: pickProvider(process.env.NEXT_PUBLIC_POSTER_PROVIDER, mockPosterProvider, apiPosterProvider),
};

export const isMockMode = providers.music.id === 'mock';
export type { LyricsProvider, MusicProvider, PosterProvider };
