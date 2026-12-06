// 작곡 + 보컬 생성 — ElevenLabs Music API (POST /v1/music) 연동.
// .env: ELEVENLABS_API_KEY=...  /  NEXT_PUBLIC_MUSIC_PROVIDER=api
// 응답: 오디오 바이너리(mp3). 가사 타이밍은 클라이언트에서 곡 길이에 맞춰 추정합니다.
import type { Libretto, StageInput } from '@/lib/types';
import { diagnoseEnv, findElevenLabsKey } from '@/lib/server/elevenlabs-key';
import { consumeCredit, requireCredit } from '@/lib/server/auth';

export const runtime = 'nodejs';
// 곡 생성에 30초~2분 걸릴 수 있어 함수 실행 시간을 늘립니다 (Vercel 플랜 한도 내에서 적용).
export const maxDuration = 300;

const STYLE: Record<StageInput['genre'], string> = {
  romance: 'romantic Broadway musical waltz in 3/4, lush strings, piano, tender and soaring',
  comedy: 'upbeat comedic Broadway showtune, bouncy swing, clarinet, brushed drums, playful',
  drama: 'emotional Broadway power ballad, piano intro, building orchestra, goosebumps climax',
  fantasy: 'magical orchestral fantasy musical number, celesta, harp, choir, wonder',
  broadway: 'big brassy Broadway showstopper, tap-dance rhythm, big band brass, theatrical finale',
  rock: 'rock musical anthem, distorted electric guitars, driving drums, powerful belting',
  hiphop: 'hip-hop musical number like Hamilton, boom-bap beat, rhythmic rap verses, sung melodic chorus',
  jazz: 'swinging jazz musical number, big band, walking bass, muted trumpet, finger snaps',
  kpop: 'K-pop idol musical number, catchy synth-pop hook, punchy dance beat, bright vocals',
  fairytale: 'whimsical storybook family musical, glockenspiel, pizzicato strings, light woodwinds, gentle and magical',
  trot: 'Korean trot, upbeat ppongjjak rhythm, accordion and brass, playful vibrato vocals, nostalgic',
  latin: 'Latin musical number, salsa rhythm, congas, piano montuno, brass stabs, passionate',
};

const VOCAL: Record<StageInput['vocal'], string> = {
  male: 'solo male musical theatre vocalist, warm baritone, clear diction',
  female: 'solo female musical theatre vocalist, bright soprano belt, clear diction',
  duet: 'male and female musical theatre duet, trading lines and harmonizing on the chorus',
};

const LANG: Record<StageInput['locale'], string> = { ko: 'Korean', en: 'English', ja: 'Japanese' };

const TAG: Record<string, string> = { verse: 'Verse', prechorus: 'Pre-Chorus', chorus: 'Chorus', bridge: 'Bridge', finale: 'Finale' };

function buildPrompt(input: Omit<StageInput, 'photo'>, lib: Libretto) {
  const singer = (s: string) => (input.vocal !== 'duet' ? '' : s === 'A' ? '{male} ' : s === 'B' ? '{female} ' : '{both} ');
  const lyrics = lib.sections
    .map((s) => `[${TAG[s.type] ?? s.type}]\n${s.lines.map((l) => singer(l.singer) + l.text).join('\n')}`)
    .join('\n\n');
  return [
    `An original musical theatre song titled "${lib.title}".`,
    `Style: ${STYLE[input.genre]}.`,
    `Vocals: ${VOCAL[input.vocal]}, singing in ${LANG[input.locale]}.`,
    'A complete short musical number of about 30 seconds with lead vocals singing from the first second. Sing every lyric line below exactly once in order (not instrumental), end with a big final note.',
    '',
    'Lyrics:',
    lyrics,
  ]
    .join('\n')
    .slice(0, 4000);
}

/** 서버에 키가 있는지 알려줌 — 클라이언트가 실제 API를 쓸지 런타임에 결정 */
export const dynamic = 'force-dynamic';

export async function GET() {
  return Response.json(diagnoseEnv(), { headers: { 'cache-control': 'no-store' } });
}

