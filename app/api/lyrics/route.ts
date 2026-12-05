// 작품명·가사 생성 — Anthropic Messages API 예시 구현.
// NEXT_PUBLIC_LYRICS_PROVIDER=api 와 ANTHROPIC_API_KEY 를 설정하면 활성화됩니다.
import { NextResponse } from 'next/server';
import type { Libretto, StageInput } from '@/lib/types';

export const runtime = 'nodejs';

const SYSTEM = `You are a Broadway librettist. Write an original short musical number about the user's life.
Return ONLY JSON matching:
{"title":string,"subtitle":string,"tagline":string,
 "sections":[{"type":"verse"|"prechorus"|"chorus"|"bridge"|"finale","label":string,
   "lines":[{"id":string,"text":string,"singer":"A"|"B"|"AB"}]}]}
Rules: a ~30-second number with 2 sections: verse (2 lines), then chorus (4 lines, the title hook).
Lines are singable, 8–16 syllables. Write in the requested locale. For non-duet use singer "A" only.`;

export async function POST(req: Request) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return NextResponse.json({ error: 'ANTHROPIC_API_KEY not set' }, { status: 501 });

  const form = await req.formData();
  const input = JSON.parse(String(form.get('input'))) as Omit<StageInput, 'photo'>;

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({
      model: 'claude-sonnet-5-5',
      max_tokens: 2000,
      system: SYSTEM,
      messages: [{ role: 'user', content: JSON.stringify(input) }],
    }),
  });
  if (!res.ok) return NextResponse.json({ error: await res.text() }, { status: 502 });
  const data = await res.json();
  const text: string = data.content?.[0]?.text ?? '{}';
  const libretto = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)) as Libretto;
  return NextResponse.json(libretto);
}
