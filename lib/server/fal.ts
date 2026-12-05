// 서버 전용: fal.ai 클라이언트 (배우 이미지·립싱크 영상). 키 이름 대소문자가 달라도 찾음.
import { createFalClient } from '@fal-ai/client';

export function findFalKey(): string | null {
  const exact = process.env.FAL_KEY?.trim();
  if (exact) return exact;
  for (const [name, raw] of Object.entries(process.env)) {
    if (/^fal(_api)?_?key$/i.test(name.trim()) && raw?.trim()) return raw.trim();
  }
  return null;
}

export function falClient() {
  const key = findFalKey();
  if (!key) return null;
  return createFalClient({ credentials: key });
}

// 모델은 환경변수로 교체 가능
export const PORTRAIT_MODEL = process.env.FAL_PORTRAIT_MODEL || 'fal-ai/nano-banana-2/edit';
export const LIPSYNC_MODEL = process.env.FAL_LIPSYNC_MODEL || 'fal-ai/kling-video/ai-avatar/v2/standard';
