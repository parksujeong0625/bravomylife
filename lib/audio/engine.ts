// 브라우저 내장 Web Audio로 뮤지컬 넘버를 합성하는 데모 엔진.
// 반주(장르별 편곡) + 포먼트 필터 기반 보컬 멜로디를 OfflineAudioContext로 렌더링 → WAV Blob.
import type { GenreId, Libretto, LineTiming, VocalId } from '@/lib/types';
import { hashString, mulberry32 } from '@/lib/random';
import { encodeWav } from './wav';

interface GenreMusic {
  bpm: number;
  meter: 3 | 4;
  minor: boolean;
  root: number; // MIDI (C4=60)
  keyName: string;
  prog: number[]; // 스케일 디그리(0=I)
  swing: number; // 0~0.33
  style: GenreId;
}

export const GENRE_MUSIC: Record<GenreId, GenreMusic> = {
  romance: { bpm: 138, meter: 3, minor: false, root: 65, keyName: 'F major', prog: [0, 5, 3, 4], swing: 0, style: 'romance' },
  comedy: { bpm: 152, meter: 4, minor: false, root: 60, keyName: 'C major', prog: [0, 5, 1, 4], swing: 0.3, style: 'comedy' },
  drama: { bpm: 100, meter: 4, minor: false, root: 62, keyName: 'D major', prog: [0, 4, 5, 3], swing: 0, style: 'drama' },
  fantasy: { bpm: 104, meter: 4, minor: true, root: 64, keyName: 'E minor', prog: [0, 5, 2, 6], swing: 0, style: 'fantasy' },
  broadway: { bpm: 128, meter: 4, minor: false, root: 58, keyName: 'B♭ major', prog: [0, 5, 1, 4], swing: 0.18, style: 'broadway' },
  rock: { bpm: 142, meter: 4, minor: true, root: 57, keyName: 'A minor', prog: [0, 5, 2, 6], swing: 0, style: 'rock' },
  hiphop: { bpm: 92, meter: 4, minor: true, root: 57, keyName: 'A minor', prog: [0, 5, 3, 4], swing: 0.12, style: 'rock' },
  jazz: { bpm: 132, meter: 4, minor: false, root: 65, keyName: 'F major', prog: [1, 4, 0, 5], swing: 0.33, style: 'comedy' },
  kpop: { bpm: 124, meter: 4, minor: false, root: 62, keyName: 'D major', prog: [0, 4, 5, 3], swing: 0, style: 'broadway' },
  fairytale: { bpm: 112, meter: 3, minor: false, root: 67, keyName: 'G major', prog: [0, 3, 4, 0], swing: 0, style: 'fantasy' },
  trot: { bpm: 136, meter: 4, minor: true, root: 60, keyName: 'C minor', prog: [0, 3, 4, 0], swing: 0.1, style: 'comedy' },
  latin: { bpm: 118, meter: 4, minor: true, root: 62, keyName: 'D minor', prog: [0, 3, 4, 5], swing: 0, style: 'broadway' },
};

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const MINOR = [0, 2, 3, 5, 7, 8, 10];
const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

// 모음 포먼트 (F1,F2,F3) — 보컬 음색 변화를 위해 음표마다 순환
const VOWELS: Record<string, [number, number, number]> = {
  a: [800, 1150, 2900],
  o: [450, 800, 2830],
  e: [400, 1700, 2600],
  u: [350, 640, 2700],
  i: [300, 2000, 2800],
};
const VOWEL_KEYS = Object.keys(VOWELS);

export interface RenderOptions {
  genre: GenreId;
  vocal: VocalId;
  libretto: Libretto;
  sampleRate?: number;
  onProgress?: (r: number) => void;
}

export interface RenderResult {
  wav: Blob;
  duration: number;
  timings: LineTiming[];
  bpm: number;
  key: string;
}

