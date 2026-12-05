# CASTY STAGE — 관객에서 주인공으로

사진 한 장과 나의 이야기로 **작품명 · 가사 · 노래(반주+보컬) · 포스터**까지 만들어 주는 AI 뮤지컬 제작 모바일 웹 서비스입니다.
외부 API 없이도 전체 사용자 경험을 확인할 수 있는 프로토타입이며, 실제 AI API는 모듈 교체만으로 연결됩니다.

## 배포 (Render)

Build `npm install && npm run build` · Start `npm start` · Environment `ELEVENLABS_API_KEY`. Node 20.9 이상.

## 빠른 시작

```bash
npm install
cp .env.example .env.local   # 비워둬도 mock 모드로 동작
npm run dev                  # http://localhost:3000
```

- `npm run build` — Vercel 배포용 빌드 (API 라우트 포함)
- `npm run build:static` — API 없이 `out/`에 순수 정적 프로토타입 생성

## 사용자 흐름

홈 → ACT 1 사진 업로드 → ACT 2 주인공 이름·주제·스토리 → ACT 3 장르(6)·보컬(3) → 제작 연출(가사 → 작곡 → 보컬 → 포스터) → 커튼 오프닝 → 포스터/가사 탭 + 플레이어(가사 실시간 하이라이트, 줄 탭하면 해당 위치 재생) → 저장 · 공유 · 다시 만들기 → 내 작품

## 구조

```
app/
  page.tsx, layout.tsx, globals.css
  api/lyrics/route.ts     # Anthropic Messages API 예시 구현 (키만 넣으면 동작)
  api/music/route.ts      # 작곡+보컬 job 어댑터 (Suno/Udio/ElevenLabs 등 TODO)
  api/poster/route.ts     # 이미지 생성 어댑터 (사진 참조형 모델 TODO)
components/
  StageApp.tsx            # 화면 상태 머신
  ui.tsx                  # 버튼·헤더·아이콘·무대 일러스트
  screens/                # Home, PhotoStep, StoryStep, CastStep, Generating, Result, Library
lib/
  types.ts                # 도메인 계약 (StageInput, Libretto, Song, Production)
  pipeline.ts             # 가사 → 노래 → 포스터 오케스트레이션
  providers/
    types.ts              # LyricsProvider / MusicProvider / PosterProvider 인터페이스
    index.ts              # 환경변수로 mock ↔ api 전환
    lyrics/  music/  poster/   # mock 구현
    api.ts                # 서버 라우트를 호출하는 실제 구현
  audio/engine.ts         # Web Audio 장르별 편곡 + 포먼트 보컬 합성 → WAV
  storage/                # IndexedDB(기본) / Supabase 저장소
  i18n/                   # ko(기본) · en · ja 사전
supabase/schema.sql       # 테이블 + RLS 정책
```

## 실제 AI 연동하기

| 기능 | 환경변수 | 할 일 |
|---|---|---|
| 작품명·가사 | `NEXT_PUBLIC_LYRICS_PROVIDER=api`, `ANTHROPIC_API_KEY` | 바로 동작 (`app/api/lyrics`) |
| 작곡·보컬 | `ELEVENLABS_API_KEY` (서버) | ElevenLabs Music API 연동 완료 (`app/api/music`). 서버에 키가 있으면 자동으로 사람 보컬 사용, 없으면 데모 사운드. 홈 화면에 연결 상태 표시. `/api/music` 를 열면 진단 정보(키 값 제외) 확인 |
| 포스터 | `NEXT_PUBLIC_POSTER_PROVIDER=api` + 서비스 키 | `app/api/poster`의 TODO 채우기. 이미지 바이너리 응답 |

세 기능은 각각 따로 전환할 수 있습니다. 예를 들어 가사만 실제 LLM으로, 음악은 mock으로 두는 것도 가능합니다.

## 배우 연출 (fal.ai)

서버에 `FAL_KEY`가 있고 사진을 올리면: 사진 → 장르별 뮤지컬 의상을 입은 무대 사진(`fal-ai/nano-banana-2/edit`, 포스터·배경에도 사용) → 첫 후렴(최대 20초)을 부르는 립싱크 영상(`fal-ai/kling-video/ai-avatar/v2/standard`)을 만들어 뮤직비디오 후렴 구간에 넣습니다. 작품 하나당 대략 1.2~1.5달러. 실패해도 작품은 기존 연출로 완성됩니다. 모델은 `FAL_PORTRAIT_MODEL`, `FAL_LIPSYNC_MODEL`로 교체 가능.

## 뮤직비디오

결과 화면의 첫 탭. 노래에 맞춰 9:16 세로 영상이 실시간 상영됩니다(커튼 오프닝 → 타이틀 → 사진 + 서치라이트 + 노래방식 가사 → 포스터 커튼콜). `영상 파일로 만들기`는 캔버스와 오디오를 MediaRecorder로 녹화해 MP4(지원 브라우저) 또는 WebM으로 저장·공유합니다. 렌더러는 `lib/video/renderer.ts`. 이후 사진 속 인물이 실제로 노래하는 AI 립싱크 영상으로 바꾸려면 같은 탭에서 생성된 영상 파일을 재생하도록 교체하면 됩니다.

## 갤러리 · 공유 링크 (Supabase)

"지금 공연 중인 뮤지컬" 갤러리와 작품별 공유 링크(`/?show=<id>`). 서버 라우트(`app/api/shows`)가 Supabase를 사용하고, 키는 서버에만 둡니다.

1. Supabase 프로젝트 생성 → SQL Editor에 `supabase/schema.sql` 붙여넣고 Run
2. Render Environment: `SUPABASE_URL`(Project URL), `SUPABASE_SERVICE_ROLE_KEY`(service_role 또는 secret 키)
3. Storage 버킷 `shows`는 첫 업로드 때 자동 생성(공개)
4. 부적절한 작품은 Table Editor에서 `hidden`을 true로

"내 작품"은 기기(IndexedDB)에 저장되고, 사용자가 "갤러리에 올리기"를 누른 작품만 공개됩니다.

## 언어 추가

`lib/i18n/ko.ts`의 키 구조대로 사전을 만들고 `lib/i18n/index.tsx`에 등록, 가사 템플릿은 `lib/providers/lyrics/templates.ts`에 추가합니다.

## 알아둘 점

- mock 노래는 브라우저에서 합성하는 데모 사운드입니다(실제 사람 목소리 아님). 장르별 템포·조성·편곡과 남/여/듀엣 음역은 반영됩니다.
- 카카오톡 공유는 Kakao JS SDK 앱 키가 필요해 `lib/share.ts`에 연동 지점만 표시해 두었습니다.
- 로그인(Supabase Auth)은 아직 없으며, RLS는 `user_id`가 비어 있는 작품의 생성을 허용합니다.
