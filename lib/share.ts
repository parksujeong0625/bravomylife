// 저장·공유 유틸. 브라우저/샌드박스에서 막힌 기능은 false를 돌려 UI가 안내하도록.
export function downloadBlob(blob: Blob, filename: string): boolean {
  try {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    // iOS 사파리는 다운로드 확인창을 띄우므로 URL을 넉넉히 유지
    setTimeout(() => URL.revokeObjectURL(a.href), 120_000);
    return !isSandboxed();
  } catch {
    return false;
  }
}

export async function nativeShare(data: { title: string; text: string; url?: string; files?: File[] }): Promise<boolean> {
  try {
    if (!navigator.share) return false;
    // 파일 공유가 안 되면 링크만 보내지 않고 실패로 돌려 UI가 저장으로 대체하게 함
    if (data.files?.length && !navigator.canShare?.({ files: data.files })) return false;
    await navigator.share(data);
    return true;
  } catch (e) {
    return (e as Error)?.name === 'AbortError';
  }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export const snsLinks = (url: string, text: string) => ({
  x: `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`,
  facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
  line: `https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(url)}`,
  // 카카오톡: Kakao JS SDK(Kakao.Share.sendDefault) 연동 지점 — 앱 키 발급 후 components/ShareSheet 에서 호출
});

function isSandboxed() {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export const safeFilename = (s: string) => s.replace(/[\\/:*?"<>|#&']/g, '').trim().slice(0, 40) || 'casty-stage';
