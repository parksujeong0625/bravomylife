import { renderMusical } from '@/lib/audio/engine';
import type { MusicProvider } from '../types';

/** 외부 API 없이 브라우저에서 반주+보컬을 합성하는 데모 작곡가 */
export const mockMusicProvider: MusicProvider = {
  id: 'mock',
  async createSong(input, libretto, onProgress) {
    const r = await renderMusical({ genre: input.genre, vocal: input.vocal, libretto, onProgress });
    return { audio: r.wav, duration: r.duration, timings: r.timings, bpm: r.bpm, key: r.key, provider: 'mock' };
  },
};