export async function renderMusical(opts: RenderOptions): Promise<RenderResult> {
  const g = GENRE_MUSIC[opts.genre];
  const sr = opts.sampleRate ?? 24000;
  const beat = 60 / g.bpm;
  const bar = beat * g.meter;
  const scale = g.minor ? MINOR : MAJOR;
  const rng = mulberry32(hashString(opts.libretto.title + opts.genre + opts.vocal));

  // ── 타임라인: 인트로 2마디 → 가사 한 줄당 2마디 → 아웃트로 3마디
  const lines = opts.libretto.sections.flatMap((s, si) =>
    s.lines.map((l, li) => ({ ...l, section: s.type, si, li })),
  );
  // 약 30초 길이에 맞춰 인트로·아웃트로를 짧게
  const introBars = g.meter === 3 ? 3 : 1;
  const outroBars = g.meter === 3 ? 3 : 2;
  const totalBars = introBars + lines.length * 2 + outroBars;
  const duration = totalBars * bar + 2.5; // 잔향 꼬리
  const timings: LineTiming[] = lines.map((l, i) => ({
    lineId: l.id,
    start: (introBars + i * 2) * bar,
    end: (introBars + i * 2 + 2) * bar,
  }));

  const ctx = new OfflineAudioContext(1, Math.ceil(duration * sr), sr);

  // ── 마스터 체인: 버스 → (드라이 + 리버브) → 컴프레서 → 출력
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.ratio.value = 4;
  comp.attack.value = 0.005;
  comp.release.value = 0.2;
  const master = ctx.createGain();
  master.gain.value = 0.9;
  comp.connect(master).connect(ctx.destination);

  const reverb = ctx.createConvolver();
  reverb.buffer = makeImpulse(ctx, g.style === 'rock' ? 1.4 : 2.6, sr);
  const wet = ctx.createGain();
  wet.gain.value = g.style === 'rock' ? 0.18 : 0.32;
  reverb.connect(wet).connect(comp);

  const bus = (gain: number, send = 0.6) => {
    const n = ctx.createGain();
    n.gain.value = gain;
    n.connect(comp);
    const s = ctx.createGain();
    s.gain.value = send;
    n.connect(s).connect(reverb);
    return n;
  };
  const padBus = bus(0.16, 0.9);
  const keysBus = bus(0.22, 0.6);
  const bassBus = bus(0.34, 0.1);
  const drumBus = bus(0.42, 0.15);
  const vocalBus = bus(0.5, 0.55);

  const noise = makeNoise(ctx, sr);

  // ── 화성
  const degreeToMidi = (deg: number, base: number) => {
    const oct = Math.floor(deg / 7);
    const d = ((deg % 7) + 7) % 7;
    return base + scale[d] + oct * 12;
  };
  const chordAt = (barIdx: number) => g.prog[((barIdx % g.prog.length) + g.prog.length) % g.prog.length];
  const triad = (deg: number, base: number) => [0, 2, 4].map((o) => degreeToMidi(deg + o, base));

  // 섹션별 다이내믹
  const barSection = (b: number) => {
    const li = Math.floor((b - introBars) / 2);
    if (b < introBars) return 'intro';
    if (li >= lines.length) return 'outro';
    return lines[li].section;
  };
  const energy = (sec: string) =>
    sec === 'chorus' || sec === 'finale' ? 1 : sec === 'outro' ? 0.9 : sec === 'intro' ? 0.55 : 0.7;

  const sw = (beatPos: number) => {
    // 스윙: 8분음 뒷박을 늦춤
    const frac = beatPos % 1;
    return frac === 0.5 ? beatPos + g.swing * 0.5 : beatPos;
  };

  // ── 반주
  for (let b = 0; b < totalBars; b++) {
    const t0 = b * bar;
    const sec = barSection(b);
    const e = energy(sec);
    const isLast = b === totalBars - 1;
    const deg = isLast ? 0 : chordAt(b - introBars);
    const chord = triad(deg, g.root - 12);
    const bassNote = degreeToMidi(deg, g.root - 24);
    const T = (beatPos: number) => t0 + sw(beatPos) * beat;

    // 패드 (현악/콰이어)
    if (g.style !== 'rock' || sec === 'chorus' || sec === 'finale') {
      for (const m of chord) pad(ctx, padBus, mtof(m + 12), t0, bar * (isLast ? 2.2 : 1.02), 0.5 * e, g.style === 'fantasy');
    }

    switch (g.style) {
      case 'romance':
        pluck(ctx, bassBus, mtof(bassNote), T(0), beat * 0.9, 0.9 * e, 'triangle');
        if (!isLast) for (const bt of [1, 2]) for (const m of chord) piano(ctx, keysBus, mtof(m + 12), T(bt), beat * 0.7, 0.35 * e);
        else for (const m of chord) piano(ctx, keysBus, mtof(m + 12), T(0), bar * 2, 0.5);
        break;
      case 'comedy': {
        const walk = [0, 2, 4, 5].map((o) => degreeToMidi(deg + (o === 5 ? 3 : o), g.root - 24));
        for (let bt = 0; bt < 4; bt++) pluck(ctx, bassBus, mtof(walk[bt]), T(bt), beat * 0.6, 0.85 * e, 'triangle');
        if (!isLast) for (const bt of [1, 3]) for (const m of chord) piano(ctx, keysBus, mtof(m + 12), T(bt), beat * 0.35, 0.4 * e);
        for (let k = 0; k < 8; k++) hat(ctx, drumBus, noise, T(k / 2), 0.12 * e);
        for (const bt of [1, 3]) snare(ctx, drumBus, noise, T(bt), 0.35 * e);
        break;
      }
      case 'drama':
        pluck(ctx, bassBus, mtof(bassNote), T(0), bar, 0.7 * e, 'sine');
        if (!isLast) {
          const arp = [chord[0], chord[1], chord[2], chord[0] + 12, chord[2], chord[1], chord[2], chord[0] + 12];
          arp.forEach((m, k) => piano(ctx, keysBus, mtof(m + 12), T(k / 2), beat * 1.4, 0.32 * e));
        } else for (const m of chord) piano(ctx, keysBus, mtof(m + 12), T(0), bar * 2, 0.5);
        if (sec === 'chorus' || sec === 'finale') for (const bt of [0, 2]) kick(ctx, drumBus, T(bt), 0.5);
        break;
      case 'fantasy':
        pluck(ctx, bassBus, mtof(bassNote), T(0), bar, 0.7 * e, 'sine');
        if (!isLast) {
          const arp = [chord[0], chord[1], chord[2], chord[0] + 12, chord[1] + 12, chord[2], chord[1], chord[0] + 12];
          arp.forEach((m, k) => bell(ctx, keysBus, mtof(m + 24), T(k / 2), 1.2, 0.22 * e));
        } else for (const m of chord) bell(ctx, keysBus, mtof(m + 24), T(0), 3, 0.3);
        if (sec === 'chorus' || sec === 'finale') kick(ctx, drumBus, T(0), 0.6, 60);
        break;
      case 'broadway': {
        const walk = [0, 2, 4, 6].map((o) => degreeToMidi(deg + o, g.root - 24));
        for (let bt = 0; bt < 4; bt++) pluck(ctx, bassBus, mtof(walk[bt]), T(bt), beat * 0.7, 0.8 * e, 'triangle');
        if (!isLast) for (const bt of [0, 1.5]) for (const m of chord) brass(ctx, keysBus, mtof(m + 12), T(bt), beat * 0.45, 0.32 * e);
        else for (const m of chord) brass(ctx, keysBus, mtof(m + 12), T(0), bar * 1.6, 0.4);
        for (let k = 0; k < 8; k++) hat(ctx, drumBus, noise, T(k / 2), 0.1 * e);
        for (const bt of [0, 2]) kick(ctx, drumBus, T(bt), 0.7 * e);
        for (const bt of [1, 3]) snare(ctx, drumBus, noise, T(bt), 0.45 * e);
        break;
      }
      case 'rock': {
        const pc = [bassNote + 12, bassNote + 19];
        if (!isLast) for (let k = 0; k < 8; k++) power(ctx, keysBus, pc.map(mtof), T(k / 2), beat * 0.45, (k % 2 ? 0.28 : 0.36) * e);
        else power(ctx, keysBus, pc.map(mtof), T(0), bar * 2, 0.45);
        for (let k = 0; k < 8; k++) pluck(ctx, bassBus, mtof(bassNote), T(k / 2), beat * 0.45, 0.8 * e, 'sawtooth');
        for (let k = 0; k < 8; k++) hat(ctx, drumBus, noise, T(k / 2), 0.14 * e);
        for (const bt of [0, 2, 2.5]) kick(ctx, drumBus, T(bt), 0.9 * e);
        for (const bt of [1, 3]) snare(ctx, drumBus, noise, T(bt), 0.6 * e);
        break;
      }
    }
  }

  // ── 보컬 멜로디
  const singerA = opts.vocal === 'male' ? 'male' : 'female';
  const singerB = singerA === 'male' ? 'female' : 'male';
  const voices = {
    male: makeVoice(ctx, vocalBus, 'male'),
    female: makeVoice(ctx, vocalBus, 'female'),
  };
  const melodyCache = new Map<string, Note[]>();

  lines.forEach((line, i) => {
    const start = timings[i].start;
    // 후렴은 같은 멜로디가 반복되도록 섹션 타입+줄 번호로 캐시
    const cacheKey = line.section === 'chorus' ? `chorus-${line.li}` : `${line.si}-${line.li}`;
    let notes = melodyCache.get(cacheKey);
    if (!notes) {
      notes = composeLine(line.text, rng, {
        meter: g.meter,
        chordDegrees: [chordAt(i * 2), chordAt(i * 2 + 1)],
        scale,
        lift: line.section === 'chorus' || line.section === 'finale' ? 2 : 0,
        lastLine: i === lines.length - 1,
      });
      melodyCache.set(cacheKey, notes);
    }
    const sing = (who: 'male' | 'female', transpose: number, gain: number) => {
      const base = who === 'male' ? g.root - 12 : g.root;
      for (const n of notes!) {
        const midi = degreeToMidi(n.deg, base) + transpose;
        voices[who].note(mtof(midi), start + n.t * beat, n.d * beat, gain, n.vowel);
      }
    };
    if (line.singer === 'A') sing(singerA, 0, 1);
    else if (line.singer === 'B') sing(singerB, 0, 1);
    else {
      sing(singerA, 0, 0.8);
      sing(singerB, 0, 0.7); // 남·여 옥타브 유니즌 하모니
    }
  });

  // ── 진행률 보고 (지원 브라우저에서만)
  const steps = 10;
  if (opts.onProgress && 'suspend' in ctx) {
    for (let k = 1; k < steps; k++) {
      const at = Math.floor(((duration * k) / steps) * sr / 128) * 128 / sr;
      ctx
        .suspend(at)
        .then(() => {
          opts.onProgress!(k / steps);
          ctx.resume();
        })
        .catch(() => {});
    }
  }

  const buffer = await ctx.startRendering();
  opts.onProgress?.(1);
  return { wav: encodeWav(buffer), duration, timings, bpm: g.bpm, key: g.keyName };
}

