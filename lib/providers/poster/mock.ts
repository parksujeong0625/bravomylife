import { watermark } from '@/lib/video/renderer';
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
  hiphop: [250, 200, 40],
  jazz: [210, 160, 90],
  kpop: [255, 110, 200],
  fairytale: [160, 210, 240],
  trot: [255, 90, 140],
  latin: [255, 120, 60],
};

type Layout = 'classic' | 'fullbleed' | 'arch' | 'circle' | 'playbill' | 'vertical';
type Tone = 'duotone' | 'color' | 'mono' | 'warm';
const PAL: Record<GenreId, [number, number, number][]> = {
  romance: [[214, 140, 132], [236, 120, 160], [190, 150, 220]],
  comedy: [[232, 190, 90], [70, 200, 180], [250, 120, 180]],
  drama: [[196, 168, 120], [110, 140, 200], [170, 170, 170]],
  fantasy: [[150, 160, 220], [80, 210, 200], [190, 120, 250]],
  broadway: [[238, 90, 80], [245, 190, 70], [238, 48, 48]],
  rock: [[200, 70, 50], [90, 220, 90], [60, 170, 250]],
  hiphop: [[250, 200, 40], [140, 90, 255], [40, 220, 160]],
  jazz: [[210, 160, 90], [70, 110, 200], [180, 50, 60]],
  kpop: [[255, 110, 200], [120, 200, 255], [190, 140, 255]],
  fairytale: [[160, 210, 240], [250, 180, 200], [180, 230, 160]],
  trot: [[255, 90, 140], [255, 200, 60], [120, 220, 255]],
  latin: [[255, 120, 60], [240, 60, 80], [255, 200, 70]],
};
const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];

export const mockPosterProvider: PosterProvider = {
  id: 'mock',
  async createPoster(input, libretto) {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d')!;
    await ensureFonts(libretto.title + input.heroName + libretto.tagline);
    const accent = pick(PAL[input.genre]);
    const layout: Layout = pick(['classic', 'fullbleed', 'arch', 'circle', 'playbill', 'vertical'] as const);
    const tone: Tone = layout === 'playbill' ? pick(['mono', 'warm', 'color'] as const) : pick(['duotone', 'color', 'mono', 'warm'] as const);
    const img = input.photo ? await loadImage(input.photo) : null;
    const logo = await loadLogo();

    if (layout === 'classic') {
      ctx.fillStyle = '#0B0A09';
      ctx.fillRect(0, 0, W, H);
      const photoH = Math.round(H * 0.7);
      if (img) photoBox(ctx, img, 0, 0, W, photoH, tone, accent);
      else drawSpotlightScene(ctx, photoH, accent);
      fadeDown(ctx, photoH);
      drawFrame(ctx, accent);
      drawTexts(ctx, input, libretto, logo, accent);
    } else {
      await LAYOUTS[layout](ctx, { input, lib: libretto, img, logo, accent, tone });
    }
    drawGrain(ctx);
    watermark(ctx, logo, W, H, 40, 26);
    if (img) URL.revokeObjectURL(img.src);
    return await new Promise<Blob>((res) => canvas.toBlob((b) => res(b!), 'image/jpeg', 0.9));
  },
};

