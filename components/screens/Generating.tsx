'use client';
import { useI18n } from '@/lib/i18n';
import type { PipelineStage } from '@/lib/types';
import { GhostButton, GoldButton, StageArt } from '../ui';

const ORDER: PipelineStage[] = ['lyrics', 'music', 'vocal', 'poster'];

interface Props {
  stage: PipelineStage;
  ratio: number;
  error: string | null;
  onRetry: () => void;
  onBack: () => void;
}

export default function Generating({ stage, ratio, error, onRetry, onBack }: Props) {
  const { t } = useI18n();
  const idx = stage === 'done' ? ORDER.length : ORDER.indexOf(stage);
  const overall = Math.min(1, (idx + (stage === 'done' ? 0 : ratio)) / ORDER.length);

  return (
    <div className="flex flex-1 flex-col px-6 pb-[calc(var(--safe-bottom)+28px)] pt-[calc(var(--safe-top)+28px)]">
      <div className="relative mx-auto w-full max-w-[340px]">
        <StageArt lit={overall > 0.05} className="w-full" />
        {/* 흔들리는 서치라이트 */}
        <div className="pointer-events-none absolute -top-4 left-[20%] h-[120%] w-14 origin-top animate-sway bg-gradient-to-b from-gold-light/30 to-transparent blur-md" />
        <div className="pointer-events-none absolute -top-4 right-[20%] h-[120%] w-14 origin-top animate-sway bg-gradient-to-b from-gold-light/25 to-transparent blur-md [animation-delay:-2s]" />
      </div>

      <h1 className="mt-6 text-center font-serif text-[24px] font-bold text-ivory">{t.genTitle}</h1>
      <p className="mt-2 text-center text-[13px] italic text-ivory-mute">{t.genTip}</p>

      <div className="mx-auto mt-6 w-full max-w-[340px]">
        <div className="h-[3px] overflow-hidden rounded-full bg-ink-line">
          <div className="h-full rounded-full bg-gold-grad transition-[width] duration-500" style={{ width: `${overall * 100}%` }} />
        </div>
        <div className="mt-1.5 text-right font-display text-[12px] text-gold/80">{Math.round(overall * 100)}%</div>

        <ol className="mt-4 space-y-3">
          {ORDER.map((s, i) => {
            const done = i < idx;
            const active = i === idx;
            return (
              <li key={s} className={`flex items-center gap-3 rounded-xl border px-4 py-3 transition ${active ? 'border-gold/50 bg-gold/5' : 'border-transparent'}`}>
                <span className="flex h-6 w-6 items-center justify-center">
                  {done ? (
                    <svg viewBox="0 0 20 20" className="h-5 w-5 text-gold">
                      <circle cx="10" cy="10" r="9" fill="currentColor" />
                      <path d="M6 10l3 3 5-6" stroke="#0B0A09" strokeWidth="2" fill="none" />
                    </svg>
                  ) : active ? (
                    <span className="flex h-4 items-end gap-[3px]">
                      {[0, 1, 2].map((k) => (
                        <span key={k} className="h-full w-[3px] origin-bottom animate-bar rounded bg-gold" style={{ animationDelay: `${k * 0.15}s` }} />
                      ))}
                    </span>
                  ) : (
                    <span className="h-2 w-2 rounded-full bg-ink-line" />
                  )}
                </span>
                <span className={`text-[14px] ${active ? 'text-gold-light' : done ? 'text-ivory-dim' : 'text-ivory-mute'}`}>{t.genStages[s]}</span>
              </li>
            );
          })}
        </ol>
      </div>

      {error && (
        <div className="mx-auto mt-6 w-full max-w-[340px] space-y-3 rounded-2xl border border-red-900/60 bg-red-950/30 p-4 text-center">
          <p className="whitespace-pre-line break-words text-left text-[13px] leading-relaxed text-red-200">{error}</p>
          <GoldButton onClick={onRetry}>{t.remake}</GoldButton>
          <GhostButton onClick={onBack} className="w-full">
            {t.back}
          </GhostButton>
        </div>
      )}
    </div>
  );
}
