// 서버 전용: ElevenLabs 키 찾기.
// 환경변수 이름을 소문자로 쓰거나 공백·오타가 섞여도 찾을 수 있도록 관대하게 탐색합니다.
// (값은 절대 응답·로그에 내보내지 않음)

const normalize = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

export function findElevenLabsKey(): { key: string | null; name: string | null } {
  const exact = process.env.ELEVENLABS_API_KEY?.trim();
  if (exact) return { key: exact, name: 'ELEVENLABS_API_KEY' };

  for (const [name, raw] of Object.entries(process.env)) {
    const value = raw?.trim().replace(/^["']|["']$/g, '');
    if (!value) continue;
    const n = normalize(name);
    const looksLikeName = n.includes('eleven') || n === 'xiapikey';
    if (looksLikeName && value.startsWith('sk_')) return { key: value, name };
  }
  // 이름은 엉뚱해도 값이 sk_ 로 시작하는 변수가 딱 하나면 그것을 사용
  const candidates = Object.entries(process.env).filter(([, v]) => v?.trim().startsWith('sk_') && v.trim().length > 30);
  if (candidates.length === 1) return { key: candidates[0][1]!.trim(), name: candidates[0][0] };
  return { key: null, name: null };
}

/** 진단용: 키 값은 숨기고 관련 있어 보이는 변수 이름만 */
export function diagnoseEnv() {
  const names = Object.keys(process.env).filter((n) => /eleven/i.test(n));
  const { key, name } = findElevenLabsKey();
  return {
    ready: !!key,
    usingVariable: name,
    keyLooksValid: key ? key.startsWith('sk_') && key.length > 30 : false,
    relatedVariables: names,
  };
}