// ───────────────────────────── 멜로디 작곡 ─────────────────────────────
interface Note {
  t: number; // 줄 시작 기준 박 위치
  d: number; // 길이(박)
  deg: number; // 스케일 디그리
  vowel: string;
}

function composeLine(
  text: string,
  rng: () => number,
  o: { meter: number; chordDegrees: number[]; scale: number[]; lift: number; lastLine: boolean },
): Note[] {
  const syllables = text.replace(/[\s,.!?…'’"、。！？—:–-]/g, '').length;
  const totalEighths = o.meter * 4 - 2; // 2마디 중 마지막 1박은 숨쉬기
  let count = Math.max(5, Math.min(totalEighths - 2, Math.round(syllables * 0.7)));
  const durs = new Array(count).fill(1);
  let remaining = totalEighths - count;
  const lastExtra = Math.min(remaining, o.meter === 3 ? 3 : 4);
  durs[count - 1] += lastExtra;
  remaining -= lastExtra;
  while (remaining > 0) {
    const k = Math.floor(rng() * (count - 1));
    durs[k] += 1;
    remaining--;
  }
  const notes: Note[] = [];
  let t = 0;
  let deg = o.lift + [0, 2, 4][Math.floor(rng() * 3)];
  const vowelSeed = Math.floor(rng() * 5);
  for (let k = 0; k < count; k++) {
    const barIdx = t / 2 >= o.meter ? 1 : 0;
    const chordDeg = o.chordDegrees[barIdx];
    const chordTones = [chordDeg, chordDeg + 2, chordDeg + 4].map((d) => d % 7);
    const strong = (t * 2) % (o.meter === 3 ? 6 : 4) === 0;
    if (k > 0) deg += [-2, -1, -1, 1, 1, 2, 0][Math.floor(rng() * 7)];
    if (strong || k === count - 1) {
      // 강박·끝음은 코드톤으로
      const pc = ((deg % 7) + 7) % 7;
      let best = deg;
      let bestDist = 9;
      for (const ct of chordTones) {
        for (const cand of [deg - pc + ct, deg - pc + ct - 7, deg - pc + ct + 7]) {
          const dist = Math.abs(cand - deg);
          if (dist < bestDist) {
            bestDist = dist;
            best = cand;
          }
        }
      }
      deg = best;
    }
    if (k === count - 1 && o.lastLine) deg = 7; // 마지막은 으뜸음 한 옥타브 위로 피날레
    deg = Math.max(-2 + o.lift, Math.min(9 + o.lift / 2, deg));
    notes.push({ t: t / 2, d: (durs[k] / 2) * 0.95, deg, vowel: VOWEL_KEYS[(vowelSeed + k) % 5] });
    t += durs[k];
  }
  return notes;
}

// ───────────────────────────── 악기 ─────────────────────────────
function env(ctx: BaseAudioContext, dest: AudioNode, t: number, a: number, d: number, peak: number, rel = 0.08) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + a);
  g.gain.setTargetAtTime(0, t + Math.max(a, d - rel), rel / 3);
  g.connect(dest);
  return g;
}

