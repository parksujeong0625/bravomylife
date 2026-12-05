'use client';
import { useEffect, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { listShows, type ShowCard } from '@/lib/shows';
import type { GenreId } from '@/lib/types';
import { CastyCharacters, GoldButton } from '../ui';

export default function Gallery({ onOpen, onCreate }: { onOpen: (id: string) => void; onCreate: () => void }) {
  const { t } = useI18n();
  const [shows, setShows] = useState<ShowCard[] | null>(null);
  useEffect(() => {
    listShows().then(setShows);
  }, []);

  return (
    <div className="flex flex-1 flex-col px-5 pb-[calc(var(--safe-bottom)+28px)] pt-3">
      <h1 className="text-[24px] font-black text-ivory">{t.galleryTitle}</h1>
      <p className="mt-1 text-[14px] text-ivory-dim">{t.gallerySub}</p>
      {shows === null ? (
        <div className="mt-5 grid grid-cols-2 gap-4">
          {[0, 1, 2, 3].map((k) => (
            <div key={k} className="aspect-[2/3] animate-pulse rounded-2xl bg-ink-2" />
          ))}
        </div>
      ) : shows.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-5 py-10 text-center">
          <CastyCharacters variant="seats" className="w-full max-w-[300px] rounded-2xl" />
          <p className="text-[15px] text-ivory-dim">{t.galleryEmpty}</p>
          <GoldButton onClick={onCreate} className="max-w-[260px]">
            {t.ctaStart}
          </GoldButton>
        </div>
      ) : (
        <ul className="mt-5 grid grid-cols-2 gap-x-4 gap-y-5">
          {shows.map((s) => (
            <li key={s.id}>
              <ShowTile show={s} onOpen={onOpen} genreName={t.genres[s.genre as GenreId]?.name ?? s.genre} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ShowTile({ show: s, onOpen, genreName }: { show: ShowCard; onOpen: (id: string) => void; genreName: string }) {
  return (
    <button onClick={() => onOpen(s.id)} className="block w-full text-left active:scale-[.98]">
      <div className="relative overflow-hidden rounded-2xl bg-ink-2 shadow-[0_10px_30px_-18px_rgba(22,24,31,.5)]">
        {s.posterUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={s.posterUrl} alt={s.title} loading="lazy" className="aspect-[2/3] w-full object-cover" />
        ) : (
          <div className="aspect-[2/3] w-full" />
        )}
        {s.hasActorVideo && (
          <span className="absolute left-2 top-2 rounded-full bg-gold px-2 py-0.5 text-[10.5px] font-bold text-white">▶ MV</span>
        )}
      </div>
      <p className="mt-2 truncate text-[14px] font-bold text-ivory">{s.title}</p>
      <p className="flex items-center justify-between text-[12px] text-ivory-mute">
        <span className="truncate">{genreName}</span>
        <span className="shrink-0 text-gold">♥ {s.likes}</span>
      </p>
    </button>
  );
}
