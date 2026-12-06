'use client';
import { useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { registerInterest } from '@/lib/auth';
import { CastyCharacters, GhostButton, GoldButton } from '../ui';

export default function Paywall({ onHome, notify }: { onHome: () => void; notify: (m: string) => void }) {
  const { t } = useI18n();
  const [done, setDone] = useState<string | null>(null);
  const plans = [
    { id: 'basic', name: t.planBasic, desc: t.planBasicDesc },
    { id: 'premium', name: t.planPremium, desc: t.planPremiumDesc },
  ];
  return (
    <div className="flex flex-1 flex-col px-6 pb-[calc(var(--safe-bottom)+28px)] pt-4">
      <CastyCharacters variant="lobby" className="mx-auto w-full max-w-[260px] rounded-3xl" />
      <h1 className="mt-6 text-center text-[22px] font-black text-ivory">{t.paywallTitle}</h1>
      <p className="mt-2 text-center text-[14px] text-ivory-dim">{t.paywallSub}</p>
      <div className="mt-6 space-y-3">
        {plans.map((p) => (
          <div key={p.id} className={`rounded-2xl border p-4 ${p.id === 'premium' ? 'border-gold bg-casty-pink' : 'border-ink-line bg-white'}`}>
            <div className="flex items-center justify-between gap-2">
              <p className="text-[16px] font-black text-ivory">{p.name}</p>
              <span className="rounded-full bg-ink-2 px-2.5 py-1 text-[11px] font-bold text-ivory-dim">{t.comingSoon}</span>
            </div>
            <p className="mt-1 text-[13px] text-ivory-dim">{p.desc}</p>
            <GoldButton
              className="mt-3 h-12"
              disabled={!!done}
              onClick={async () => {
                await registerInterest(p.id).catch(() => {});
                setDone(p.id);
                notify(t.notified);
              }}
            >
              {done === p.id ? t.notified : t.notifyMe}
            </GoldButton>
          </div>
        ))}
      </div>
      <GhostButton className="mt-4 w-full" onClick={onHome}>
        {t.backHome}
      </GhostButton>
    </div>
  );
}