function osc(ctx: BaseAudioContext, type: OscillatorType, f: number, t: number, len: number, dest: AudioNode, detune = 0) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.value = f;
  o.detune.value = detune;
  o.connect(dest);
  o.start(t);
  o.stop(t + len + 0.4);
  return o;
}

function pad(ctx: BaseAudioContext, dest: AudioNode, f: number, t: number, len: number, v: number, choir: boolean) {
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = choir ? 1600 : 1100;
  const g = env(ctx, lp, t, len * 0.3, len, v * 0.3, len * 0.3);
  lp.connect(dest);
  osc(ctx, 'sawtooth', f, t, len, g, -8);
  osc(ctx, 'sawtooth', f, t, len, g, 8);
}

function piano(ctx: BaseAudioContext, dest: AudioNode, f: number, t: number, len: number, v: number) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(v, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0008, t + len + 0.3);
  g.connect(dest);
  osc(ctx, 'triangle', f, t, len, g);
  const h = ctx.createGain();
  h.gain.value = 0.25;
  h.connect(g);
  osc(ctx, 'sine', f * 2, t, len, h);
}

function bell(ctx: BaseAudioContext, dest: AudioNode, f: number, t: number, len: number, v: number) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.0005, t + len);
  g.connect(dest);
  osc(ctx, 'sine', f, t, len, g);
  const h = ctx.createGain();
  h.gain.value = 0.3;
  h.connect(g);
  osc(ctx, 'sine', f * 2.76, t, len * 0.5, h);
}

