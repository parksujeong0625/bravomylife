'use client';
import { useI18n } from '@/lib/i18n';
import type { PipelineStage } from '@/lib/types';
import { CastyCharacters, GhostButton, GoldButton } from '../ui';

const BASE: PipelineStage[] = ['lyrics', 'music', 'vocal', 'poster'];
const WITH_ACTOR: PipelineStage[] = ['lyrics', 'music', 'vocal', 'actor', 'poster'];
const WITH_VIDEO: PipelineStage[] = ['lyrics', 'music', 'vocal', 'actor', 'actorVideo', 'poster'];
const PREMIUM: PipelineStage[] = ['lyrics', 'music', 'vocal', 'actor', 'partner', 'scenes', 'poster'];

interface Props {
  stage: PipelineStage;
  withActor?: boolean;
  withVideo?: boolean;
  withPremium?: boolean;
  ratio: number;
  error: string | null;
  onRetry: () => void;
  onBack: () => void;
}

export default function Generating({ stage, withActor, withVideo, withPremium, ratio, error, onRetry, onBack }: Props) {
  const { t } = useI18n();
  const ORDER = withPremium ? PREMIUM : withVideo ? WITH_VIDEO : withActor ? WITH_ACTOR : BASE;
  const idx = stage === 'done' ? ORDER.length : ORDER.indexOf(stage);
  const overall = Math.min(1, (idx + (stage === 'done' ? 0 : ratio)) / ORDER.length);

  return (
    <div className="flex flex-1 flex-col px-6 pb-[calc(var(--safe-bottom)+28px)] pt-[calc(var(--safe-top)+28px)]">
      <div className="relative mx-auto w-full max-w-[280px] overflow-hidden rounded-[28px] shadow-[0_20px_50px_-20px_rgba(238,48,48,.6)]">
        <CastyCharacters variant="lobby" className="block w-full" />
      </div>

      <h1 className="mt-6 text-center text-[22px] font-black text-ivory">{t.genTitle}</h1>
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
              <li key={s} className={`flex items-center gap-3 rounded-xl border px-4 py-3 transition ${active ? 'border-gold/30 bg-casty-pink' : 'border-transparent'}`}>
                <span className="flex h-6 w-6 items-center justify-center">
                  {done ? (
                    <svg viewBox="0 0 20 20" className="h-5 w-5 text-gold">
                      <circle cx="10" cy="10" r="9" fill="currentColor" />
                      <path d="M6 10l3 3 5-6" stroke="#FFFFFF" strokeWidth="2" fill="none" />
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
        <div className="mx-auto mt-6 w-full max-w-[340px] space-y-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-center">
          <p className="whitespace-pre-line break-words text-left text-[13px] leading-relaxed text-red-700">{error}</p>
          <GoldButton onClick={onRetry}>{t.remake}</GoldButton>
          <GhostButton onClick={onBack} className="w-full">
            {t.back}
          </GhostButton>
        </div>
      )}
    </div>
  );
}