export async function POST(req: Request) {
  const { key } = findElevenLabsKey();
  if (!key) return Response.json({ error: 'ELEVENLABS_API_KEY not set' }, { status: 501 });

  // 로그인·크레딧 확인 (REQUIRE_LOGIN=on 일 때)
  const gate = await requireCredit(req);
  if (gate instanceof Response) return gate;

  const form = await req.formData();
  const input = JSON.parse(String(form.get('input'))) as Omit<StageInput, 'photo'>;
  const libretto = JSON.parse(String(form.get('libretto'))) as Libretto;

  const model = process.env.ELEVENLABS_MUSIC_MODEL || 'music_v2_5';
  const plan = buildPlan(input, libretto);
  const call = (body: object) =>
    fetch('https://api.elevenlabs.io/v1/music?output_format=mp3_44100_128', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'xi-api-key': key },
      body: JSON.stringify(body),
    });

  let res: Response;
  let usedPlan = true;
  let planError = '';
  try {
    // 1순위: 구간별 계획 — 인트로 없이 첫 소절부터 바로 노래 (v2 이상은 구간 길이를 지킴)
    res = await call({ model_id: model, composition_plan: plan.composition_plan });
    if (!res.ok && res.status !== 401 && res.status !== 402 && res.status !== 429) {
      // 계획 형식이 거부되면 프롬프트 방식으로 재시도 (거부 이유는 헤더로 전달해 진단)
      planError = `${res.status} ${(await res.text()).slice(0, 300)}`;
      console.error('composition_plan rejected:', planError);
      usedPlan = false;
      res = await call({ model_id: model, prompt: buildPrompt(input, libretto), music_length_ms: plan.totalMs, force_instrumental: false });
    }
  } catch (e) {
    return Response.json({ code: 'network', error: `ElevenLabs 서버에 연결하지 못했어요 (${(e as Error).message})` }, { status: 502 });
  }

  if (!res.ok) {
    // 저작권 등으로 거부되면 bad_prompt 오류와 대체 제안이 함께 옴
    const detail = await res.text();
    return Response.json({ code: `elevenlabs_${res.status}`, error: detail.slice(0, 600) }, { status: res.status });
  }
  // 노래가 만들어진 뒤에만 크레딧 차감 (실패하면 차감 안 함)
  const audio = await res.arrayBuffer();
  if (gate) await consumeCredit(gate.user.id, gate.profile.credits, gate.profile.admin);
  return new Response(audio, {
    headers: {
      'content-type': res.headers.get('content-type') ?? 'audio/mpeg',
      'x-song-id': res.headers.get('song-id') ?? '',
      // 클라이언트가 가사 타이밍을 정확히 계산하도록 구간 길이 전달
      'x-sections': usedPlan ? JSON.stringify(plan.sectionMs) : '',
      'x-plan-error': encodeURIComponent(planError),
    },
  });
}

/** 인트로 없는 구간 계획: 1절 → 후렴(마지막 음 길게) */
function buildPlan(input: Omit<StageInput, 'photo'>, lib: Libretto) {
  const style = STYLE[input.genre];
  const vocal = VOCAL[input.vocal];
  const perLine = (type: string) => (type === 'chorus' || type === 'finale' ? 4500 : 4200);
  const sectionMs = lib.sections.map((s, i) => {
    const base = s.lines.length * perLine(s.type);
    const last = i === lib.sections.length - 1 ? 1500 : 0; // 마지막 구간은 끝음 여유
    return Math.max(3000, Math.min(60000, base + last));
  });
  // 가사 안 지시는 중괄호 {…} (ElevenLabs 형식). 괄호()는 가사로 불릴 수 있어 쓰지 않음
  const singer = (s: string) => (input.vocal !== 'duet' ? '' : s === 'A' ? '{male voice} ' : s === 'B' ? '{female voice} ' : '{both together} ');
  const lead = input.vocal === 'male' ? '{male lead vocal sings every line}' : input.vocal === 'female' ? '{female lead vocal sings every line}' : '{duet vocals sing every line}';
  return {
    sectionMs,
    totalMs: sectionMs.reduce((a, b) => a + b, 0),
    // music_v2 / v2_5 형식: 구간(chunk) 목록 — 첫 chunk가 바로 가사로 시작해 전주가 없음
    composition_plan: {
      chunks: lib.sections.map((s, i) => ({
        text: `[${TAG[s.type] ?? s.type}]\n${lead}\n` + s.lines.map((l) => singer(l.singer) + l.text).join('\n'),
        duration_ms: sectionMs[i],
        positive_styles: [
          style,
          vocal,
          `sung in ${LANG[input.locale]}`,
          'musical theatre',
          'lead vocals clearly singing the lyrics',
          ...(i === 0 ? ['vocals start on the very first beat, no intro'] : []),
          ...(s.type === 'chorus' ? ['big emotional chorus'] : []),
          ...(i === lib.sections.length - 1 ? ['ends on a long powerful final note'] : []),
        ],
        negative_styles: ['instrumental', 'instrumental intro', 'long intro', 'no vocals', 'humming only', 'spoken word'],
      })),
    },
  };
}
