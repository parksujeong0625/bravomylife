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
  hiphop: '250,200,40',
  jazz: '210,160,90',
  kpop: '255,110,200',
  fairytale: '160,210,240',
  trot: '255,90,140',
  latin: '255,120,60',
};

// ───────── 작품마다 다른 연출(룩) — 작품 id로 고정 선택되어 같은 작품은 늘 같은 모습 ─────────
type ParticleKind = 'dust' | 'petals' | 'confetti' | 'stars' | 'sparks' | 'bokeh' | 'rain' | 'snow';
type LyricStyle = 'karaoke' | 'pop' | 'editorial' | 'typewriter';
type FrameStyle = 'double' | 'marquee' | 'cinema' | 'neon' | 'none';
type OpenStyle = 'curtain' | 'iris' | 'flash' | 'blinds';
export interface Look {
  name: string;
  accent: string; // 'r,g,b'
  hi: [string, string]; // 가사 하이라이트 그라디언트
  particle: ParticleKind;
  lyric: LyricStyle;
  frame: FrameStyle;
  open: OpenStyle;
  bgTone: 'duotone' | 'color' | 'mono' | 'warm';
  camera: 'drift' | 'pulse' | 'sweep';
}

const PARTICLES: Record<GenreId, ParticleKind[]> = {
  romance: ['petals', 'bokeh', 'dust'],
  comedy: ['confetti', 'bokeh', 'stars'],
  drama: ['rain', 'snow', 'dust'],
  fantasy: ['stars', 'snow', 'bokeh'],
  broadway: ['bokeh', 'confetti', 'stars'],
  rock: ['sparks', 'dust', 'confetti'],
  hiphop: ['sparks', 'confetti', 'bokeh'],
  jazz: ['bokeh', 'dust', 'rain'],
  kpop: ['confetti', 'stars', 'bokeh'],
  fairytale: ['stars', 'petals', 'snow'],
  trot: ['confetti', 'bokeh', 'petals'],
  latin: ['petals', 'confetti', 'sparks'],
};
const PALETTES: Record<GenreId, { accent: string; hi: [string, string] }[]> = {
  romance: [{ accent: '232,150,140', hi: ['#FFB4C2', '#FF5C8A'] }, { accent: '255,190,150', hi: ['#FFD9B0', '#FF8A5C'] }, { accent: '210,160,230', hi: ['#E9C6FF', '#B76CFF'] }],
  comedy: [{ accent: '240,200,100', hi: ['#FFE680', '#FFB020'] }, { accent: '120,220,200', hi: ['#A6FFF0', '#20C8A8'] }, { accent: '255,140,200', hi: ['#FFC2E6', '#FF4FA8'] }],
  drama: [{ accent: '220,190,140', hi: ['#FFF1D6', '#E0B070'] }, { accent: '150,180,220', hi: ['#D6E6FF', '#6E9BE0'] }, { accent: '200,200,200', hi: ['#FFFFFF', '#B8B8B8'] }],
  fantasy: [{ accent: '160,170,240', hi: ['#C9D0FF', '#7A6CFF'] }, { accent: '120,230,220', hi: ['#B8FFF6', '#2BD9C8'] }, { accent: '220,150,255', hi: ['#F0C8FF', '#B44CFF'] }],
  broadway: [{ accent: '255,120,110', hi: ['#FF6B5E', '#EE3030'] }, { accent: '255,200,90', hi: ['#FFE08A', '#FFAA00'] }, { accent: '255,255,255', hi: ['#FFFFFF', '#FF5A5A'] }],
  rock: [{ accent: '230,90,60', hi: ['#FF8A5C', '#E8301C'] }, { accent: '120,255,120', hi: ['#C8FFB0', '#3CE03C'] }, { accent: '80,200,255', hi: ['#B0ECFF', '#1EA8FF'] }],
  hiphop: [{ accent: '250,200,40', hi: ['#FFE680', '#FFB800'] }, { accent: '140,90,255', hi: ['#D2BFFF', '#8A4DFF'] }, { accent: '40,220,160', hi: ['#B0FFE4', '#14C98E'] }],
  jazz: [{ accent: '210,160,90', hi: ['#FFE2B0', '#D99A3C'] }, { accent: '70,110,200', hi: ['#C2D4FF', '#4A72D9'] }, { accent: '180,50,60', hi: ['#FFB8BE', '#C2303E'] }],
  kpop: [{ accent: '255,110,200', hi: ['#FFC2EA', '#FF3DB4'] }, { accent: '120,200,255', hi: ['#C9EBFF', '#38A8FF'] }, { accent: '190,140,255', hi: ['#E6D4FF', '#A066FF'] }],
  fairytale: [{ accent: '160,210,240', hi: ['#DDF2FF', '#6CBDEB'] }, { accent: '250,180,200', hi: ['#FFE0EA', '#FF8AB0'] }, { accent: '180,230,160', hi: ['#E2FFD6', '#7CCF5A'] }],
  trot: [{ accent: '255,90,140', hi: ['#FFC0D4', '#FF3D7E'] }, { accent: '255,200,60', hi: ['#FFEBA8', '#FFB300'] }, { accent: '120,220,255', hi: ['#CDF3FF', '#2CC4FF'] }],
  latin: [{ accent: '255,120,60', hi: ['#FFCDA8', '#FF6A1F'] }, { accent: '240,60,80', hi: ['#FFB0BA', '#E8233F'] }, { accent: '255,200,70', hi: ['#FFE9A6', '#FFB21A'] }],
};
const LOOK_NAMES = ['Spotlight', 'Neon Night', 'Velvet', 'Golden Hour', 'Midnight', 'Starlight', 'Encore', 'Premiere'];

