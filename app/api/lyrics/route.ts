// 작품명·가사 생성 — fal.ai any-llm(기본 Claude Haiku)으로 사용자의 이야기에 맞춘 진짜 창작.
// 키: FAL_KEY (배우 기능과 같은 키). 모델은 FAL_LYRICS_MODEL 로 교체 가능.
import type { GenreId, Libretto, StageInput } from '@/lib/types';
import { falClient } from '@/lib/server/fal';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const MODEL = process.env.FAL_LYRICS_MODEL || 'anthropic/claude-haiku-5.5';
const LANG: Record<StageInput['locale'], string> = { ko: 'Korean', en: 'English', ja: 'Japanese' };

const GENRE_VOICE: Record<GenreId, string> = {
  romance: 'romantic waltz — tender, intimate, a confession hidden in small details',
  comedy: 'comic patter song — witty wordplay, self-deprecating humor, a punchline in the last line',
  drama: 'power ballad — raw honesty, one devastatingly specific image, a quiet turn to hope',
  fantasy: 'fantasy number — everyday objects become magical, surreal but warm metaphors',
  broadway: 'Broadway showstopper — bold, cheeky, big "I want" energy, a catchy repeated hook',
  rock: 'rock anthem — defiant, punchy short lines, rebellion against something concrete',
  hiphop: 'hip-hop musical number (Hamilton-style) — internal rhymes, rhythm, confident flow',
  jazz: 'jazz club number — smoky, playful, late-night city images, swing phrasing',
  kpop: 'K-pop idol stage number — catchy English/Korean hook words, sparkling energy, dance-break feel',
  fairytale: "storybook family musical — innocent, whimsical, like a children's picture book",
  trot: 'Korean trot — nostalgic, humorous yet heartfelt, playful exaggeration, catchy refrain',
  latin: 'Latin musical number — sunny, passionate, rhythmic, dancing in the street',
};

const SYSTEM = `You are an award-winning musical theatre lyricist. You write ORIGINAL, SURPRISING lyrics for a short musical number about a real person's life.

Return ONLY JSON (no markdown):
{"title":string,"subtitle":string,"tagline":string,
 "sections":[{"type":"verse"|"chorus","label":string,"lines":[{"id":string,"text":string,"singer":"A"|"B"|"AB"}]}]}

Structure: exactly 2 sections — verse (2 lines) then chorus (4 lines). About 30 seconds total.

Craft rules (most important):
- Build everything from the CONCRETE details in the person's story: names, places, objects, times, sensory details. If the story is short, invent one vivid, specific scene that fits the theme.
- Each line must contain a concrete image or action, not an abstract feeling.
- BANNED clichés (never use these words or ideas): 꿈, 별, 빛, 날개, 무대 위, 주인공, 기적, 희망의 노래, 다시 일어나, 포기하지 않아, 반짝, 영원히, 하늘을 날아, dream, star, shine, fly, wings, miracle, never give up, spotlight.
- The title must be intriguing and specific (like a real musical title), not generic. Avoid "~의 노래", "~의 꿈", "새로운 시작". It can be a quirky object, a place, a time, or a line of dialogue.
- The chorus has a memorable hook that repeats or echoes the title.
- Use the person's name at most once.
- Lines are singable: 7–14 syllables in Korean/Japanese, 6–10 words in English. Natural spoken language, no translationese.
- subtitle: "A <Genre> Musical" style English line. tagline: one witty poster copy line in the requested language.
- Duet: assign singer "A" (first voice), "B" (second voice), "AB" (together), make them talk to each other. Non-duet: singer "A" only.
- Write in the requested language. ids: "v1","v2","c1".."c4". labels: localized section names (e.g. Korean "1절", "코러스").`;

function userPrompt(input: Omit<StageInput, 'photo'>) {
  return [
    `Language: ${LANG[input.locale]}`,
    `Genre & tone: ${GENRE_VOICE[input.genre] ?? input.genre}`,
    `Vocal: ${input.vocal}`,
    `Hero's name: ${input.heroName}`,
    `Theme: ${input.theme}`,
    `Their story: ${input.story?.trim() || '(not given — invent a specific, fresh scene that fits the theme)'}`,
    `Variation seed: ${Math.random().toString(36).slice(2, 8)} (make this one different from the obvious take)`,
  ].join('\n');
}

export async function GET() {
  return Response.json({ ready: !!falClient(), model: MODEL }, { headers: { 'cache-control': 'no-store' } });
}

export async function POST(req: Request) {
  const fal = falClient();
  if (!fal) return Response.json({ error: 'FAL_KEY not set' }, { status: 501 });
  const form = await req.formData();
  const input = JSON.parse(String(form.get('input'))) as Omit<StageInput, 'photo'>;
  let lastErr = '';
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await fal.subscribe('fal-ai/any-llm', {
        input: { model: MODEL, system_prompt: SYSTEM, prompt: userPrompt(input), temperature: 1, max_tokens: 1200 },
      });
      const text = (r.data as { output?: string }).output ?? '';
      const lib = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)) as Libretto;
      if (!lib.title || !lib.sections?.length) throw new Error('bad shape');
      // 형식 정리: id 고유화, 듀엣 아니면 A로
      lib.sections = lib.sections.slice(0, 3).map((s, si) => ({
        ...s,
        type: s.type === 'chorus' ? 'chorus' : si === 0 ? 'verse' : s.type,
        lines: s.lines.slice(0, 6).map((l, li) => ({ ...l, id: `${si}-${li}`, singer: input.vocal === 'duet' ? l.singer || 'A' : 'A', text: String(l.text).trim() })),
      }));
      return Response.json(lib);
    } catch (e) {
      lastErr = (e as Error).message;
    }
  }
  return Response.json({ error: `lyrics: ${lastErr}` }, { status: 502 });
}
