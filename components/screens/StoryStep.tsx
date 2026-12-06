'use client';
import { useCallback, useEffect, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import type { Draft } from '../StageApp';
import { GoldButton, StepBar } from '../ui';

interface Props {
  draft: Draft;
  setDraft: (fn: (d: Draft) => Draft) => void;
  onBack: () => void;
  onNext: () => void;
}

export default function StoryStep({ draft, setDraft, onBack, onNext }: Props) {
  const { t } = useI18n();
  const set = (k: 'heroName' | 'theme' | 'story', v: string) => setDraft((d) => ({ ...d, [k]: v }));
  const [chips, setChips] = useState<string[]>(() => t.themeChips.slice(0, 8));
  const shuffle = useCallback(() => setChips([...t.themeChips].sort(() => Math.random() - 0.5).slice(0, 8)), [t.themeChips]);
  useEffect(shuffle, [shuffle]);
  const valid = draft.heroName.trim().length > 0 && draft.theme.trim().length > 0;

  return (
    <div className="flex flex-1 flex-col">
      <StepBar step={2} total={3} onBack={onBack} />
      <div className="animate-rise px-6 pt-4">
        <h1 className="font-serif text-[24px] font-bold leading-snug text-ivory">{t.storyTitle}</h1>
      </div>

      <form
        className="flex-1 space-y-6 px-6 py-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) onNext();
        }}
      >
        <div>
          <label htmlFor="hero" className="label">
            {t.heroName} <span className="text-[11px] font-normal text-gold">{t.required}</span>
          </label>
          <input id="hero" className="field" maxLength={20} value={draft.heroName} placeholder={t.heroNamePh} onChange={(e) => set('heroName', e.target.value)} autoComplete="nickname" />
        </div>

        <div>
          <label htmlFor="theme" className="label">
            {t.theme} <span className="text-[11px] font-normal text-gold">{t.required}</span>
          </label>
          <input id="theme" className="field" maxLength={30} value={draft.theme} placeholder={t.themePh} onChange={(e) => set('theme', e.target.value)} />
          <div className="mt-3 flex flex-wrap gap-2">
            {chips.map((c) => (
              <button type="button" key={c} onClick={() => set('theme', c)} className={`chip ${draft.theme === c ? 'chip-on' : ''}`}>
                {c}
              </button>
            ))}
            <button type="button" onClick={shuffle} className="chip border-dashed text-gold">
              ↻ {t.moreThemes}
            </button>
          </div>
        </div>

        <div>
          <label htmlFor="story" className="label">
            {t.story}
          </label>
          <textarea
            id="story"
            className="field min-h-[150px] resize-none leading-relaxed"
            maxLength={500}
            value={draft.story}
            placeholder={t.storyPh}
            onChange={(e) => set('story', e.target.value)}
          />
          <div className="mt-1.5 text-right text-[12px] text-ivory-mute">{t.storyCount(draft.story.length)}</div>
        </div>
        <button type="submit" className="hidden" />
      </form>

      <div className="sticky bottom-0 bg-gradient-to-t from-ink via-ink to-transparent px-6 pb-[calc(var(--safe-bottom)+24px)] pt-6">
        <GoldButton onClick={onNext} disabled={!valid}>
          {t.next}
        </GoldButton>
      </div>
    </div>
  );
}