function hash(str: string) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}
function seeded(seed: number) {
  let x = seed || 1;
  return () => ((x = Math.imul(x ^ (x >>> 15), 2246822507) ^ Math.imul(x ^ (x >>> 13), 3266489909)), ((x ^= x >>> 16) >>> 0) / 4294967296);
}

/** 작품 id + 장르로 연출을 고름 */
export function pickLook(p: Pick<Production, 'id' | 'input'>): Look {
  const rnd = seeded(hash(p.id + p.input.genre));
  const pick = <T,>(arr: readonly T[]) => arr[Math.floor(rnd() * arr.length)];
  const pal = pick(PALETTES[p.input.genre]);
  const frames: FrameStyle[] = p.input.genre === 'broadway' ? ['marquee', 'double', 'marquee'] : p.input.genre === 'rock' ? ['neon', 'none', 'cinema'] : ['double', 'cinema', 'neon', 'none', 'marquee'];
  return {
    name: pick(LOOK_NAMES),
    accent: pal.accent,
    hi: pal.hi,
    particle: pick(PARTICLES[p.input.genre]),
    lyric: pick(['karaoke', 'pop', 'editorial', 'typewriter'] as const),
    frame: pick(frames),
    open: pick(['curtain', 'iris', 'flash', 'blinds'] as const),
    bgTone: pick(['duotone', 'color', 'mono', 'warm'] as const),
    camera: pick(['drift', 'pulse', 'sweep'] as const),
  };
}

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
  look: Look;
  lines: { id: string; text: string; singer: 'A' | 'B' | 'AB'; section: string; start: number; end: number }[];
}

