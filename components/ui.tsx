'use client';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { localeLabels, locales, useI18n } from '@/lib/i18n';
import type { GenreId, VocalId } from '@/lib/types';

export function GoldButton({ className = '', children, ...p }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...p}
      className={`relative h-14 w-full overflow-hidden rounded-2xl bg-gold-grad px-6 text-[16px] font-bold tracking-wide text-white shadow-[0_8px_30px_-8px_rgba(238,48,48,.6)] transition active:scale-[.98] disabled:opacity-40 disabled:shadow-none ${className}`}
    >
      <span className="pointer-events-none absolute inset-0 animate-shimmer bg-[linear-gradient(110deg,transparent_30%,rgba(255,255,255,.45)_50%,transparent_70%)] bg-[length:200%_100%]" />
      <span className="relative flex items-center justify-center gap-2">{children}</span>
    </button>
  );
}

export function GhostButton({ className = '', children, ...p }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...p}
      className={`flex h-12 items-center justify-center gap-2 rounded-2xl border border-ink-line bg-white px-5 text-[15px] font-semibold text-ivory transition active:scale-[.98] active:bg-ink-2 disabled:opacity-40 ${className}`}
    >
      {children}
    </button>
  );
}

export function Header({ onHome, right }: { onHome?: () => void; right?: ReactNode }) {
  const { locale, setLocale, t } = useI18n();
  return (
    <header className="sticky top-0 z-30 flex items-center justify-between bg-white/85 px-5 pb-3 pt-[calc(var(--safe-top)+12px)] backdrop-blur-md">
      <button onClick={onHome} className="flex min-w-0 shrink items-center gap-1.5" aria-label={t.brand}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="brand/casty-logo.png" alt="Casty" className="h-8 w-auto shrink-0 -rotate-3" />
        <span className="whitespace-nowrap text-[17px] font-black tracking-tight text-ivory">Stage</span>
        <span className="rounded-full bg-gold px-1.5 py-[1px] text-[10px] font-black uppercase tracking-wide text-white">beta</span>
      </button>
      <div className="flex shrink-0 items-center gap-1">
        {right}
        <label className="relative">
          <span className="sr-only">{t.language}</span>
          <select
            value={locale}
            onChange={(e) => setLocale(e.target.value as typeof locale)}
            className="h-9 appearance-none rounded-full border border-ink-line bg-ink-3 pl-3 pr-7 text-[13px] text-ivory-dim outline-none focus:border-gold/60"
          >
            {locales.map((l) => (
              <option key={l} value={l}>
                {localeLabels[l]}
              </option>
            ))}
          </select>
          <svg className="pointer-events-none absolute right-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-ivory-mute" viewBox="0 0 12 12">
            <path d="M2 4l4 4 4-4" stroke="currentColor" fill="none" strokeWidth="1.5" />
          </svg>
        </label>
      </div>
    </header>
  );
}

export function StepBar({ step, total, onBack }: { step: number; total: number; onBack: () => void }) {
  const { t } = useI18n();
  return (
    <div className="flex items-center gap-3 px-5 pb-2 pt-1">
      <button onClick={onBack} className="-ml-2 flex h-11 w-11 items-center justify-center rounded-full text-ivory-dim active:bg-ink-3" aria-label={t.back}>
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M15 18l-6-6 6-6" />
        </svg>
      </button>
      <div className="flex flex-1 gap-1.5">
        {Array.from({ length: total }, (_, i) => (
          <div key={i} className={`h-[3px] flex-1 rounded-full transition-colors duration-500 ${i < step ? 'bg-gold' : 'bg-ink-line'}`} />
        ))}
      </div>
      <span className="font-display text-[12px] tracking-[0.2em] text-gold/80">{t.stepOf(step, total)}</span>
    </div>
  );
}

export function Toast({ message }: { message: string | null }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`pointer-events-none fixed inset-x-0 bottom-[calc(var(--safe-bottom)+96px)] z-50 flex justify-center px-6 transition-all duration-300 ${
        message ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0'
      }`}
    >
      <div className="max-w-sm rounded-2xl bg-ivory/95 px-4 py-3 text-center text-[14px] text-white shadow-2xl backdrop-blur">
        {message}
      </div>
    </div>
  );
}

