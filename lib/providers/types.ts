// 외부 AI 연동 지점. 각 인터페이스를 구현한 모듈만 갈아끼우면 됩니다.
import type { Libretto, Song, StageInput } from '@/lib/types';

/** 작품명·가사 생성 (예: Claude, GPT) */
export interface LyricsProvider {
  id: string;
  generate(input: StageInput): Promise<Libretto>;
}

/** 작곡 + 보컬 생성 (예: Suno, Udio, ElevenLabs Music). onProgress: 0~1 */
export interface MusicProvider {
  id: string;
  createSong(input: StageInput, libretto: Libretto, onProgress?: (r: number) => void): Promise<Song>;
}

/** 포스터 생성 (예: 이미지 모델 + 얼굴 합성). PNG/JPEG Blob 반환 */
export interface PosterProvider {
  id: string;
  createPoster(input: StageInput, libretto: Libretto): Promise<Blob>;
}
