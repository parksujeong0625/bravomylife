'use client';
import { useEffect, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { actorReady } from '@/lib/providers/actor';
import type { GenreId, VocalId } from '@/lib/types';
import type { Draft } from '../StageApp';
import { GenreIcon, GoldButton, StepBar, VocalIcon } from '../ui';

const GENRES: GenreId[] = ['romance', 'comedy', 'drama', 'fantasy', 'broadway', 'rock'];
const VOCALS: VocalId[] = ['male', 'female', 'duet'];

interface Props {
  draft: Draft;
  setDraft: (fn: (d: Draft) => Draft) => void;
  onBack: () => void;
  onNext: () => void;
}

export default function CastStep({ draft, setDraft, onBack, onNext }: Props) {
  const { t } = useI18n();
  const [actor, setActor] = useState(false);
  useEffect(() => {
    actorReady().then(setActor);
  }, []);
  return (
    <div className="flex flex-1 flex-col">
      <StepBar step={3} total={3} onBack={onBack} />
      <div className="animate-rise px-6 pt-4">
        <h1 className="font-serif text-[24px] font-bold leading-snug text-ivory">{t.castTitle}</h1>
      </div>

      <section className="px-6 pt-6">
        <h2 className="label">{t.genre}</h2>
        <div role="radiogroup" aria-label={t.genre} className="grid grid-cols-2 gap-3">
          {GENRES.map((g) => {
            const on = draft.genre === g;
            return (
              <button
                key={g}
                role="radio"
                aria-checked={on}
                onClick={() => setDraft((d) => ({ ...d, genre: g }))}
                className={`relative flex min-h-[104px] flex-col items-start gap-2 rounded-2xl border p-4 text-left transition active:scale-[.98] ${
                  on ? 'border-gold bg-gold/10 shadow-[0_0_24px_-8px_rgba(238,48,48,.7)]' : 'border-ink-line bg-ink-2'
                }`}
              >
                <GenreIcon id={g} className={`h-7 w-7 ${on ? 'text-gold-light' : 'text-gold/70'}`} />
                <span className={`font-serif text-[16px] font-bold ${on ? 'text-gold-light' : 'text-ivory'}`}>{t.genres[g].name}</span>
                <span className="text-[12px] leading-snug text-ivory-mute">{t.genres[g].desc}</span>
                {on && (
                  <svg viewBox="0 0 20 20" className="absolute right-3 top-3 h-5 w-5 text-gold">
                    <circle cx="10" cy="10" r="9" fill="currentColor" />
                    <path d="M6 10l3 3 5-6" stroke="#FFFFFF" strokeWidth="2" fill="none" />
                  </svg>
                )}
              </button>
            );
          })}
        </div>
      </section>

      <section className="px-6 pb-6 pt-7">
        <h2 className="label">{t.vocal}</h2>
        <div role="radiogroup" aria-label={t.vocal} className="grid grid-cols-3 gap-3">
          {VOCALS.map((v) => {
            const on = draft.vocal === v;
            return (
              <button
                key={v}
                role="radio"
                aria-checked={on}
                onClick={() => setDraft((d) => ({ ...d, vocal: v }))}
                className={`flex flex-col items-center gap-1.5 rounded-2xl border px-2 py-4 text-center transition active:scale-[.98] ${
                  on ? 'border-gold bg-gold/10' : 'border-ink-line bg-ink-2'
                }`}
              >
                <VocalIcon id={v} className={`h-8 w-8 ${on ? 'text-gold-light' : 'text-gold/70'}`} />
                <span className={`text-[14px] font-bold ${on ? 'text-gold-light' : 'text-ivory'}`}>{t.vocals[v].name}</span>
                <span className="text-[11px] leading-snug text-ivory-mute">{t.vocals[v].desc}</span>
              </button>
            );
          })}
        </div>
      </section>

      {actor && draft.photo && (
        <section className="px-6 pb-4">
          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-ink-line bg-white p-4">
            <input
              type="checkbox"
              className="mt-0.5 h-5 w-5 accent-[#EE3030]"
              checked={draft.actorVideo}
              onChange={(e) => setDraft((d) => ({ ...d, actorVideo: e.target.checked }))}
            />
            <span>
              <span className="block text-[15px] font-bold text-ivory">{t.actorVideoToggle}</span>
              <span className="mt-0.5 block text-[12.5px] text-ivory-mute">{t.actorVideoToggleHint}</span>
            </span>
          </label>
        </section>
      )}

      <div className="mt-auto px-6 pb-[calc(var(--safe-bottom)+24px)] pt-2">
        <GoldButton onClick={onNext}>
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
            <path d="M12 2l2.4 6.9H22l-6 4.6 2.3 7L12 16.3 5.7 20.5 8 13.5 2 8.9h7.6z" />
          </svg>
          {t.generate}
        </GoldButton>
      </div>
    </div>
  );
}
