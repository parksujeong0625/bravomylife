'use client';
import { useEffect, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { publicConfig, signInEmail, signInKakao } from '@/lib/auth';
import { CastyCharacters, GhostButton } from '../ui';

export default function Login({ notify }: { notify: (m: string) => void }) {
  const { t } = useI18n();
  const [kakao, setKakao] = useState(true);
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    publicConfig().then((c) => setKakao(c?.kakao ?? true));
  }, []);

  return (
    <div className="flex flex-1 flex-col px-6 pb-[calc(var(--safe-bottom)+28px)] pt-4">
      <CastyCharacters variant="seats" className="mx-auto w-full max-w-[320px] rounded-3xl" />
      <h1 className="mt-6 text-center text-[24px] font-black leading-snug text-ivory [text-wrap:balance]">{t.loginTitle}</h1>
      <p className="mt-2 text-center text-[14px] text-ivory-dim">{t.loginSub}</p>

      <div className="mt-8 space-y-3">
        {kakao && (
          <button
            onClick={async () => {
              setBusy(true);
              try {
                await signInKakao();
              } catch (e) {
                notify((e as Error).message);
                setBusy(false);
              }
            }}
            disabled={busy}
            className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#FEE500] text-[16px] font-bold text-[#191919] active:scale-[.98] disabled:opacity-60"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="#191919">
              <path d="M12 3C6.5 3 2 6.6 2 11c0 2.8 1.9 5.3 4.7 6.7l-1 3.6c-.1.3.3.6.6.4l4.2-2.8c.5.1 1 .1 1.5.1 5.5 0 10-3.6 10-8S17.5 3 12 3z" />
            </svg>
            {t.loginKakao}
          </button>
        )}

        <form
          className="space-y-2 pt-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!/^\S+@\S+\.\S+$/.test(email)) return;
            setBusy(true);
            try {
              await signInEmail(email.trim());
              setSent(true);
            } catch (err) {
              notify((err as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <label htmlFor="login-email" className="label">
            {t.loginEmail}
          </label>
          <input id="login-email" type="email" inputMode="email" autoComplete="email" className="field" placeholder={t.loginEmailPh} value={email} onChange={(e) => setEmail(e.target.value)} />
          <GhostButton type="submit" className="w-full" disabled={busy || sent}>
            {sent ? t.loginEmailSent : t.loginEmailSend}
          </GhostButton>
        </form>
      </div>

      <p className="mt-6 text-center text-[11.5px] leading-relaxed text-ivory-mute">{t.loginTerms}</p>
    </div>
  );
}
