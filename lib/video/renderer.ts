// 뮤직비디오 프레임 렌더러 — 오디오 재생 시간(t)을 받아 9:16 캔버스에 한 프레임을 그립니다.
// 외부 API 없이 동작하며, 이후 AI 영상(립싱크 등)으로 교체해도 같은 Result 화면에서 재생하면 됩니다.
import type { GenreId, Production } from '@/lib/types';
import { dictionaries } from '@/lib/i18n';
import { drawSpotlightScene, loadLogo } from '@/lib/providers/poster/mock';

export const VW = 720;
export const VH = 1280;
const SERIF = '"Noto Serif KR", "Noto Serif JP", "Playfair Display", serif';

const ACCENT: Record<GenreId, string> = {
  romance: '232,150,140',
  comedy: '240,200,100',
  drama: '220,190,140',
  fantasy: '160,170,240',
  broadway: '255,120,110',
  rock: '230,90,60',
};

interface Particle {
  x: number;
  y: number;
  r: number;
  v: number;
  ph: number;
}

export interface VideoAssets {
  bg: HTMLCanvasElement; // 듀오톤 처리된 배경 (사진 또는 무대)
  poster: HTMLImageElement;
  logo: HTMLImageElement | null;
  particles: Particle[];
  lines: { id: string; text: string; singer: 'A' | 'B' | 'AB'; section: string; start: number; end: number }[];
}

export async function prepareAssets(p: Production): Promise<VideoAssets> {
  const poster = await loadImage(p.poster);
  const bg = document.createElement('canvas');
  bg.width = VW;
  bg.height = VH;
  const ctx = bg.getContext('2d')!;
  ctx.fillStyle = '#0B0A09';
  ctx.fillRect(0, 0, VW, VH);
  const bgPhoto = p.actorPortrait ?? p.photo;
  if (bgPhoto) {
    const img = await loadImage(bgPhoto);
    const s = Math.max(VW / img.width, VH / img.height);
    const dw = img.width * s;
    const dh = img.height * s;
    ctx.drawImage(img, (VW - dw) / 2, Math.min(0, (VH - dh) * 0.3), dw, dh);
    if (!p.actorPortrait) duotone(ctx, ACCENT[p.input.genre]);
  } else {
    // 사진이 없으면 스포트라이트 무대 장면을 그려 배경으로
    const scene = document.createElement('canvas');
    scene.width = 1080;
    scene.height = 1500;
    const sc = scene.getContext('2d')!;
    sc.fillStyle = '#0B0A09';
    sc.fillRect(0, 0, 1080, 1500);
    drawSpotlightScene(sc, 1300, ACCENT[p.input.genre].split(',').map(Number));
    ctx.drawImage(scene, 0, 0, 1080, 1500, 0, 0, VW, VW * (1500 / 1080));
  }
  const timings = new Map(p.song.timings.map((x) => [x.lineId, x]));
  const lines = p.libretto.sections.flatMap((s) =>
    s.lines.map((l) => ({ ...l, section: s.label, start: timings.get(l.id)?.start ?? 0, end: timings.get(l.id)?.end ?? 0 })),
  );
  const particles = Array.from({ length: 70 }, () => ({
    x: Math.random() * VW,
    y: Math.random() * VH,
    r: Math.random() * 2.2 + 0.5,
    v: Math.random() * 18 + 6,
    ph: Math.random() * Math.PI * 2,
  }));
  return { bg, poster, logo: await loadLogo(), particles, lines };
}