export async function prepareAssets(p: Production): Promise<VideoAssets> {
  const look = pickLook(p);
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
    tone(ctx, look, !!p.actorPortrait);
  } else {
    // 사진이 없으면 스포트라이트 무대 장면을 그려 배경으로
    const scene = document.createElement('canvas');
    scene.width = 1080;
    scene.height = 1500;
    const sc = scene.getContext('2d')!;
    sc.fillStyle = '#0B0A09';
    sc.fillRect(0, 0, 1080, 1500);
    drawSpotlightScene(sc, 1300, look.accent.split(',').map(Number));
    ctx.drawImage(scene, 0, 0, 1080, 1500, 0, 0, VW, VW * (1500 / 1080));
  }
  const timings = new Map(p.song.timings.map((x) => [x.lineId, x]));
  const lines = p.libretto.sections.flatMap((s) =>
    s.lines.map((l) => ({ ...l, section: s.label, start: timings.get(l.id)?.start ?? 0, end: timings.get(l.id)?.end ?? 0 })),
  );
  const big = look.particle === 'bokeh' || look.particle === 'petals' || look.particle === 'confetti';
  const particles = Array.from({ length: look.particle === 'rain' ? 120 : big ? 40 : 70 }, () => ({
    x: Math.random() * VW,
    y: Math.random() * VH,
    r: big ? Math.random() * 7 + 3 : Math.random() * 2.2 + 0.5,
    v: look.particle === 'rain' ? Math.random() * 500 + 600 : look.particle === 'sparks' ? Math.random() * 60 + 40 : Math.random() * 18 + 6,
    ph: Math.random() * Math.PI * 2,
  }));
  return { bg, poster, logo: await loadLogo(), particles, lines, look };
}

export function drawFrame(ctx: CanvasRenderingContext2D, p: Production, a: VideoAssets, t: number, scene?: { el: HTMLVideoElement; start: number; end: number } | null) {
  const dur = p.song.duration || 1;
  const first = a.lines[0]?.start ?? 4;
  const last = a.lines[a.lines.length - 1]?.end ?? dur - 4;
  const L = a.look;
  const accent = L.accent;
  const t2 = dictionaries[p.input.locale];

  ctx.save();
  ctx.fillStyle = '#0B0A09';
  ctx.fillRect(0, 0, VW, VH);

  const cur = a.lines.find((l) => t >= l.start && t < l.end);
  const isChorus = !!cur && /chorus|코러스|コーラス|finale|피날레|フィナーレ/i.test(cur.section);

  // ── 배경: 느린 줌 + 섹션마다 다른 패닝
  const idx = cur ? a.lines.indexOf(cur) : 0;
  const beat = (t * ((p.song.bpm || 100) / 60)) % 1;
  let zoom = 1.08 + 0.06 * Math.sin(t / 9) + (isChorus ? 0.04 : 0);
  let panX = Math.sin(idx * 1.7 + t / 13) * 24;
  let panY = Math.cos(idx * 1.3 + t / 17) * 18;
  if (L.camera === 'pulse') zoom += (isChorus ? 0.035 : 0.015) * Math.pow(1 - beat, 3);
  if (L.camera === 'sweep') {
    panX = Math.sin(t / 5 + idx) * 46;
    zoom += 0.05;
  }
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

  drawParticles(ctx, a.particles, L, t, isChorus);

  drawFrameStyle(ctx, L, t, beat, isChorus);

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
      ctx.fillText(cur.section.toUpperCase(), VW / 2, L.lyric === 'pop' ? VH * 0.36 : L.lyric === 'editorial' ? VH * 0.2 : VH * 0.68);
      const prog = Math.min(1, (t - cur.start) / Math.max(0.1, (cur.end - cur.start) * 0.85));
      const appear = Math.min(1, (t - cur.start) / 0.35);
      ctx.globalAlpha = appear;
      drawLyric(ctx, L, cur.text, isChorus ? 46 : 42, prog, t - cur.start);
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
  if (cover > 0.001) drawOpening(ctx, L, cover, accent);

  // ── 우하단 Casty 워터마크 (영상 전체에 작게 — 잘라서 올려도 남도록)
  watermark(ctx, a.logo, VW, VH, 30, L.frame === 'cinema' ? 18 : 44);

  ctx.restore();
}