function pluck(ctx: BaseAudioContext, dest: AudioNode, f: number, t: number, len: number, v: number, type: OscillatorType) {
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(type === 'sawtooth' ? 900 : 1400, t);
  lp.frequency.exponentialRampToValueAtTime(220, t + len);
  lp.connect(dest);
  const g = env(ctx, lp, t, 0.008, len, v, 0.06);
  osc(ctx, type, f, t, len, g);
}

function brass(ctx: BaseAudioContext, dest: AudioNode, f: number, t: number, len: number, v: number) {
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(600, t);
  lp.frequency.linearRampToValueAtTime(2600, t + 0.06);
  lp.frequency.setTargetAtTime(1200, t + 0.08, 0.1);
  lp.connect(dest);
  const g = env(ctx, lp, t, 0.03, len, v, 0.08);
  osc(ctx, 'sawtooth', f, t, len, g, -4);
  osc(ctx, 'sawtooth', f, t, len, g, 5);
}

let curveCache: Float32Array | null = null;
function power(ctx: BaseAudioContext, dest: AudioNode, fs: number[], t: number, len: number, v: number) {
  if (!curveCache) {
    curveCache = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) {
      const x = (i / 1023) * 2 - 1;
      curveCache[i] = Math.tanh(x * 6);
    }
  }
  const ws = ctx.createWaveShaper();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ws.curve = curveCache as any;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 2400;
  const g = env(ctx, dest, t, 0.005, len, v * 0.5, 0.04);
  ws.connect(lp).connect(g);
  const pre = ctx.createGain();
  pre.gain.value = 0.5;
  pre.connect(ws);
  for (const f of fs) osc(ctx, 'sawtooth', f, t, len, pre);
}