// ───────── 아이콘 ─────────
export function Mask({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
      <path d="M4 7c4 2 9 2 12 0 3 2 8 2 12 0 0 8-2 16-12 18C6 23 4 15 4 7z" />
      <path d="M9 13c1.2-1 3-1 4 0M19 13c1.2-1 3-1 4 0M11 19c3 2 7 2 10 0" strokeLinecap="round" />
    </svg>
  );
}

const GENRE_PATHS: Record<GenreId, ReactNode> = {
  romance: <path d="M16 26s-9-5.6-9-12a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 6.4-9 12-9 12z" />,
  comedy: (
    <>
      <circle cx="16" cy="16" r="10" />
      <path d="M11 13h.01M21 13h.01M10.5 18c3 4 8 4 11 0" strokeLinecap="round" />
    </>
  ),
  drama: <path d="M16 5c3 5 7 8.5 7 13a7 7 0 0 1-14 0c0-4.5 4-8 7-13z" />,
  fantasy: <path d="M16 4l2.6 7.4L26 14l-7.4 2.6L16 24l-2.6-7.4L6 14l7.4-2.6zM25 22l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1z" />,
  broadway: (
    <>
      <path d="M16 4l3.5 7 7.5 1-5.5 5.2 1.4 7.6L16 21.2 9.1 24.8l1.4-7.6L5 12l7.5-1z" />
    </>
  ),
  rock: <path d="M18 3L8 18h7l-2 11 11-16h-7z" />,
  hiphop: (
    <>
      <rect x="11" y="4" width="10" height="15" rx="5" />
      <path d="M8 15a8 8 0 0 0 16 0M16 23v5M11 28h10" strokeLinecap="round" />
    </>
  ),
  jazz: <path d="M6 20c4 0 6-3 8-7l4-7h4l-3 6c4 1 6 4 6 7a5 5 0 0 1-10 0c0-2 1-3 2-4-3 4-6 6-11 6z" />,
  kpop: (
    <>
      <path d="M16 3l1.8 5.2L23 10l-5.2 1.8L16 17l-1.8-5.2L9 10l5.2-1.8z" />
      <path d="M7 27c2-5 5-7 9-7s7 2 9 7" strokeLinecap="round" />
    </>
  ),
  fairytale: <path d="M6 28V14l4-4 4 4v-6l2-3 2 3v6l4-4 4 4v14zM14 28v-6h4v6" />,
  trot: (
    <>
      <circle cx="11" cy="23" r="4" />
      <circle cx="23" cy="20" r="4" />
      <path d="M15 23V7l12-3v16" />
    </>
  ),
  latin: <path d="M16 4c4 3 6 7 6 11a6 6 0 0 1-12 0c0-4 2-8 6-11zM16 21v7M12 28h8" strokeLinecap="round" />,
};

export function GenreIcon({ id, className = '' }: { id: GenreId; className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
      {GENRE_PATHS[id]}
    </svg>
  );
}

export function VocalIcon({ id, className = '' }: { id: VocalId; className?: string }) {
  const mic = (x: number) => (
    <g key={x} transform={`translate(${x} 0)`}>
      <rect x="-3.5" y="5" width="7" height="12" rx="3.5" />
      <path d="M-6.5 13a6.5 6.5 0 0 0 13 0M0 19.5V25M-3.5 25h7" strokeLinecap="round" />
    </g>
  );
  return (
    <svg viewBox="0 0 32 32" className={className} fill="none" stroke="currentColor" strokeWidth="1.6">
      {id === 'duet' ? [mic(10), mic(22)] : mic(16)}
      {id === 'male' && <path d="M24 6l3-3M27 3h-3M27 3v3" strokeLinecap="round" />}
      {id === 'female' && <path d="M25 4.5a2 2 0 1 1 0 .01M25 7v3M23.5 8.5h3" strokeLinecap="round" />}
    </svg>
  );
}

