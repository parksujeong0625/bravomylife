import type { Libretto, LyricLine, LyricSection, StageInput } from '@/lib/types';
import { dictionaries } from '@/lib/i18n';
import { hashString, mulberry32, pick } from '@/lib/random';
import type { LyricsProvider } from '../types';
import { BANKS } from './templates';

// ── 한국어 조사 처리 ─────────────────────────────
const hasBatchim = (word: string) => {
  const ch = word.trim().slice(-1);
  const code = ch.charCodeAt(0);
  if (code < 0xac00 || code > 0xd7a3) return false;
  return (code - 0xac00) % 28 !== 0;
};
const JOSA: Record<string, [string, string]> = {
  은: ['은', '는'],
  이: ['이', '가'],
  을: ['을', '를'],
  과: ['과', '와'],
  아: ['아', '야'],
};
const withJosa = (word: string, j: string) => {
  const pair = JOSA[j];
  if (!pair) return word;
  // 호격 '아/야'는 받침 없는 이름이면 '야'
  return word + (hasBatchim(word) ? pair[0] : pair[1]);
};

// ── 스토리에서 키워드 추출 (간단한 휴리스틱) ─────────
const KO_PARTICLES = /(에서|에게|한테|으로|까지|부터|처럼|보다|이랑|은|는|이|가|을|를|에|의|도|로|와|과|만)$/;
const STOP = new Set(['그리고', '하지만', '그래서', '정말', '너무', '그때', '지금', '나는', '내가', '우리', '그냥', '항상', '아직', '이제', 'the', 'and', 'that', 'with', 'when', 'have', 'this', 'from', 'was', 'were', 'something', 'still', 'said', 'remember', 'after', 'before', 'about', 'there', 'their', 'would', 'could', 'every', 'first', 'thirty', 'opened', 'quit', 'tiny']);

export function extractKeywords(story: string, max = 2): string[] {
  const words = story
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .map((w) => w.replace(KO_PARTICLES, ''))
    .filter((w) => w.length >= 2 && w.length <= 10 && !STOP.has(w.toLowerCase()))
    // 동사·형용사 활용형 대략 제외
    .filter((w) => !/(다|요|고|서|며|면|지|니|던|었|았|게|죠|네)$/.test(w))
    // 관형형(ㄴ/ㄹ 받침: 따뜻한, 건넨, 갈) 제외
    .filter((w) => {
      const c = w.charCodeAt(w.length - 1) - 0xac00;
      if (c < 0 || c > 11171) return true;
      const jong = c % 28;
      return jong !== 4 && jong !== 8;
    });
  const scored = Array.from(new Set(words)).sort((a, b) => b.length - a.length);
  return scored.slice(0, max);
}

const clip = (s: string, n: number) => {
  if (s.length <= n) return s;
  const cut = s.slice(0, n);
  const sp = cut.lastIndexOf(' ');
  return (sp > n / 2 ? cut.slice(0, sp) : cut).trim();
};

function fill(tpl: string, vars: Record<string, string>) {
  return tpl.replace(/\{(\w+)(?:\|(\S))?\}/g, (_, key: string, josa?: string) => {
    const v = vars[key] ?? '';
    return josa ? withJosa(v, josa) : v;
  });
}

export const mockLyricsProvider: LyricsProvider = {
  id: 'mock',
  async generate(input: StageInput): Promise<Libretto> {
    const bank = BANKS[input.locale];
    const g = bank.genres[input.genre];
    const rng = mulberry32(hashString(input.heroName + input.theme + input.story + input.genre));
    const kws = extractKeywords(input.story);
    const fb = [...bank.fallbackKeywords].sort(() => rng() - 0.5);
    const vars: Record<string, string> = {
      name: input.heroName.trim() || (input.locale === 'ko' ? '나' : input.locale === 'ja' ? 'わたし' : 'Me'),
      theme: clip(input.theme.trim() || bank.fallbackKeywords[0], 24),
      k1: kws[0] ?? fb[0],
      k2: kws[1] ?? fb[1],
      place: g.place,
      image: g.image,
      mood: g.mood,
      mood2: g.mood2,
      signature: g.signature,
    };

    const duet = input.vocal === 'duet';
    let n = 0;
    const mk = (texts: string[][], singers: LyricLine['singer'][]): LyricLine[] =>
      texts.map((variants, i) => ({
        id: `l${n++}`,
        text: fill(pick(rng, variants), vars),
        singer: duet ? singers[i] ?? 'AB' : 'A',
      }));

    const labels = dictionaries[input.locale].sectionLabels;
    const chorusLines = mk(bank.chorus, ['A', 'B', 'AB', 'AB']);
    const sections: LyricSection[] = [
      { type: 'verse', label: labels.verse, lines: mk(bank.verse1, ['A', 'A', 'A', 'A']) },
      { type: 'chorus', label: labels.chorus, lines: chorusLines },
      { type: 'verse', label: dictionaries[input.locale].verse2, lines: mk(bank.verse2, ['B', 'B', 'B', 'B']) },
      // 후렴 반복: 같은 가사, 새 id
      { type: 'chorus', label: labels.chorus, lines: chorusLines.map((l) => ({ ...l, id: `l${n++}` })) },
      { type: 'finale', label: labels.finale, lines: mk(bank.finale, ['AB', 'AB']) },
    ];

    // 실제 API처럼 약간의 지연
    await new Promise((r) => setTimeout(r, 900));

    return {
      title: fill(pick(rng, g.titles), vars),
      subtitle: `${g.englishGenre} · ${new Date().getFullYear()}`,
      tagline: g.tagline,
      sections,
    };
  },
};