/** 우하단 작은 Casty 로고 워터마크 (영상·포스터 공용) */
export function watermark(ctx: CanvasRenderingContext2D, logo: HTMLImageElement | null, w: number, h: number, size: number, margin: number) {
  if (!logo) return;
  const lw = (logo.width / logo.height) * size;
  ctx.save();
  ctx.globalAlpha = 0.85;
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 6;
  ctx.drawImage(logo, w - margin - lw, h - margin - size, lw, size);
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
function karaoke(ctx: CanvasRenderingContext2D, text: string, y: number, size: number, prog: number, hi: [string, string] = ['#FF6B5E', '#EE3030']) {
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
      g.addColorStop(0, hi[0]);
      g.addColorStop(1, hi[1]);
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

// ───────── 룩별 그리기 ─────────
function tone(ctx: CanvasRenderingContext2D, L: Look, actor: boolean) {
  if (L.bgTone === 'duotone' && !actor) return duotone(ctx, L.accent);
  const data = ctx.getImageData(0, 0, VW, VH);
  const d = data.data;
  const [ar, ag, ab] = L.accent.split(',').map(Number);
  for (let i = 0; i < d.length; i += 4) {
    const l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    if (L.bgTone === 'mono') {
      const v = Math.min(255, (l - 128) * 1.3 + 128);
      d[i] = d[i + 1] = d[i + 2] = v;
    } else if (L.bgTone === 'warm') {
      d[i] = Math.min(255, d[i] * 1.08 + 10);
      d[i + 2] = d[i + 2] * 0.85;
    } else {
      // color: 원본 색 + 장르 색 살짝
      d[i] = d[i] * 0.85 + ar * 0.15;
      d[i + 1] = d[i + 1] * 0.85 + ag * 0.15;
      d[i + 2] = d[i + 2] * 0.85 + ab * 0.15;
    }
  }
  ctx.putImageData(data, 0, 0);
}

function drawParticles(ctx: CanvasRenderingContext2D, ps: Particle[], L: Look, t: number, chorus: boolean) {
  const c = L.accent;
  ctx.save();
  for (const pt of ps) {
    const tw = Math.abs(Math.sin(t * 1.5 + pt.ph));
    switch (L.particle) {
      case 'rain': {
        const y = (pt.y + t * pt.v) % (VH + 60) - 30;
        ctx.strokeStyle = `rgba(200,220,255,${0.15 + 0.2 * tw})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(pt.x, y);
        ctx.lineTo(pt.x - 4, y + 26);
        ctx.stroke();
        break;
      }
      case 'snow': {
        const y = (pt.y + t * pt.v * 1.5) % VH;
        ctx.fillStyle = `rgba(255,255,255,${0.35 + 0.4 * tw})`;
        ctx.beginPath();
        ctx.arc(pt.x + Math.sin(t * 0.8 + pt.ph) * 18, y, pt.r * 1.5, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'petals': {
        const y = (pt.y + t * pt.v * 2.2) % (VH + 40) - 20;
        const x = pt.x + Math.sin(t * 0.9 + pt.ph) * 40;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(t * 1.2 + pt.ph);
        ctx.fillStyle = `rgba(${c},${0.45 + 0.3 * tw})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, pt.r, pt.r * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        break;
      }
      case 'confetti': {
        const y = (pt.y + t * pt.v * 3) % (VH + 40) - 20;
        const x = pt.x + Math.sin(t * 2 + pt.ph) * 20;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(t * 3 + pt.ph);
        const hue = Math.floor((pt.ph / (Math.PI * 2)) * 360);
        ctx.fillStyle = `hsla(${hue},90%,62%,${chorus ? 0.95 : 0.7})`;
        ctx.fillRect(-pt.r / 2, -pt.r / 4, pt.r, pt.r / 2 + Math.abs(Math.sin(t * 4 + pt.ph)) * pt.r * 0.6);
        ctx.restore();
        break;
      }
      case 'stars': {
        const y = (pt.y - t * pt.v * 0.5 + VH * 10) % VH;
        const s = pt.r * (1.5 + 2.5 * tw) * (chorus ? 1.4 : 1);
        ctx.fillStyle = `rgba(255,255,255,${0.3 + 0.6 * tw})`;
        ctx.beginPath();
        ctx.moveTo(pt.x, y - s * 2);
        ctx.lineTo(pt.x + s * 0.4, y);
        ctx.lineTo(pt.x, y + s * 2);
        ctx.lineTo(pt.x - s * 0.4, y);
        ctx.closePath();
        ctx.moveTo(pt.x - s * 2, y);
        ctx.lineTo(pt.x, y + s * 0.4);
        ctx.lineTo(pt.x + s * 2, y);
        ctx.lineTo(pt.x, y - s * 0.4);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'sparks': {
        const life = (t * 0.9 + pt.ph) % 1.6;
        const y = VH - ((pt.y / VH) * 200 + life * pt.v * 6);
        ctx.fillStyle = `rgba(${c},${Math.max(0, 1 - life / 1.6)})`;
        ctx.fillRect(pt.x + Math.sin(life * 6 + pt.ph) * 12, y, 2.5, 6);
        break;
      }
      case 'bokeh': {
        const y = (pt.y - t * pt.v * 0.6 + VH * 10) % VH;
        const g = ctx.createRadialGradient(pt.x, y, 0, pt.x, y, pt.r * 4);
        g.addColorStop(0, `rgba(${c},${0.18 + 0.2 * tw})`);
        g.addColorStop(1, `rgba(${c},0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(pt.x, y, pt.r * 4, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      default: {
        const y = (pt.y - t * pt.v + VH * 10) % VH;
        ctx.fillStyle = `rgba(${c},${0.25 + 0.35 * tw})`;
        ctx.beginPath();
        ctx.arc(pt.x + Math.sin(t + pt.ph) * 10, y, pt.r * (chorus ? 1.4 : 1), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

function drawFrameStyle(ctx: CanvasRenderingContext2D, L: Look, t: number, beat: number, chorus: boolean) {
  const c = L.accent;
  ctx.save();
  if (L.frame === 'double') {
    ctx.strokeStyle = `rgba(${c},0.75)`;
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 24, VW - 48, VH - 48);
    ctx.lineWidth = 1;
    ctx.strokeStyle = `rgba(${c},0.35)`;
    ctx.strokeRect(34, 34, VW - 68, VH - 68);
  } else if (L.frame === 'marquee') {
    // 브로드웨이 극장 간판 전구
    const step = 40;
    const on = Math.floor(t * 4);
    const bulb = (x: number, y: number, k: number) => {
      const lit = (k + on) % 3 !== 0 || chorus;
      ctx.fillStyle = lit ? 'rgba(255,230,160,0.95)' : 'rgba(120,90,40,0.6)';
      ctx.shadowColor = lit ? 'rgba(255,210,120,0.9)' : 'transparent';
      ctx.shadowBlur = lit ? 12 : 0;
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fill();
    };
    let k = 0;
    for (let x = 28; x <= VW - 28; x += step) bulb(x, 28, k++), bulb(x, VH - 28, k++);
    for (let y = 28 + step; y < VH - 28; y += step) bulb(28, y, k++), bulb(VW - 28, y, k++);
  } else if (L.frame === 'cinema') {
    // 위아래 시네마 레터박스
    ctx.fillStyle = 'rgba(0,0,0,0.92)';
    ctx.fillRect(0, 0, VW, 70);
    ctx.fillRect(0, VH - 70, VW, 70);
  } else if (L.frame === 'neon') {
    const glow = 0.55 + 0.45 * Math.pow(1 - beat, 2);
    ctx.strokeStyle = `rgba(${c},${glow})`;
    ctx.shadowColor = `rgba(${c},0.9)`;
    ctx.shadowBlur = 24;
    ctx.lineWidth = 4;
    roundRectPath(ctx, 30, 30, VW - 60, VH - 60, 36);
    ctx.stroke();
  }
  ctx.restore();
}

function drawLyric(ctx: CanvasRenderingContext2D, L: Look, text: string, size: number, prog: number, since: number) {
  if (L.lyric === 'karaoke') return karaoke(ctx, text, VH * 0.77, size, prog, L.hi);
  ctx.save();
  if (L.lyric === 'pop') {
    // 화면 가운데 크게, 튀어오르며 등장
    const k = Math.min(1, since / 0.25);
    const s = 0.85 + 0.15 * (1 - Math.pow(1 - k, 3)) + (k < 1 ? 0 : 0.02 * Math.sin(since * 6));
    ctx.translate(VW / 2, VH * 0.46);
    ctx.scale(s, s);
    ctx.translate(-VW / 2, -VH * 0.46);
    karaoke(ctx, text, VH * 0.46, size + 10, prog, L.hi);
  } else if (L.lyric === 'editorial') {
    // 왼쪽 정렬 매거진 스타일
    ctx.font = `700 ${size}px ${SERIF}`;
    ctx.textAlign = 'left';
    const rows = wrap(ctx, text, VW - 150);
    rows.forEach((r, i) => {
      const k = Math.min(1, Math.max(0, (since - i * 0.15) / 0.35));
      ctx.globalAlpha = k;
      ctx.shadowColor = 'rgba(0,0,0,0.7)';
      ctx.shadowBlur = 12;
      ctx.fillStyle = i === 0 ? L.hi[0] : '#FFFFFF';
      ctx.fillText(r, 70 + (1 - k) * 30, VH * 0.27 + i * size * 1.3);
    });
    ctx.globalAlpha = 1;
    ctx.fillStyle = L.hi[1];
    ctx.shadowBlur = 0;
    ctx.fillRect(70, VH * 0.27 + rows.length * size * 1.3 - size * 0.4, 120 * Math.min(1, prog * 1.2), 6);
  } else {
    // 타자기: 한 글자씩
    const chars = [...text];
    const n = Math.min(chars.length, Math.floor(prog * chars.length * 1.15) + 1);
    const shown = chars.slice(0, n).join('');
    ctx.font = `600 ${size}px ${SERIF}`;
    const rows = wrap(ctx, shown, VW - 110);
    rows.forEach((r, i) => {
      ctx.shadowColor = 'rgba(0,0,0,0.8)';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(r, VW / 2, VH * 0.77 + i * size * 1.3);
    });
    if (Math.floor(since * 2.5) % 2 === 0 && n < chars.length) {
      const last = rows[rows.length - 1] ?? '';
      const w = ctx.measureText(last).width;
      ctx.fillStyle = L.hi[1];
      ctx.fillRect(VW / 2 + w / 2 + 6, VH * 0.77 + (rows.length - 1) * size * 1.3 - size * 0.8, 4, size * 0.9);
    }
  }
  ctx.restore();
}

function drawOpening(ctx: CanvasRenderingContext2D, L: Look, cover: number, accent: string) {
  if (L.open === 'curtain') return curtains(ctx, cover);
  ctx.save();
  if (L.open === 'iris') {
    // 원형으로 열리는 아이리스
    ctx.fillStyle = '#0B0A09';
    ctx.beginPath();
    ctx.rect(0, 0, VW, VH);
    ctx.arc(VW / 2, VH * 0.45, Math.hypot(VW, VH) * 0.6 * (1 - cover), 0, Math.PI * 2, true);
    ctx.fill('evenodd');
  } else if (L.open === 'flash') {
    // 조명이 번쩍 켜지듯
    ctx.fillStyle = cover > 0.6 ? '#0B0A09' : `rgba(${accent},${cover * 1.4})`;
    ctx.globalAlpha = cover > 0.6 ? 1 : cover / 0.6;
    ctx.fillRect(0, 0, VW, VH);
  } else {
    // 블라인드
    const n = 8;
    const h = VH / n;
    ctx.fillStyle = '#0B0A09';
    for (let i = 0; i < n; i++) ctx.fillRect(0, i * h, VW, h * cover);
  }
  ctx.restore();
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
