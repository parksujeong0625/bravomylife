// 캔버스로 브로드웨이 스타일 포스터를 그리는 데모 디자이너.
// 사용자 사진을 골드 듀오톤으로 변환해 주인공 비주얼로 사용합니다.
import type { GenreId, Libretto, StageInput } from '@/lib/types';
import { dictionaries } from '@/lib/i18n';
import type { PosterProvider } from '../types';

const W = 1080;
const H = 1620;

const ACCENT: Record<GenreId, [number, number, number]> = {
  romance: [214, 140, 132],
  comedy: [232, 190, 90],
  drama: [196, 168, 120],
  fantasy: [150, 160, 220],
  broadway: [238, 90, 80],
  rock: [200, 70, 50],
};

export const mockPosterProvider: PosterProvider = {
  id: 'mock',
  async createPoster(input, libretto) {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d')!;
    await ensureFonts(libretto.title + input.heroName + libretto.tagline);

    ctx.fillStyle = '#0B0A09';
    ctx.fillRect(0, 0, W, H);

    const photoH = Math.round(H * 0.7);
    if (input.photo) await drawPhoto(ctx, input.photo, photoH, ACCENT[input.genre]);
    else drawSpotlightScene(ctx, photoH, ACCENT[input.genre]);

    // 사진 하단 페이드
    const fade = ctx.createLinearGradient(0, photoH * 0.5, 0, photoH + 40);
    fade.addColorStop(0, 'rgba(11,10,9,0)');
    fade.addColorStop(1, 'rgba(11,10,9,1)');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, W, photoH + 40);
    // 상단 비네팅
    const top = ctx.createLinearGradient(0, 0, 0, 260);
    top.addColorStop(0, 'rgba(11,10,9,.85)');
    top.addColorStop(1, 'rgba(11,10,9,0)');
    ctx.fillStyle = top;
    ctx.fillRect(0, 0, W, 260);

    drawFrame(ctx);
    drawTexts(ctx, input, libretto, await loadLogo());
    drawGrain(ctx);

    return await new Promise<Blob>((res) => canvas.toBlob((b) => res(b!), 'image/jpeg', 0.9));
  },
};

async function ensureFonts(sample: string) {
  if (typeof document === 'undefined' || !document.fonts) return;
  try {
    await Promise.all([
      document.fonts.load('700 100px "Noto Serif KR"', sample),
      document.fonts.load('400 40px "Noto Serif KR"', sample),
      document.fonts.load('700 100px "Noto Serif JP"', sample),
      document.fonts.load('italic 400 40px "Playfair Display"', 'A Musical'),
      document.fonts.load('700 40px "Playfair Display"', 'CASTY STAGE'),
    ]);
  } catch {}
}

function loadImage(blob: Blob) {
  return new Promise<HTMLImageElement>((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = URL.createObjectURL(blob);
  });
}

async function drawPhoto(ctx: CanvasRenderingContext2D, photo: Blob, h: number, accent: number[]) {
  const img = await loadImage(photo);
  // cover-fit, 얼굴이 상단 1/3에 오도록 약간 위쪽 기준
  const s = Math.max(W / img.width, h / img.height);
  const dw = img.width * s;
  const dh = img.height * s;
  const dx = (W - dw) / 2;
  const dy = Math.min(0, (h - dh) * 0.3);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, h);
  ctx.clip();
  ctx.drawImage(img, dx, dy, dw, dh);
  ctx.restore();
  URL.revokeObjectURL(img.src);

  // 골드 듀오톤: 휘도 → 블랙 · 앰버 · 아이보리 그라디언트
  const data = ctx.getImageData(0, 0, W, h);
  const d = data.data;
  const stops = [
    [8, 7, 6],
    [78, 16, 18],
    [accent[0] * 0.75, accent[1] * 0.7, accent[2] * 0.5],
    [246, 232, 196],
  ];
  for (let i = 0; i < d.length; i += 4) {
    let l = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
    l = Math.min(1, Math.max(0, (l - 0.5) * 1.25 + 0.5)); // 대비
    const p = l * 3;
    const k = Math.min(2, Math.floor(p));
    const f = p - k;
    const a = stops[k];
    const b = stops[k + 1];
    d[i] = a[0] + (b[0] - a[0]) * f;
    d[i + 1] = a[1] + (b[1] - a[1]) * f;
    d[i + 2] = a[2] + (b[2] - a[2]) * f;
  }
  ctx.putImageData(data, 0, 0);

  // 스포트라이트 광원
  const spot = ctx.createRadialGradient(W / 2, h * 0.35, 50, W / 2, h * 0.4, W * 0.85);
  spot.addColorStop(0, 'rgba(255,230,170,0.10)');
  spot.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, W, h);
}

