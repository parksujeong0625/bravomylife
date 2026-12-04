'use client';
import { useEffect, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import type { GenreId } from '@/lib/types';
import { GenreIcon, GhostButton, GoldButton, StageArt } from '../ui';

const GENRES: GenreId[] = ['romance', 'comedy', 'drama', 'fantasy', 'broadway', 'rock'];

export default function Home({ onStart, onLibrary }: { onStart: () => void; onLibrary: () => void }) {
  const { t } = useI18n();
  const [live, setLive] = useState<boolean | null>(null);
  useEffect(() => {
    fetch('/api/music', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { ready: false }))
      .then((j: { ready?: boolean }) => setLive(!!j.ready))
      .catch(() => setLive(false));
  }, []);
  return (
    <div className="flex flex-1 flex-col pb-[calc(var(--safe-bottom)+28px)]">
      {/* 히어로: 마키 조명이 둘러싼 무대 */}
      <section className="relative px-5 pt-2">
        <div className="relative overflow-hidden rounded-[28px] border border-gold/25 bg-ink-2">
          <div className="absolute inset-x-4 top-3 z-10 flex justify-between">
            {Array.from({ length: 14 }, (_, i) => (
              <span key={i} className="bulb" style={{ animationDelay: `${(i % 4) * 0.4}s` }} />
            ))}
          </div>
          <StageArt className="block w-full" />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink via-ink/80 to-transparent px-6 pb-5 pt-16 text-center">
            <p className="font-display text-[12px] italic tracking-[0.3em] text-gold/80">{t.slogan}</p>
          </div>
        </div>
      </section>

      <section className="animate-rise px-6 pt-7 text-center">
        <h1 className="whitespace-pre-line font-serif text-[30px] font-bold leading-[1.25] text-ivory [text-wrap:balance]">{t.heroLead}</h1>
        <p className="mx-auto mt-4 max-w-[340px] text-[15px] leading-relaxed text-ivory-dim">{t.heroSub}</p>
      </section>

      <section className="space-y-3 px-6 pt-7">
        <GoldButton onClick={onStart}>
          {t.ctaStart}
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </GoldButton>
        <GhostButton onClick={onLibrary} className="w-full">
          {t.ctaLibrary}
        </GhostButton>
        {live !== null && (
          <p className="flex items-center justify-center gap-2 pt-1 text-[12px] text-ivory-mute">
            <span className={`h-2 w-2 rounded-full ${live ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,.8)]' : 'bg-ivory-mute'}`} />
            {live ? t.engineLive : t.engineDemo}
          </p>
        )}
      </section>

      {/* 장르 리본 */}
      <section className="pt-9">
        <div className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto px-6">
          {GENRES.map((g) => (
            <div key={g} className="card flex min-w-[118px] snap-start flex-col items-center gap-2 px-3 py-4">
              <GenreIcon id={g} className="h-7 w-7 text-gold" />
              <span className="font-serif text-[14px] font-bold text-ivory">{t.genres[g].name}</span>
              <span className="text-center text-[11.5px] leading-snug text-ivory-mute">{t.genres[g].desc}</span>
            </div>
          ))}
        </div>
      </section>

      {/* 진행 방법 */}
      <section className="px-6 pt-9">
        <div className="gold-line mb-6 opacity-60" />
        <h2 className="mb-4 text-center font-serif text-[18px] font-bold text-ivory">{t.howTitle}</h2>
        <ol className="grid grid-cols-4 gap-2">
          {t.how.map((h, i) => (
            <li key={h} className="flex flex-col items-center gap-2 text-center">
              <span className="flex h-10 w-10 items-center justify-center rounded-full border border-gold/50 font-display text-[15px] text-gold">
                {['I', 'II', 'III', 'IV'][i]}
              </span>
              <span className="text-[12px] leading-snug text-ivory-dim">{h}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
