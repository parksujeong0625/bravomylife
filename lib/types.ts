// CASTY STAGE — 도메인 타입. 모든 프로바이더/저장소가 이 계약을 공유합니다.

export type Locale = 'ko' | 'en' | 'ja';

export type GenreId = 'romance' | 'comedy' | 'drama' | 'fantasy' | 'broadway' | 'rock' | 'hiphop' | 'jazz' | 'kpop' | 'fairytale' | 'trot' | 'latin';
export type VocalId = 'male' | 'female' | 'duet';

/** 사용자가 입력한 제작 요청 */
export interface StageInput {
  locale: Locale;
  heroName: string; // 주인공 이름
  theme: string; // 뮤지컬 주제
  story: string; // 개인 스토리
  genre: GenreId;
  vocal: VocalId;
  photo?: Blob | null; // 원본 사진 (선택)
}

/** 가사 한 줄. singer: A=1번 보컬, B=2번 보컬(듀엣), AB=함께 */
export interface LyricLine {
  id: string;
  text: string;
  singer: 'A' | 'B' | 'AB';
}

export type SectionType = 'verse' | 'prechorus' | 'chorus' | 'bridge' | 'finale';

export interface LyricSection {
  type: SectionType;
  label: string;
  lines: LyricLine[];
}

/** 가사 생성 결과 */
export interface Libretto {
  title: string;
  subtitle: string; // 영문/부제
  tagline: string; // 포스터 카피
  sections: LyricSection[];
}

/** 노래 한 줄의 재생 구간(초) — 가사 하이라이트에 사용 */
export interface LineTiming {
  lineId: string;
  start: number;
  end: number;
}

/** 작곡+보컬 결과 */
export interface Song {
  audio: Blob; // audio/wav, audio/mpeg 등
  duration: number;
  timings: LineTiming[];
  bpm: number;
  key: string;
  provider?: 'mock' | 'api'; // 어떤 엔진으로 만들었는지 (화면 안내용)
}

/** 뮤직비디오 속 영상 장면: 노래의 start~end 동안 화면을 채움 */
export interface VideoClip {
  start: number;
  end: number;
  video: Blob;
  role?: 'me' | 'partner' | 'duo';
}

/** 저장되는 하나의 작품 */
export interface Production {
  id: string;
  createdAt: string;
  input: Omit<StageInput, 'photo'>;
  libretto: Libretto;
  song: Omit<Song, 'audio'>;
  audio: Blob;
  poster: Blob;
  photo?: Blob; // 뮤직비디오용 사진 (최대 1080px로 축소)
  actorPortrait?: Blob; // AI가 만든 '무대 의상 입은 나'
  actorVideo?: Blob; // 후렴을 부르는 립싱크 영상
  actorClip?: { start: number; end: number }; // actorVideo가 노래의 어느 구간인지
  actorError?: string;
  /** 프리미엄 뮤직비디오: 소절별 장면 영상들 + 상대역 */
  clips?: VideoClip[];
  partnerPortrait?: Blob;
  premium?: boolean;
  photoThumb?: string; // 작은 dataURL (목록 썸네일용)
  /** Supabase 등 원격 저장 시 공개 URL */
  remote?: { audioUrl?: string; posterUrl?: string; shareUrl?: string };
  /** 갤러리에 올린 경우 */
  published?: { id: string; url: string };
  /** 갤러리/공유 링크로 연 다른 사람의 작품 */
  fromGallery?: boolean;
  likes?: number;
}

export type PipelineStage = 'lyrics' | 'music' | 'vocal' | 'actor' | 'actorVideo' | 'partner' | 'scenes' | 'poster' | 'done';
export type ProgressFn = (stage: PipelineStage, ratio: number) => void;

/** 작품의 영상 장면 목록 (예전 방식의 후렴 립싱크 1개도 포함) */
export function videoClips(p: Pick<Production, 'clips' | 'actorVideo' | 'actorClip'>): VideoClip[] {
  if (p.clips?.length) return p.clips;
  return p.actorVideo && p.actorClip ? [{ ...p.actorClip, video: p.actorVideo, role: 'me' }] : [];
}