export function drawSpotlightScene(ctx: CanvasRenderingContext2D, h: number, accent: number[]) {
  // 빛기둥
  ctx.save();
  const beam = ctx.createLinearGradient(0, 0, 0, h);
  beam.addColorStop(0, 'rgba(255,236,190,0.55)');
  beam.addColorStop(1, 'rgba(238,48,48,0.05)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 60, 0);
  ctx.lineTo(W / 2 + 60, 0);
  ctx.lineTo(W / 2 + 330, h * 0.9);
  ctx.lineTo(W / 2 - 330, h * 0.9);
  ctx.closePath();
  ctx.fill();
  // 무대 바닥 원
  const floor = ctx.createRadialGradient(W / 2, h * 0.9, 10, W / 2, h * 0.9, 360);
  floor.addColorStop(0, 'rgba(255,230,170,0.6)');
  floor.addColorStop(1, 'rgba(255,230,170,0)');
  ctx.fillStyle = floor;
  ctx.beginPath();
  ctx.ellipse(W / 2, h * 0.9, 360, 70, 0, 0, Math.PI * 2);
  ctx.fill();
  // 주인공 실루엣
  ctx.fillStyle = '#0B0A09';
  const cx = W / 2;
  const base = h * 0.9;
  ctx.beginPath();
  ctx.arc(cx, base - 420, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx - 70, base - 350);
  ctx.quadraticCurveTo(cx - 150, base - 330, cx - 230, base - 470); // 팔을 펼친 포즈
  ctx.lineTo(cx - 205, base - 488);
  ctx.quadraticCurveTo(cx - 130, base - 380, cx - 60, base - 365);
  ctx.lineTo(cx + 60, base - 365);
  ctx.quadraticCurveTo(cx + 130, base - 380, cx + 205, base - 488);
  ctx.lineTo(cx + 230, base - 470);
  ctx.quadraticCurveTo(cx + 150, base - 330, cx + 70, base - 350);
  ctx.lineTo(cx + 95, base - 10);
  ctx.lineTo(cx - 95, base - 10);
  ctx.closePath();
  ctx.fill();
  // 반짝이는 먼지
  for (let i = 0; i < 90; i++) {
    const x = W / 2 + (Math.random() - 0.5) * 520 * (i / 90 + 0.3);
    const y = Math.random() * h * 0.85;
    ctx.fillStyle = `rgba(${accent[0]},${accent[1]},${accent[2]},${Math.random() * 0.6})`;
    ctx.beginPath();
    ctx.arc(x, y, Math.random() * 2.4 + 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function goldGrad(ctx: CanvasRenderingContext2D, y0: number, y1: number) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, '#FFFFFF');
  g.addColorStop(0.6, '#FFF1F0');
  g.addColorStop(1, '#FFC9C4');
  return g;
}

function drawFrame(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.strokeStyle = 'rgba(238,48,48,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 36, W - 72, H - 72);
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = 'rgba(238,48,48,0.55)';
  ctx.strokeRect(50, 50, W - 100, H - 100);
  // 아르데코 코너 부채꼴
  const corners: [number, number, number][] = [
    [50, 50, 0],
    [W - 50, 50, Math.PI / 2],
    [W - 50, H - 50, Math.PI],
    [50, H - 50, (Math.PI * 3) / 2],
  ];
  for (const [x, y, r] of corners) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(r);
    ctx.strokeStyle = 'rgba(238,48,48,0.85)';
    ctx.lineWidth = 1.5;
    for (const rad of [26, 44, 62]) {
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0, Math.PI / 2);
      ctx.stroke();
    }
    for (let k = 1; k < 4; k++) {
      const a = (Math.PI / 2) * (k / 4);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 62, Math.sin(a) * 62);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

function spaced(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, spacing: number) {
  // letterSpacing 미지원 브라우저용 수동 자간
  const chars = [...text];
  const widths = chars.map((c) => ctx.measureText(c).width);
  const total = widths.reduce((a, b) => a + b, 0) + spacing * (chars.length - 1);
  let cx = x - total / 2;
  ctx.textAlign = 'left';
  chars.forEach((c, i) => {
    ctx.fillText(c, cx, y);
    cx += widths[i] + spacing;
  });
  ctx.textAlign = 'center';
}

function wrapTitle(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  if (ctx.measureText(text).width <= maxW) return [text];
  // 공백 기준 2줄 균형 분할
  const words = text.split(' ');
  if (words.length > 1) {
    let best: string[] = [text];
    let bestDiff = Infinity;
    for (let i = 1; i < words.length; i++) {
      const a = words.slice(0, i).join(' ');
      const b = words.slice(i).join(' ');
      const diff = Math.abs(ctx.measureText(a).width - ctx.measureText(b).width);
      if (diff < bestDiff) {
        bestDiff = diff;
        best = [a, b];
      }
    }
    return best;
  }
  const mid = Math.ceil(text.length / 2);
  return [text.slice(0, mid), text.slice(mid)];
}

function drawTexts(ctx: CanvasRenderingContext2D, input: StageInput, lib: Libretto, logo: HTMLImageElement | null) {
  const t = dictionaries[input.locale];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  // 상단: Casty 로고 + PRESENTS
  if (logo) {
    const lh = 64;
    const lw = (logo.width / logo.height) * lh;
    ctx.drawImage(logo, W / 2 - lw - 8, 72, lw, lh);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 24px "Playfair Display", serif';
    ctx.textAlign = 'left';
    spaced(ctx, 'PRESENTS', W / 2 + 8 + 80, 116, 6);
    ctx.textAlign = 'center';
  } else {
    ctx.fillStyle = '#EE3030';
    ctx.font = '700 26px "Playfair Display", serif';
    spaced(ctx, 'CASTY PRESENTS', W / 2, 120, 9);
  }
  ctx.fillStyle = 'rgba(245,238,220,0.75)';
  ctx.font = 'italic 400 26px "Playfair Display", serif';
  ctx.fillText(lib.subtitle, W / 2, 176);

  // 작품명 — 너비에 맞춰 자동 크기
  const serif = `"Noto Serif KR", "Noto Serif JP", "Playfair Display", serif`;
  let size = 132;
  let lines: string[] = [];
  for (; size >= 64; size -= 6) {
    ctx.font = `700 ${size}px ${serif}`;
    lines = wrapTitle(ctx, lib.title, W - 200);
    if (lines.every((l) => ctx.measureText(l).width <= W - 200)) break;
  }
  const lh = size * 1.12;
  const titleBottom = 1300;
  const y0 = titleBottom - (lines.length - 1) * lh;
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 24;
  lines.forEach((l, i) => {
    const y = y0 + i * lh;
    ctx.fillStyle = goldGrad(ctx, y - size, y);
    ctx.fillText(l, W / 2, y);
  });
  ctx.shadowBlur = 0;

  // 태그라인
  ctx.fillStyle = 'rgba(245,238,220,0.9)';
  ctx.font = `400 34px ${serif}`;
  ctx.fillText(lib.tagline, W / 2, titleBottom + 74);

  // 구분선 + 다이아몬드
  ctx.strokeStyle = 'rgba(238,48,48,0.7)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 220, titleBottom + 120);
  ctx.lineTo(W / 2 - 16, titleBottom + 120);
  ctx.moveTo(W / 2 + 16, titleBottom + 120);
  ctx.lineTo(W / 2 + 220, titleBottom + 120);
  ctx.stroke();
  ctx.fillStyle = '#EE3030';
  ctx.beginPath();
  ctx.moveTo(W / 2, titleBottom + 110);
  ctx.lineTo(W / 2 + 9, titleBottom + 120);
  ctx.lineTo(W / 2, titleBottom + 130);
  ctx.lineTo(W / 2 - 9, titleBottom + 120);
  ctx.closePath();
  ctx.fill();

  // 주연 크레딧
  ctx.fillStyle = '#F5EEDC';
  ctx.font = `700 38px ${serif}`;
  const name = input.heroName.trim() || '—';
  ctx.fillText(`${t.starring}  ${name}`, W / 2, titleBottom + 186);

  ctx.fillStyle = 'rgba(238,48,48,0.85)';
  ctx.font = '700 20px "Playfair Display", serif';
  const d = new Date();
  const date = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
  spaced(ctx, `MUSIC & LYRICS BY CASTY AI  ·  OPENING NIGHT ${date}`, W / 2, H - 92, 3);
}

function drawGrain(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.globalAlpha = 0.05;
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? '#fff' : '#000';
    ctx.fillRect(Math.random() * W, Math.random() * H, 1.5, 1.5);
  }
  ctx.restore();
}

let logoCache: Promise<HTMLImageElement | null> | null = null;
export function loadLogo(): Promise<HTMLImageElement | null> {
  return (logoCache ??= new Promise((res) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => res(null);
    img.src = 'brand/casty-logo.png';
  }));
}