/** 히어로/로딩 화면의 무대 일러스트 (블랙 벨벳 커튼 + 골드 프로시니엄 + 스포트라이트) */
export function StageArt({ lit = true, className = '' }: { lit?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 360 300" className={className} role="img" aria-hidden>
      <defs>
        <linearGradient id="sa-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F8E7AE" />
          <stop offset=".5" stopColor="#D4AF37" />
          <stop offset="1" stopColor="#8F6D1A" />
        </linearGradient>
        <linearGradient id="sa-beam" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFF1C9" stopOpacity=".75" />
          <stop offset="1" stopColor="#D4AF37" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="sa-floor" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#FFE8B0" stopOpacity=".7" />
          <stop offset="1" stopColor="#FFE8B0" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="sa-velvet" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#1a1512" />
          <stop offset=".5" stopColor="#2b221b" />
          <stop offset="1" stopColor="#120f0d" />
        </linearGradient>
        <pattern id="sa-fold" width="18" height="300" patternUnits="userSpaceOnUse">
          <rect width="18" height="300" fill="url(#sa-velvet)" />
        </pattern>
      </defs>
      {/* 무대 바닥 */}
      <path d="M20 250 L340 250 L360 300 L0 300Z" fill="#141110" />
      <path d="M20 250 L340 250" stroke="url(#sa-gold)" strokeWidth="1.2" />
      {/* 스포트라이트 */}
      <g className={lit ? 'transition-opacity duration-1000' : 'opacity-0 transition-opacity duration-1000'}>
        <path d="M168 0 L192 0 L250 252 L110 252Z" fill="url(#sa-beam)" />
        <ellipse cx="180" cy="252" rx="78" ry="14" fill="url(#sa-floor)" />
      </g>
      {/* 주인공 실루엣 */}
      <g fill="#0B0A09">
        <circle cx="180" cy="168" r="11" />
        <path d="M166 183 Q152 186 140 160 L145 157 Q156 176 168 178 L192 178 Q204 176 215 157 L220 160 Q208 186 194 183 L198 250 L162 250Z" />
      </g>
      {/* 커튼 */}
      <path d="M0 0 H92 Q70 120 96 250 H0Z" fill="url(#sa-fold)" />
      <path d="M268 0 H360 V250 H264 Q290 120 268 0Z" fill="url(#sa-fold)" />
      {[18, 40, 62, 80].map((x) => (
        <path key={x} d={`M${x} 0 Q${x - 6} 125 ${x + 4} 250`} stroke="#000" strokeOpacity=".35" strokeWidth="5" fill="none" />
      ))}
      {[284, 304, 322, 342].map((x) => (
        <path key={x} d={`M${x} 0 Q${x + 6} 125 ${x - 4} 250`} stroke="#000" strokeOpacity=".35" strokeWidth="5" fill="none" />
      ))}
      <path d="M92 0 Q70 120 96 250" stroke="url(#sa-gold)" strokeWidth="1.4" fill="none" />
      <path d="M268 0 Q290 120 264 250" stroke="url(#sa-gold)" strokeWidth="1.4" fill="none" />
      {/* 상단 밸런스 + 술 */}
      <path d="M0 0 H360 V26 Q330 40 300 26 Q270 40 240 26 Q210 40 180 26 Q150 40 120 26 Q90 40 60 26 Q30 40 0 26Z" fill="#1d1814" />
      <path d="M0 26 Q30 40 60 26 Q90 40 120 26 Q150 40 180 26 Q210 40 240 26 Q270 40 300 26 Q330 40 360 26" stroke="url(#sa-gold)" strokeWidth="1.6" fill="none" />
      {[60, 120, 180, 240, 300].map((x) => (
        <g key={x}>
          <line x1={x} y1="26" x2={x} y2="40" stroke="#D4AF37" strokeWidth="1" />
          <path d={`M${x - 3} 40 h6 l-1 8 h-4z`} fill="url(#sa-gold)" />
        </g>
      ))}
    </svg>
  );
}

/** Casty 캐릭터 일러스트 (사업소개서 에셋) */
export function CastyCharacters({ variant = 'seats', className = '' }: { variant?: 'seats' | 'lobby'; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={variant === 'seats' ? 'brand/characters-seats.webp' : 'brand/characters-lobby.webp'}
      alt="Casty 캐릭터"
      className={className}
      draggable={false}
    />
  );
}
