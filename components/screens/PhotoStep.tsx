'use client';
import { useRef } from 'react';
import { useI18n } from '@/lib/i18n';
import type { Draft } from '../StageApp';
import { GhostButton, GoldButton, StepBar } from '../ui';

interface Props {
  draft: Draft;
  setDraft: (fn: (d: Draft) => Draft) => void;
  onBack: () => void;
  onNext: () => void;
}

export default function PhotoStep({ draft, setDraft, onBack, onNext }: Props) {
  const { t } = useI18n();
  const input = useRef<HTMLInputElement>(null);

  const pick = (file?: File) => {
    if (!file) return;
    setDraft((d) => {
      if (d.photoUrl) URL.revokeObjectURL(d.photoUrl);
      return { ...d, photo: file, photoUrl: URL.createObjectURL(file) };
    });
  };

  return (
    <div className="flex flex-1 flex-col">
      <StepBar step={1} total={3} onBack={onBack} />
      <div className="animate-rise px-6 pt-4">
        <h1 className="font-serif text-[24px] font-bold leading-snug text-ivory">{t.photoTitle}</h1>
        <p className="mt-2 text-[14.5px] leading-relaxed text-ivory-dim">{t.photoSub}</p>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center px-6 py-6">
        <button
          onClick={() => input.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            pick(e.dataTransfer.files?.[0]);
          }}
          className="group relative aspect-[3/4] w-full max-w-[300px] overflow-hidden rounded-[22px] border border-gold/40 bg-ink-2 p-2"
          aria-label={t.photoPick}
        >
          {/* 아르데코 액자 */}
          <div className="relative h-full w-full overflow-hidden rounded-[16px] border border-gold/30">
            {draft.photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={draft.photoUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-4 bg-[radial-gradient(60%_50%_at_50%_30%,rgba(212,175,55,.16),transparent)]">
                <svg viewBox="0 0 64 64" className="h-16 w-16 text-gold/80" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <circle cx="32" cy="24" r="10" />
                  <path d="M14 54c2-10 9-16 18-16s16 6 18 16" />
                  <path d="M48 8v10M43 13h10" strokeLinecap="round" />
                </svg>
                <span className="text-[15px] font-semibold text-gold-light">{t.photoPick}</span>
                <span className="px-6 text-[12px] text-ivory-mute">{t.photoHint}</span>
              </div>
            )}
            {draft.photoUrl && (
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/90 to-transparent p-4 pt-10 text-center text-[13px] text-gold-light">
                {t.photoChange}
              </div>
            )}
          </div>
          {['left-1 top-1', 'right-1 top-1 rotate-90', 'bottom-1 right-1 rotate-180', 'bottom-1 left-1 -rotate-90'].map((c) => (
            <svg key={c} viewBox="0 0 20 20" className={`absolute h-5 w-5 text-gold ${c}`} fill="none" stroke="currentColor">
              <path d="M2 12V2h10M2 7h5V2" />
            </svg>
          ))}
        </button>
        <input ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
        {!draft.photoUrl && <p className="mt-4 text-center text-[12.5px] text-ivory-mute">{t.photoSkipNote}</p>}
      </div>

      <div className="space-y-2 px-6 pb-[calc(var(--safe-bottom)+24px)]">
        <GoldButton onClick={onNext} disabled={!draft.photoUrl}>
          {t.next}
        </GoldButton>
        {!draft.photoUrl && (
          <GhostButton onClick={onNext} className="w-full border-transparent text-ivory-dim">
            {t.skip}
          </GhostButton>
        )}
      </div>
    </div>
  );
}