interface PosterCtx {
  input: StageInput;
  lib: Libretto;
  img: HTMLImageElement | null;
  logo: HTMLImageElement | null;
  accent: [number, number, number];
  tone: Tone;
}
const SERIF = `"Noto Serif KR", "Noto Serif JP", "Playfair Display", serif`;
const SANS = `"Noto Sans KR", "Noto Sans JP", system-ui, sans-serif`;
const rgb = (c: number[], a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

/** 사진을 상자 안에 cover로 넣고 톤 처리 */
function photoBox(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number, tone: Tone, accent: number[], clip?: () => void) {
  const s = Math.max(w / img.width, h / img.height);
  const dw = img.width * s;
  const dh = img.height * s;
  ctx.save();
  ctx.beginPath();
  if (clip) clip();
  else ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.drawImage(img, x + (w - dw) / 2, y + Math.min(0, (h - dh) * 0.3), dw, dh);
  ctx.restore();
  const bx = Math.max(0, Math.floor(x));
  const by = Math.max(0, Math.floor(y));
  const bw = Math.min(W - bx, Math.ceil(w));
  const bh = Math.min(H - by, Math.ceil(h));
  const data = ctx.getImageData(bx, by, bw, bh);
  toneData(data.data, tone, accent);
  ctx.putImageData(data, bx, by);
}

function toneData(d: Uint8ClampedArray, tone: Tone, accent: number[]) {
  const stops = [[8, 7, 6], [78, 16, 18], [accent[0] * 0.75, accent[1] * 0.7, accent[2] * 0.5], [246, 232, 196]];
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const l0 = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
    if (tone === 'duotone') {
      const l = Math.min(1, Math.max(0, (l0 - 0.5) * 1.25 + 0.5));
      const p = l * 3;
      const k = Math.min(2, Math.floor(p));
      const f = p - k;
      for (let c = 0; c < 3; c++) d[i + c] = stops[k][c] + (stops[k + 1][c] - stops[k][c]) * f;
    } else if (tone === 'mono') {
      const v = Math.min(255, Math.max(0, (l0 - 0.5) * 1.35 * 255 + 128));
      d[i] = d[i + 1] = d[i + 2] = v;
    } else if (tone === 'warm') {
      d[i] = Math.min(255, d[i] * 1.06 + 14);
      d[i + 1] = Math.min(255, d[i + 1] * 1.0 + 4);
      d[i + 2] = d[i + 2] * 0.82;
    }
  }
}

function fadeDown(ctx: CanvasRenderingContext2D, photoH: number, color = '11,10,9') {
  const fade = ctx.createLinearGradient(0, photoH * 0.5, 0, photoH + 40);
  fade.addColorStop(0, `rgba(${color},0)`);
  fade.addColorStop(1, `rgba(${color},1)`);
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, W, photoH + 40);
  const top = ctx.createLinearGradient(0, 0, 0, 260);
  top.addColorStop(0, `rgba(${color},.85)`);
  top.addColorStop(1, `rgba(${color},0)`);
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, W, 260);
}

function fitTitle(ctx: CanvasRenderingContext2D, text: string, maxW: number, max: number, min: number, font = SERIF, weight = 700) {
  let size = max;
  let lines: string[] = [];
  for (; size >= min; size -= 6) {
    ctx.font = `${weight} ${size}px ${font}`;
    lines = wrapTitle(ctx, text, maxW);
    if (lines.every((l) => ctx.measureText(l).width <= maxW)) break;
  }
  return { size, lines };
}

function logoMark(ctx: CanvasRenderingContext2D, logo: HTMLImageElement | null, x: number, y: number, h: number, align: 'center' | 'left' = 'center') {
  if (!logo) return;
  const w = (logo.width / logo.height) * h;
  ctx.drawImage(logo, align === 'center' ? x - w / 2 : x, y, w, h);
}

function credit(ctx: CanvasRenderingContext2D, c: PosterCtx, y: number, color: string, align: CanvasTextAlign = 'center', x = W / 2) {
  const t = dictionaries[c.input.locale];
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.font = `700 36px ${SERIF}`;
  ctx.fillText(`${t.starring}  ${c.input.heroName.trim() || '—'}`, x, y);
  ctx.textAlign = 'center';
}

function footer(ctx: CanvasRenderingContext2D, color: string) {
  ctx.fillStyle = color;
  ctx.font = '700 20px "Playfair Display", serif';
  const d = new Date();
  const date = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
  spaced(ctx, `MUSIC & LYRICS BY CASTY AI  ·  OPENING NIGHT ${date}`, W / 2, H - 70, 3);
}

