'use client';
import { useEffect, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { actorReady } from '@/lib/providers/actor';
import { listShows, showsReady, type ShowCard } from '@/lib/shows';
import { ShowTile } from './Gallery';
import type { GenreId } from '@/lib/types';
import { CastyCharacters, GenreIcon, GhostButton, GoldButton } from '../ui';

const GENRES: GenreId[] = ['romance', 'comedy', 'drama', 'fantasy', 'broadway', 'rock', 'hiphop', 'jazz', 'kpop', 'fairytale', 'trot', 'latin'];

export default function Home({
  onStart,
  onLibrary,
  onOpenShow,
  onGallery,
}: {
  onStart: () => void;
  onLibrary: () => void;
  onOpenShow: (id: string) => void;
  onGallery: () => void;
}) {
  const { t } = useI18n();
  const [live, setLive] = useState<boolean | null>(null);
  const [actor, setActor] = useState(false);
  const [shows, setShows] = useState<ShowCard[]>([]);
  useEffect(() => {
    showsReady().then((ok) => {
      if (ok) listShows().then((s) => setShows(s.slice(0, 8)));
    });
    actorReady().then(setActor);
    fetch('/api/music', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { ready: false }))
      .then((j: { ready?: boolean }) => setLive(!!j.ready))
      .catch(() => setLive(false));
  }, []);
  return (
    <div className="flex flex-1 flex-col pb-[calc(var(--safe-bottom)+28px)]">
      {/* 히어로: 마키 조명이 둘러싼 무대 */}
      <section className="relative px-5 pt-2">
        <div className="relative overflow-hidden rounded-[28px] border border-ink-line bg-white">
          <div className="px-5 pb-1 pt-6 text-center">
            <span className="inline-block rounded-full bg-gold px-3.5 py-1.5 text-[13px] font-bold text-white">{t.slogan}</span>
          </div>
          <CastyCharacters variant="seats" className="block w-full" />
        </div>
      </section>

      <section className="animate-rise px-6 pt-7 text-center">
        <h1 className="whitespace-pre-line text-[28px] font-black leading-[1.3] tracking-tight text-ivory [text-wrap:balance]">{t.heroLead}</h1>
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
        {actor && (
          <p className="flex items-center justify-center gap-2 text-[12px] text-ivory-mute">
            <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,.8)]" />
            {t.actorLive}
          </p>
        )}
      </section>

      {/* 지금 공연 중 (갤러리) */}
      {shows.length > 0 && (
        <section className="pt-9">
          <div className="mb-3 flex items-end justify-between px-6">
            <h2 className="text-[18px] font-black text-ivory">{t.galleryTitle}</h2>
            <button onClick={onGallery} className="text-[13px] font-bold text-gold">
              {t.galleryAll} →
            </button>
          </div>
          <div className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto px-6">
            {shows.map((s) => (
              <div key={s.id} className="w-[132px] shrink-0 snap-start">
                <ShowTile show={s} onOpen={onOpenShow} genreName={t.genres[s.genre as GenreId]?.name ?? s.genre} />
              </div>
            ))}
          </div>
        </section>
      )}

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
        <div className="gold-line mb-6" />
        <h2 className="mb-4 text-center text-[18px] font-black text-ivory">{t.howTitle}</h2>
        <ol className="grid grid-cols-4 gap-2">
          {t.how.map((h, i) => (
            <li key={h} className="flex flex-col items-center gap-2 text-center">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-casty-pink text-[15px] font-black text-gold">
                {i + 1}
              </span>
              <span className="text-[12px] leading-snug text-ivory-dim">{h}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
