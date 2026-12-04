// 포스터 생성 — 이미지 모델(예: Replicate의 FLUX + 얼굴 보존 모델) 어댑터.
// 사용자 사진은 multipart의 'photo' 필드로 전달됩니다. 결과는 image/* 바이너리로 응답하세요.
import { NextResponse } from 'next/server';
import type { Libretto, StageInput } from '@/lib/types';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  const form = await req.formData();
  const input = JSON.parse(String(form.get('input'))) as Omit<StageInput, 'photo'>;
  const libretto = JSON.parse(String(form.get('libretto'))) as Libretto;
  const photo = form.get('photo') as File | null;

  const prompt = `Luxurious Broadway musical poster, black and gold art deco, spotlight, ${input.genre} mood,
the person from the reference photo as the lead, title text "${libretto.title}", tagline "${libretto.tagline}"`;

  // TODO: 이미지 생성 API 호출
  // const image = await imageClient.generate({ prompt, referenceImage: photo });
  // return new Response(image, { headers: { 'content-type': 'image/jpeg' } });
  void prompt;
  void photo;
  return NextResponse.json({ error: 'poster provider not configured' }, { status: 501 });
}