export function drawFrame(ctx: CanvasRenderingContext2D, p: Production, a: VideoAssets, t: number, scene?: { el: HTMLVideoElement; start: number; end: number } | null) {
  const dur = p.song.duration || 1;
  const first = a.lines[0]?.start ?? 4;
  const last = a.lines[a.lines.length - 1]?.end ?? dur - 4;
  const accent = ACCENT[p.input.genre];
  const t2 = dictionaries[p.input.locale];

  ctx.save();
  ctx.fillStyle = '#0B0A09';
  ctx.fillRect(0, 0, VW, VH);

  const cur = a.lines.find((l) => t >= l.start && t < l.end);
  const isChorus = !!cur && /chorus|코러스|コーラス|finale|피날레|フィナーレ/i.test(cur.section);

  // ── 배경: 느린 줌 + 섹션마다 다른 패닝
  const idx = cur ? a.lines.indexOf(cur) : 0;
  const zoom = 1.08 + 0.06 * Math.sin(t / 9) + (isChorus ? 0.04 : 0);
  const panX = Math.sin(idx * 1.7 + t / 13) * 24;
  const panY = Math.cos(idx * 1.3 + t / 17) * 18;
  ctx.save();
  ctx.translate(VW / 2 + panX, VH / 2 + panY);
  ctx.scale(zoom, zoom);
  ctx.globalAlpha = t < first ? Math.min(1, t / Math.max(1, first)) * 0.55 : 0.85;
  ctx.drawImage(a.bg, -VW / 2, -VH / 2);
  ctx.restore();
  ctx.globalAlpha = 1;

  // ── 영상 장면 (립싱크·프리미엄 장면): 화면을 가득 채우고 앞뒤로 페이드
  const actor = scene?.el;
  if (actor && scene && t >= scene.start && t <= scene.end && actor.readyState >= 2 && actor.videoWidth) {
    const fade = Math.min(1, (t - scene.start) / 0.35, (scene.end - t) / 0.35);
    const s = Math.max(VW / actor.videoWidth, VH / actor.videoHeight);
    const dw = actor.videoWidth * s;
    const dh = actor.videoHeight * s;
    ctx.globalAlpha = Math.max(0, fade);
    ctx.drawImage(actor, (VW - dw) / 2, Math.min(0, (VH - dh) * 0.25), dw, dh);
    ctx.globalAlpha = 1;
  }

  // ── 서치라이트 두 줄기
  for (const k of [0, 1]) {
    const ang = Math.sin(t * (isChorus ? 0.9 : 0.45) + k * Math.PI) * 0.35;
    ctx.save();
    ctx.translate(k ? VW * 0.82 : VW * 0.18, -40);
    ctx.rotate(ang + (k ? 0.18 : -0.18));
    const g = ctx.createLinearGradient(0, 0, 0, VH);
    g.addColorStop(0, `rgba(${accent},${isChorus ? 0.32 : 0.18})`);
    g.addColorStop(1, `rgba(${accent},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-18, 0);
    ctx.lineTo(18, 0);
    ctx.lineTo(160, VH);
    ctx.lineTo(-160, VH);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // ── 비네팅 + 하단 어둡게 (가사 가독성)
  const vg = ctx.createRadialGradient(VW / 2, VH * 0.42, VW * 0.2, VW / 2, VH * 0.5, VH * 0.75);
  vg.addColorStop(0, 'rgba(11,10,9,0)');
  vg.addColorStop(1, 'rgba(11,10,9,0.85)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, VW, VH);
  const bot = ctx.createLinearGradient(0, VH * 0.55, 0, VH);
  bot.addColorStop(0, 'rgba(11,10,9,0)');
  bot.addColorStop(1, 'rgba(11,10,9,0.95)');
  ctx.fillStyle = bot;
  ctx.fillRect(0, VH * 0.55, VW, VH * 0.45);

  // ── 골드 먼지
  for (const pt of a.particles) {
    const y = (pt.y - t * pt.v + VH * 10) % VH;
    const x = pt.x + Math.sin(t + pt.ph) * 10;
    ctx.fillStyle = `rgba(${accent},${0.25 + 0.35 * Math.abs(Math.sin(t * 1.5 + pt.ph))})`;
    ctx.beginPath();
    ctx.arc(x, y, pt.r * (isChorus ? 1.4 : 1), 0, Math.PI * 2);
    ctx.fill();
  }

  // ── 프레임 라인
  ctx.strokeStyle = 'rgba(238,48,48,0.75)';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, VW - 48, VH - 48);
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(238,48,48,0.35)';
  ctx.strokeRect(34, 34, VW - 68, VH - 68);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  if (t < first) {
    // ── 오프닝 타이틀
    const k = Math.min(1, t / 1.5);
    ctx.globalAlpha = k;
    ctx.fillStyle = '#EE3030';
    ctx.font = '700 22px "Playfair Display", serif';
    if (a.logo) {
      const lh = 56;
      const lw = (a.logo.width / a.logo.height) * lh;
      ctx.drawImage(a.logo, VW / 2 - lw / 2, VH * 0.36 - 70, lw, lh);
    }
    ctx.fillText('P R E S E N T S', VW / 2, VH * 0.36 + 10);
    titleBlock(ctx, p.libretto.title, VH * 0.48, 72, 1);
    ctx.fillStyle = 'rgba(245,238,220,0.8)';
    ctx.font = 'italic 400 26px "Playfair Display", serif';
    ctx.fillText(p.libretto.subtitle, VW / 2, VH * 0.6);
    ctx.globalAlpha = 1;
  } else if (t >= last) {
    // ── 피날레: 포스터 + 커튼콜
    const k = Math.min(1, (t - last) / 1.2);
    ctx.globalAlpha = k;
    const pw = VW * 0.62;
    const ph = pw * 1.5;
    ctx.shadowColor = `rgba(${accent},0.6)`;
    ctx.shadowBlur = 50;
    ctx.drawImage(a.poster, (VW - pw) / 2, VH * 0.14, pw, ph);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 54px ${SERIF}`;
    ctx.fillText('BRAVO!', VW / 2, VH * 0.14 + ph + 90);
    ctx.fillStyle = '#F5EEDC';
    ctx.font = `400 30px ${SERIF}`;
    ctx.fillText(`${t2.starring}  ${p.input.heroName}`, VW / 2, VH * 0.14 + ph + 140);
    ctx.globalAlpha = 1;
  } else {
    // ── 상단: 작품명 + 섹션
    if (a.logo) {
      const lh = 40;
      const lw = (a.logo.width / a.logo.height) * lh;
      ctx.drawImage(a.logo, VW / 2 - lw / 2, 50, lw, lh);
    }
    ctx.fillStyle = 'rgba(245,238,220,0.85)';
    ctx.font = `700 26px ${SERIF}`;
    ctx.fillText(p.libretto.title, VW / 2, 120, VW - 120);

    if (cur) {
      ctx.fillStyle = `rgba(${accent},0.95)`;
      ctx.font = '700 20px "Playfair Display", serif';
      ctx.fillText(cur.section.toUpperCase(), VW / 2, VH * 0.68);
      const prog = Math.min(1, (t - cur.start) / Math.max(0.1, (cur.end - cur.start) * 0.85));
      const appear = Math.min(1, (t - cur.start) / 0.35);
      ctx.globalAlpha = appear;
      karaoke(ctx, cur.text, VH * 0.77, isChorus ? 46 : 42, prog);
      ctx.globalAlpha = 1;
      if (p.input.vocal === 'duet') {
        const label = cur.singer === 'AB' ? t2.singerAB : cur.singer === 'A' ? t2.singerA('duet') : t2.singerB;
        ctx.font = '600 18px sans-serif';
        const w = ctx.measureText(label).width + 28;
        ctx.fillStyle = cur.singer === 'B' ? 'rgba(90,15,20,0.9)' : 'rgba(238,48,48,0.25)';
        roundRect(ctx, VW / 2 - w / 2, VH * 0.695 - 4, w, 30, 15);
        ctx.fillStyle = '#F5EEDC';
        ctx.fillText(label, VW / 2, VH * 0.695 + 17);
      }
      const next = a.lines[idx + 1];
      if (next) {
        ctx.fillStyle = 'rgba(245,238,220,0.4)';
        ctx.font = `400 26px ${SERIF}`;
        ctx.fillText(next.text, VW / 2, VH * 0.92, VW - 100);
      }
    }
  }

  // ── 커튼: 처음 열리고 마지막에 닫힘
  const open = easeInOut(Math.min(1, t / 2.2));
  const close = easeInOut(Math.max(0, Math.min(1, (t - (dur - 2.5)) / 2.2)));
  const cover = Math.max(1 - open, close);
  if (cover > 0.001) curtains(ctx, cover);

  ctx.restore();
}

// ───────── 헬퍼 ─────────
function titleBlock(ctx: CanvasRenderingContext2D, text: string, y: number, size: number, alpha: number) {
  ctx.font = `700 ${size}px ${SERIF}`;
  let s = size;
  while (ctx.measureText(text).width > VW - 120 && s > 40) {
    s -= 4;
    ctx.font = `700 ${s}px ${SERIF}`;
  }
  const g = ctx.createLinearGradient(0, y - s, 0, y);
  g.addColorStop(0, '#FFFFFF');
  g.addColorStop(0.6, '#FFF1F0');
  g.addColorStop(1, '#FFC9C4');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.fillText(text, VW / 2, y);
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  // 공백 없는 언어(일본어 등)나 긴 단어는 글자 단위로 쪼갬
  const words = text.split(' ').flatMap((w) => {
    if (ctx.measureText(w).width <= maxW) return [w];
    const parts: string[] = [];
    let cur = '';
    for (const ch of w) {
      if (ctx.measureText(cur + ch).width > maxW && cur) {
        parts.push(cur);
        cur = ch;
      } else cur += ch;
    }
    if (cur) parts.push(cur);
    return parts;
  });
  const out: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) {
      out.push(line);
      line = w;
    } else line = test;
  }
  if (line) out.push(line);
  return out;
}