const LAYOUTS: Record<Exclude<Layout, 'classic'>, (ctx: CanvasRenderingContext2D, c: PosterCtx) => void | Promise<void>> = {
  // 사진이 화면 가득 + 위쪽 큰 제목
  fullbleed(ctx, c) {
    ctx.fillStyle = '#0B0A09';
    ctx.fillRect(0, 0, W, H);
    if (c.img) photoBox(ctx, c.img, 0, 0, W, H, c.tone, c.accent);
    else drawSpotlightScene(ctx, H, c.accent);
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(0,0,0,0.75)');
    g.addColorStop(0.35, 'rgba(0,0,0,0)');
    g.addColorStop(0.7, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.85)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    logoMark(ctx, c.logo, 80, 70, 52, 'left');
    const { size, lines } = fitTitle(ctx, c.lib.title, W - 160, 150, 70, SANS, 900);
    ctx.font = `900 ${size}px ${SANS}`;
    ctx.fillStyle = '#FFFFFF';
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 20;
    lines.forEach((l, i) => ctx.fillText(l, 80, 200 + size + i * size * 1.05));
    ctx.shadowBlur = 0;
    ctx.fillStyle = rgb(c.accent);
    ctx.fillRect(80, 230 + size + (lines.length - 1) * size * 1.05, 140, 10);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = 'italic 400 32px "Playfair Display", serif';
    ctx.fillText(c.lib.subtitle, 80, 300 + size + (lines.length - 1) * size * 1.05);
    ctx.font = `400 34px ${SERIF}`;
    ctx.fillText(c.lib.tagline, 80, H - 220, W - 160);
    credit(ctx, c, H - 150, '#FFFFFF', 'left', 80);
    footer(ctx, 'rgba(255,255,255,0.7)');
  },

  // 단색 배경 + 아치형 창 안의 배우 (모던 극장 포스터)
  arch(ctx, c) {
    const [r, g, b] = c.accent;
    ctx.fillStyle = `rgb(${Math.round(r * 0.35)},${Math.round(g * 0.25)},${Math.round(b * 0.3)})`;
    ctx.fillRect(0, 0, W, H);
    const ax = 150, ay = 300, aw = W - 300, ah = 860;
    const arch = () => {
      ctx.moveTo(ax, ay + ah);
      ctx.lineTo(ax, ay + aw / 2);
      ctx.arc(ax + aw / 2, ay + aw / 2, aw / 2, Math.PI, 0);
      ctx.lineTo(ax + aw, ay + ah);
      ctx.closePath();
    };
    ctx.fillStyle = rgb(c.accent, 0.35);
    ctx.beginPath();
    arch();
    ctx.fill();
    if (c.img) photoBox(ctx, c.img, ax, ay, aw, ah, c.tone, c.accent, arch);
    else {
      ctx.save();
      ctx.beginPath();
      arch();
      ctx.clip();
      ctx.translate(ax, ay);
      ctx.scale(aw / W, ah / H);
      drawSpotlightScene(ctx, H, c.accent);
      ctx.restore();
    }
    ctx.strokeStyle = rgb(c.accent);
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(ax - 18, ay + ah + 18);
    ctx.lineTo(ax - 18, ay + aw / 2);
    ctx.arc(ax + aw / 2, ay + aw / 2, aw / 2 + 18, Math.PI, 0);
    ctx.lineTo(ax + aw + 18, ay + ah + 18);
    ctx.stroke();
    ctx.textAlign = 'center';
    logoMark(ctx, c.logo, W / 2, 70, 50);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = 'italic 400 30px "Playfair Display", serif';
    ctx.fillText(c.lib.subtitle, W / 2, 190);
    const { size, lines } = fitTitle(ctx, c.lib.title, W - 160, 120, 60);
    ctx.font = `700 ${size}px ${SERIF}`;
    ctx.fillStyle = '#FFFFFF';
    const y0 = ay + ah + 60 + size;
    lines.forEach((l, i) => ctx.fillText(l, W / 2, y0 + i * size * 1.1));
    const after = y0 + (lines.length - 1) * size * 1.1;
    ctx.fillStyle = rgb(c.accent);
    ctx.font = `400 32px ${SERIF}`;
    ctx.fillText(c.lib.tagline, W / 2, after + 64, W - 160);
    credit(ctx, c, after + 124, '#FFFFFF');
    footer(ctx, rgb(c.accent, 0.9));
  },

  // 원형 스포트라이트 + 빛줄기
  circle(ctx, c) {
    ctx.fillStyle = '#07070A';
    ctx.fillRect(0, 0, W, H);
    const cx = W / 2, cy = 640, rad = 380;
    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < 36; i++) {
      ctx.rotate((Math.PI * 2) / 36);
      ctx.fillStyle = i % 2 ? rgb(c.accent, 0.1) : rgb(c.accent, 0.03);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(1400, -60);
      ctx.lineTo(1400, 60);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    const circ = () => ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    if (c.img) photoBox(ctx, c.img, cx - rad, cy - rad, rad * 2, rad * 2, c.tone, c.accent, circ);
    else {
      ctx.save();
      ctx.beginPath();
      circ();
      ctx.clip();
      ctx.translate(cx - rad, cy - rad);
      ctx.scale((rad * 2) / W, (rad * 2) / H);
      drawSpotlightScene(ctx, H, c.accent);
      ctx.restore();
    }
    ctx.strokeStyle = rgb(c.accent);
    ctx.lineWidth = 8;
    ctx.shadowColor = rgb(c.accent, 0.9);
    ctx.shadowBlur = 40;
    ctx.beginPath();
    ctx.arc(cx, cy, rad + 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.textAlign = 'center';
    logoMark(ctx, c.logo, W / 2, 80, 50);
    const { size, lines } = fitTitle(ctx, c.lib.title, W - 160, 124, 60);
    ctx.font = `700 ${size}px ${SERIF}`;
    const y0 = cy + rad + 90 + size * 0.8;
    lines.forEach((l, i) => {
      const y = y0 + i * size * 1.1;
      ctx.fillStyle = goldGrad(ctx, y - size, y);
      ctx.fillText(l, W / 2, y);
    });
    const after = y0 + (lines.length - 1) * size * 1.1;
    ctx.fillStyle = 'rgba(245,238,220,0.85)';
    ctx.font = `400 32px ${SERIF}`;
    ctx.fillText(c.lib.tagline, W / 2, after + 62, W - 160);
    credit(ctx, c, after + 122, rgb(c.accent));
    footer(ctx, 'rgba(245,238,220,0.6)');
  },

  // 크림색 종이 플레이빌 (밝은 포스터)
  playbill(ctx, c) {
    ctx.fillStyle = '#F4EDE0';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#16181F';
    ctx.fillRect(0, 0, W, 210);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#F4EDE0';
    ctx.font = '900 92px "Playfair Display", serif';
    spaced(ctx, 'PLAYBILL', W / 2, 150, 10);
    ctx.fillStyle = rgb(c.accent);
    ctx.fillRect(0, 210, W, 14);
    const px = 110, py = 300, pw = W - 220, ph = 760;
    ctx.fillStyle = '#16181F';
    ctx.fillRect(px - 10, py - 10, pw + 20, ph + 20);
    if (c.img) photoBox(ctx, c.img, px, py, pw, ph, c.tone, c.accent);
    else {
      ctx.save();
      ctx.beginPath();
      ctx.rect(px, py, pw, ph);
      ctx.clip();
      ctx.fillStyle = '#0B0A09';
      ctx.fillRect(px, py, pw, ph);
      ctx.translate(px, py);
      ctx.scale(pw / W, ph / H);
      drawSpotlightScene(ctx, H, c.accent);
      ctx.restore();
    }
    logoMark(ctx, c.logo, W - 120 - 60, py + ph - 70, 46, 'left');
    const { size, lines } = fitTitle(ctx, c.lib.title, W - 180, 112, 56);
    ctx.font = `700 ${size}px ${SERIF}`;
    ctx.fillStyle = '#16181F';
    const y0 = py + ph + 60 + size;
    lines.forEach((l, i) => ctx.fillText(l, W / 2, y0 + i * size * 1.08));
    const after = y0 + (lines.length - 1) * size * 1.08;
    ctx.fillStyle = '#5F6470';
    ctx.font = 'italic 400 30px "Playfair Display", serif';
    ctx.fillText(c.lib.subtitle, W / 2, after + 54);
    credit(ctx, c, after + 116, rgb(c.accent));
    footer(ctx, '#5F6470');
  },

  // 세로 큰 제목 + 사진 (매거진 표지 느낌)
  vertical(ctx, c) {
    ctx.fillStyle = '#0B0A09';
    ctx.fillRect(0, 0, W, H);
    const px = 240;
    if (c.img) photoBox(ctx, c.img, px, 0, W - px, H, c.tone, c.accent);
    else {
      ctx.save();
      ctx.beginPath();
      ctx.rect(px, 0, W - px, H);
      ctx.clip();
      ctx.translate(px - 120, 0);
      drawSpotlightScene(ctx, H, c.accent);
      ctx.restore();
    }
    const g = ctx.createLinearGradient(px, 0, px + 260, 0);
    g.addColorStop(0, 'rgba(11,10,9,1)');
    g.addColorStop(1, 'rgba(11,10,9,0)');
    ctx.fillStyle = g;
    ctx.fillRect(px, 0, 260, H);
    ctx.fillStyle = rgb(c.accent);
    ctx.fillRect(0, 0, px, H);
    // 세로 제목
    ctx.save();
    ctx.translate(px / 2 + 34, H - 120);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'left';
    let size = 150;
    ctx.font = `900 ${size}px ${SANS}`;
    while (ctx.measureText(c.lib.title).width > H - 260 && size > 60) {
      size -= 6;
      ctx.font = `900 ${size}px ${SANS}`;
    }
    ctx.fillStyle = '#0B0A09';
    ctx.fillText(c.lib.title, 0, 0);
    ctx.restore();
    logoMark(ctx, c.logo, px + 60, 70, 48, 'left');
    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'italic 400 30px "Playfair Display", serif';
    ctx.fillText(c.lib.subtitle, px + 60, 170, W - px - 100);
    const bot = ctx.createLinearGradient(0, H - 420, 0, H);
    bot.addColorStop(0, 'rgba(11,10,9,0)');
    bot.addColorStop(1, 'rgba(11,10,9,0.95)');
    ctx.fillStyle = bot;
    ctx.fillRect(px, H - 420, W - px, 420);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `400 32px ${SERIF}`;
    const tl = wrapTitle(ctx, c.lib.tagline, W - px - 110);
    tl.forEach((l, i) => ctx.fillText(l, px + 60, H - 260 + i * 44));
    credit(ctx, c, H - 140, rgb(c.accent), 'left', px + 60);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '700 18px "Playfair Display", serif';
    ctx.fillText('MUSIC & LYRICS BY CASTY AI', px + 60, H - 80);
    ctx.textAlign = 'center';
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

function drawFrame(ctx: CanvasRenderingContext2D, accent: number[] = [238, 48, 48]) {
  ctx.save();
  ctx.strokeStyle = rgb(accent, 0.9);
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 36, W - 72, H - 72);
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = rgb(accent, 0.55);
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
    ctx.strokeStyle = rgb(accent, 0.85);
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

function drawTexts(ctx: CanvasRenderingContext2D, input: StageInput, lib: Libretto, logo: HTMLImageElement | null, accent: number[] = [238, 48, 48]) {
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
  ctx.strokeStyle = rgb(accent, 0.7);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 220, titleBottom + 120);
  ctx.lineTo(W / 2 - 16, titleBottom + 120);
  ctx.moveTo(W / 2 + 16, titleBottom + 120);
  ctx.lineTo(W / 2 + 220, titleBottom + 120);
  ctx.stroke();
  ctx.fillStyle = rgb(accent);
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