function kick(ctx: BaseAudioContext, dest: AudioNode, t: number, v: number, low = 48) {
  const o = ctx.createOscillator();
  o.frequency.setValueAtTime(140, t);
  o.frequency.exponentialRampToValueAtTime(low, t + 0.12);
  const g = ctx.createGain();
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
  o.connect(g).connect(dest);
  o.start(t);
  o.stop(t + 0.4);
}

function snare(ctx: BaseAudioContext, dest: AudioNode, noise: AudioBuffer, t: number, v: number) {
  const s = ctx.createBufferSource();
  s.buffer = noise;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 1800;
  bp.Q.value = 0.8;
  const g = ctx.createGain();
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
  s.connect(bp).connect(g).connect(dest);
  s.start(t, Math.random() * 0.5, 0.2);
}

function hat(ctx: BaseAudioContext, dest: AudioNode, noise: AudioBuffer, t: number, v: number) {
  const s = ctx.createBufferSource();
  s.buffer = noise;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 7000;
  const g = ctx.createGain();
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
  s.connect(hp).connect(g).connect(dest);
  s.start(t, Math.random() * 0.5, 0.06);
}

// ───────────────────────────── 보컬 ─────────────────────────────
function makeVoice(ctx: BaseAudioContext, dest: AudioNode, kind: 'male' | 'female') {
  // 소스 → 3개의 병렬 포먼트 밴드패스 → 출력
  const input = ctx.createGain();
  const out = ctx.createGain();
  out.gain.value = kind === 'male' ? 1.25 : 1.0;
  out.connect(dest);
  const shift = kind === 'female' ? 1.15 : 0.92;
  const bands = [0, 1, 2].map((i) => {
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = [6, 8, 10][i];
    const g = ctx.createGain();
    g.gain.value = [1, 0.6, 0.25][i];
    input.connect(f).connect(g).connect(out);
    return f;
  });
  // 약간의 원음(숨소리 대신 밝기)
  const dry = ctx.createBiquadFilter();
  dry.type = 'lowpass';
  dry.frequency.value = 3000;
  const dg = ctx.createGain();
  dg.gain.value = 0.05;
  input.connect(dry).connect(dg).connect(out);

  let lastF = 0;
  return {
    note(f: number, t: number, len: number, v: number, vowel: string) {
      const fm = VOWELS[vowel];
      bands.forEach((b, i) => b.frequency.setTargetAtTime(fm[i] * shift, t, 0.03));

      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v * 0.9, t + 0.05);
      g.gain.setValueAtTime(v * 0.9, t + Math.max(0.05, len - 0.08));
      g.gain.linearRampToValueAtTime(0, t + len + 0.04);
      g.connect(input);

      const lfo = ctx.createOscillator();
      lfo.frequency.value = 5.4;
      const depth = ctx.createGain();
      depth.gain.setValueAtTime(0, t);
      if (len > 0.35) depth.gain.linearRampToValueAtTime(f * 0.012, t + Math.min(len, 0.6));
      lfo.connect(depth);
      lfo.start(t);
      lfo.stop(t + len + 0.1);

      for (const det of [-6, 6]) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        // 레가토: 직전 음에서 살짝 미끄러져 올라옴
        if (lastF && Math.abs(lastF - f) / f < 0.5) {
          o.frequency.setValueAtTime(lastF, t);
          o.frequency.setTargetAtTime(f, t, 0.025);
        } else o.frequency.setValueAtTime(f, t);
        o.detune.value = det;
        depth.connect(o.frequency);
        o.connect(g);
        o.start(t);
        o.stop(t + len + 0.1);
      }
      lastF = f;
    },
  };
}

// ───────────────────────────── 유틸 ─────────────────────────────
function makeNoise(ctx: BaseAudioContext, sr: number) {
  const b = ctx.createBuffer(1, sr, sr);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}

function makeImpulse(ctx: BaseAudioContext, seconds: number, sr: number) {
  const len = Math.floor(seconds * sr);
  const b = ctx.createBuffer(1, len, sr);
  const d = b.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  return b;
}
