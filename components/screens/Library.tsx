'use client';
import { useEffect, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { repository } from '@/lib/storage';
import { listMyShows, type ShowCard } from '@/lib/shows';
import type { Production } from '@/lib/types';
import { GoldButton, Mask } from '../ui';

export default function Library({
  onOpen,
  onCreate,
  account,
  onOpenShow,
}: {
  onOpen: (p: Production) => void;
  onOpenShow?: (id: string) => void;
  onCreate: () => void;
  account?: { label: string; onLogout: () => void };
}) {
  const { t } = useI18n();
  const [items, setItems] = useState<{ p: Production; url: string }[] | null>(null);
  const [remote, setRemote] = useState<ShowCard[]>([]);
  useEffect(() => {
    listMyShows().then(setRemote);
  }, []);
  // 이 기기에 저장된 작품과 겹치지 않는 갤러리 작품만
  const localPub = new Set((items ?? []).map((x) => x.p.published?.id).filter(Boolean));
  const remoteOnly = remote.filter((r) => !localPub.has(r.id));

  useEffect(() => {
    let urls: string[] = [];
    repository
      .list()
      .then((list) => {
        const rows = list.map((p) => ({ p, url: URL.createObjectURL(p.poster) }));
        urls = rows.map((r) => r.url);
        setItems(rows);
      })
      .catch(() => setItems([]));
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, []);

  const remove = async (id: string) => {
    await repository.remove(id);
    setItems((xs) => xs?.filter((x) => x.p.id !== id) ?? null);
  };

  return (
    <div className="flex flex-1 flex-col px-5 pb-[calc(var(--safe-bottom)+28px)] pt-3">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-serif text-[24px] font-bold text-ivory">{t.libraryTitle}</h1>
        {account && (
          <button onClick={account.onLogout} className="truncate text-[12.5px] text-ivory-mute underline underline-offset-2">
            {account.label ? `${account.label} · ` : ''}
            {t.logout}
          </button>
        )}
      </div>
      {items === null ? (
        <div className="mt-6 grid grid-cols-2 gap-4">
          {[0, 1].map((k) => (
            <div key={k} className="aspect-[2/3] animate-pulse rounded-2xl bg-ink-2" />
          ))}
        </div>
      ) : items.length === 0 && remoteOnly.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-5 py-16 text-center">
          <Mask className="h-14 w-14 text-gold/60" />
          <p className="text-[15px] text-ivory-dim">{t.libraryEmpty}</p>
          <GoldButton onClick={onCreate} className="max-w-[260px]">
            {t.libraryEmptyCta}
          </GoldButton>
        </div>
      ) : (
        <ul className="mt-5 grid grid-cols-2 gap-4">
          {items.map(({ p, url }) => (
            <li key={p.id} className="group">
              <button onClick={() => onOpen(p)} className="block w-full overflow-hidden rounded-2xl border border-gold/25 bg-ink-2 text-left active:scale-[.98]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt={p.libretto.title} className="aspect-[2/3] w-full object-cover" />
              </button>
              <div className="mt-2 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-serif text-[14px] font-bold text-ivory">{p.libretto.title}</p>
                  <p className="text-[12px] text-ivory-mute">
                    {t.genres[p.input.genre].name} · {new Date(p.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <button onClick={() => remove(p.id)} className="-mr-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ivory-mute active:bg-ink-3" aria-label={t.delete}>
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
                  </svg>
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {items !== null && remoteOnly.length > 0 && (
        <section className="mt-8">
          <h2 className="label">{t.libraryMyGallery}</h2>
          <ul className="grid grid-cols-2 gap-4">
            {remoteOnly.map((r) => (
              <li key={r.id}>
                <button onClick={() => onOpenShow?.(r.id)} className="block w-full overflow-hidden rounded-2xl border border-gold/25 bg-ink-2 text-left active:scale-[.98]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {r.posterUrl ? <img src={r.posterUrl} alt={r.title} loading="lazy" className="aspect-[2/3] w-full object-cover" /> : <div className="aspect-[2/3] w-full" />}
                </button>
                <p className="mt-2 truncate font-serif text-[14px] font-bold text-ivory">{r.title}</p>
                <p className="text-[12px] text-ivory-mute">
                  {t.genres[r.genre as Production['input']['genre']]?.name ?? r.genre} · ♥ {r.likes}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
