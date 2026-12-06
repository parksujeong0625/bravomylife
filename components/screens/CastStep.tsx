'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { actorReady } from '@/lib/providers/actor';
import { premiumReady } from '@/lib/providers/premium';
import type { GenreId, VocalId } from '@/lib/types';
import type { Draft } from '../StageApp';
import { GenreIcon, GoldButton, StepBar, VocalIcon } from '../ui';

const GENRES: GenreId[] = ['romance', 'comedy', 'drama', 'fantasy', 'broadway', 'rock', 'hiphop', 'jazz', 'kpop', 'fairytale', 'trot', 'latin'];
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
  const [premium, setPremium] = useState(false);
  const [friendMode, setFriendMode] = useState(!!draft.partnerPhoto);
  const fileRef = useRef<HTMLInputElement>(null);
  const friendUrl = useMemo(() => (draft.partnerPhoto ? URL.createObjectURL(draft.partnerPhoto) : null), [draft.partnerPhoto]);
  useEffect(() => () => void (friendUrl && URL.revokeObjectURL(friendUrl)), [friendUrl]);
  useEffect(() => {
    actorReady().then(setActor);
    premiumReady().then(setPremium);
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
          <h2 className="label">{t.mvTitle}</h2>
          <div role="radiogroup" aria-label={t.mvTitle} className="flex flex-col gap-2.5">
            {(['basic', 'sing', 'premium'] as const)
              .filter((m) => m !== 'premium' || premium)
              .map((m) => {
                const on = draft.mvMode === m;
                const name = m === 'basic' ? t.mvBasic : m === 'sing' ? t.mvSing : t.mvPremium;
                const hint = m === 'basic' ? t.mvBasicHint : m === 'sing' ? t.mvSingHint : t.mvPremiumHint;
                return (
                  <button
                    key={m}
                    role="radio"
                    aria-checked={on}
                    onClick={() => setDraft((d) => ({ ...d, mvMode: m }))}
                    className={`flex items-center gap-3 rounded-2xl border p-4 text-left transition active:scale-[.99] ${
                      on ? 'border-gold bg-gold/10' : 'border-ink-line bg-white'
                    }`}
                  >
                    <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${on ? 'border-gold' : 'border-ink-line'}`}>
                      {on && <span className="h-2.5 w-2.5 rounded-full bg-gold" />}
                    </span>
                    <span className="min-w-0">
                      <span className={`flex items-center gap-1.5 text-[15px] font-bold ${on ? 'text-gold' : 'text-ivory'}`}>
                        {name}
                        {m === 'premium' && <span className="rounded-full bg-gold px-1.5 py-0.5 text-[10px] font-black text-white">NEW</span>}
                      </span>
                      <span className="mt-0.5 block text-[12.5px] leading-snug text-ivory-mute">{hint}</span>
                    </span>
                  </button>
                );
              })}
          </div>

          {draft.mvMode === 'premium' && (
            <div className="mt-4 rounded-2xl border border-ink-line bg-casty-pink/60 p-4">
              <div className="text-[13px] font-bold text-ivory">{t.partnerTitle}</div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {([false, true] as const).map((friend) => {
                  const active = friend ? friendMode || !!draft.partnerPhoto : !friendMode && !draft.partnerPhoto;
                  return (
                    <button
                      key={String(friend)}
                      onClick={() => {
                        if (friend) {
                          setFriendMode(true);
                          if (!draft.partnerPhoto) fileRef.current?.click();
                        } else {
                          setFriendMode(false);
                          setDraft((d) => ({ ...d, partnerPhoto: null }));
                        }
                      }}
                      className={`rounded-xl border px-3 py-2.5 text-[13.5px] font-bold ${active ? 'border-gold bg-white text-gold' : 'border-ink-line bg-white/70 text-ivory-mute'}`}
                    >
                      {friend ? t.partnerFriend : t.partnerAi}
                    </button>
                  );
                })}
              </div>
              {(friendMode || draft.partnerPhoto) && (
                <div className="mt-3 flex items-center gap-3">
                  {friendUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={friendUrl} alt="" className="h-14 w-14 rounded-xl object-cover" />
                  ) : (
                    <div className="h-14 w-14 rounded-xl border border-dashed border-ink-line bg-white" />
                  )}
                  <div className="min-w-0 flex-1 text-[12px] leading-snug text-ivory-mute">{t.partnerFriendHint}</div>
                  <button onClick={() => fileRef.current?.click()} className="shrink-0 rounded-full bg-white px-3 py-2 text-[12.5px] font-bold text-gold">
                    {draft.partnerPhoto ? t.partnerChange : t.partnerPick}
                  </button>
                </div>
              )}
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) setDraft((d) => ({ ...d, partnerPhoto: f }));
                  e.target.value = '';
                }}
              />
            </div>
          )}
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