/** 노래방식 골드 와이프 */
function karaoke(ctx: CanvasRenderingContext2D, text: string, y: number, size: number, prog: number) {
  ctx.font = `700 ${size}px ${SERIF}`;
  const rows = wrap(ctx, text, VW - 110);
  const lh = size * 1.3;
  const widths = rows.map((r) => ctx.measureText(r).width);
  const total = widths.reduce((s, w) => s + w, 0);
  let filled = prog * total;
  rows.forEach((r, i) => {
    const ry = y + i * lh;
    const w = widths[i];
    const x0 = (VW - w) / 2;
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 12;
    ctx.fillStyle = 'rgba(245,238,220,0.55)';
    ctx.fillText(r, VW / 2, ry);
    ctx.shadowBlur = 0;
    const fw = Math.max(0, Math.min(w, filled));
    filled -= w;
    if (fw > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0, ry - size, fw, size * 1.4);
      ctx.clip();
      const g = ctx.createLinearGradient(0, ry - size, 0, ry);
      g.addColorStop(0, '#FF6B5E');
      g.addColorStop(1, '#EE3030');
      ctx.fillStyle = g;
      ctx.fillText(r, VW / 2, ry);
      ctx.restore();
    }
  });
}

function curtains(ctx: CanvasRenderingContext2D, cover: number) {
  const half = VW / 2;
  for (const side of [0, 1]) {
    const w = half * cover;
    const x = side === 0 ? 0 : VW - w;
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    for (let k = 0; k <= 10; k++) g.addColorStop(k / 10, k % 2 ? '#241b15' : '#120e0b');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, w, VH);
    ctx.fillStyle = '#EE3030';
    ctx.fillRect(side === 0 ? x + w - 3 : x, 0, 3, VH);
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
}

const easeInOut = (x: number) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);

function duotone(ctx: CanvasRenderingContext2D, accent: string) {
  const [ar, ag, ab] = accent.split(',').map(Number);
  const data = ctx.getImageData(0, 0, VW, VH);
  const d = data.data;
  const stops = [
    [8, 7, 6],
    [78, 16, 18],
    [ar * 0.75, ag * 0.7, ab * 0.5],
    [246, 232, 196],
  ];
  for (let i = 0; i < d.length; i += 4) {
    let l = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
    l = Math.min(1, Math.max(0, (l - 0.5) * 1.25 + 0.5));
    const p = l * 3;
    const k = Math.min(2, Math.floor(p));
    const f = p - k;
    d[i] = stops[k][0] + (stops[k + 1][0] - stops[k][0]) * f;
    d[i + 1] = stops[k][1] + (stops[k + 1][1] - stops[k][1]) * f;
    d[i + 2] = stops[k][2] + (stops[k + 1][2] - stops[k][2]) * f;
  }
  ctx.putImageData(data, 0, 0);
}

function loadImage(blob: Blob) {
  return new Promise<HTMLImageElement>((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = URL.createObjectURL(blob);
  });
}
