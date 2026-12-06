'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { I18nProvider, useI18n } from '@/lib/i18n';
import { produceMusical } from '@/lib/pipeline';
import { actorReady } from '@/lib/providers/actor';
import { premiumReady } from '@/lib/providers/premium';
import { repository } from '@/lib/storage';
import type { GenreId, PipelineStage, Production, VocalId } from '@/lib/types';
import { Header, Toast } from './ui';
import Home from './screens/Home';
import PhotoStep from './screens/PhotoStep';
import StoryStep from './screens/StoryStep';
import CastStep from './screens/CastStep';
import Generating from './screens/Generating';
import Result from './screens/Result';
import Library from './screens/Library';
import Gallery from './screens/Gallery';
import Login from './screens/Login';
import Paywall from './screens/Paywall';
import { authClient, fetchMe, signOut, type Me } from '@/lib/auth';
import { likeShow, openShow, publishShow, showsReady } from '@/lib/shows';

export interface Draft {
  photo: Blob | null;
  photoUrl: string | null;
  heroName: string;
  theme: string;
  story: string;
  genre: GenreId;
  vocal: VocalId;
  mvMode: 'basic' | 'sing' | 'premium'; // 뮤직비디오 등급 (노래 장면·프리미엄은 유료)
  partnerPhoto: Blob | null; // 프리미엄 상대역용 친구 사진 (없으면 AI가 캐스팅)
}

type Screen = 'home' | 'photo' | 'story' | 'cast' | 'generating' | 'result' | 'library' | 'gallery' | 'login' | 'paywall';

const emptyDraft: Draft = { photo: null, photoUrl: null, heroName: '', theme: '', story: '', genre: 'broadway', vocal: 'female', mvMode: 'basic', partnerPhoto: null };

function App() {
  const { t, locale } = useI18n();
  const [screen, setScreen] = useState<Screen>('home');
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [production, setProduction] = useState<Production | null>(null);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [progress, setProgress] = useState<{ stage: PipelineStage; ratio: number }>({ stage: 'lyrics', ratio: 0 });
  const [error, setError] = useState<string | null>(null);
  const [withActor, setWithActor] = useState(false);
  const [withVideo, setWithVideo] = useState(false);
  const [withPremium, setWithPremium] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [gallery, setGallery] = useState(false);
  const [me, setMe] = useState<Me>({ user: null, requireLogin: false });
  const refreshMe = useCallback(() => fetchMe().then((m) => {
    setMe(m);
    return m;
  }), []);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const notify = useCallback((m: string) => {
    setToast(m);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  useEffect(() => {
    if (screen === 'login' && me.user) go('home');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me.user, screen]);

  const showTabs = screen === 'home' || screen === 'gallery' || screen === 'library';

  const go = (s: Screen) => {
    setScreen(s);
    window.scrollTo({ top: 0 });
  };

  // 공유 링크(?show=id)로 들어온 경우 갤러리에서 작품 열기
  useEffect(() => {
    showsReady().then(setGallery);
    // 로그인 상태 (카카오/이메일 로그인 후 돌아오면 URL의 code를 처리)
    authClient().then((c) => {
      if (!c) return;
      c.auth.onAuthStateChange((event) => {
        if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'INITIAL_SESSION') {
          refreshMe();
          if (event === 'SIGNED_IN' && /[?&]code=/.test(window.location.search)) {
            window.history.replaceState(null, '', window.location.pathname);
          }
        }
      });
    });
    const id = new URLSearchParams(window.location.search).get('show');
    if (id) openFromGallery(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openFromGallery = async (id: string) => {
    notify(t.openingShow);
    // 노래·포스터만 먼저 받아 바로 열고, 영상 등 큰 파일은 뒤에서 이어서 받음
    const p = await openShow(id, (extra) => setProduction((cur) => (cur && cur.id === id ? { ...cur, ...extra } : cur)));
    if (!p) return notify(t.showNotFound);
    setProduction(p);
    go('result');
  };

  const publish = async () => {
    if (!production) return null;
    const pub = await publishShow(production);
    const next = { ...production, published: pub };
    setProduction(next);
    repository.save(next).catch(() => {});
    return pub;
  };

  const like = async () => {
    if (!production?.published) return;
    const n = await likeShow(production.published.id);
    if (n !== null) setProduction({ ...production, likes: n });
  };

  const start = async () => {
    go('generating');
    setError(null);
    setProgress({ stage: 'lyrics', ratio: 0 });
    const actor = !!draft.photo && (await actorReady());
    setWithActor(actor);
    const premium = actor && draft.mvMode === 'premium' && (await premiumReady());
    setWithVideo(actor && draft.mvMode === 'sing');
    setWithPremium(premium);
    try {
      const p = await produceMusical(
        { locale, heroName: draft.heroName, theme: draft.theme, story: draft.story, genre: draft.genre, vocal: draft.vocal, photo: draft.photo },
        (stage, ratio) => setProgress({ stage, ratio }),
        { actor, actorVideo: actor && draft.mvMode === 'sing', premium, partnerPhoto: draft.partnerPhoto },
      );
      if (p.actorError) notify(`배우 영상은 이번에 만들지 못했어요: ${p.actorError.slice(0, 80)}`);
      // 만든 작품은 자동으로 '내 작품'에 저장
      repository
        .save(p)
        .then(() => setSavedIds((s) => new Set(s).add(p.id)))
        .catch((e) => console.warn('autosave failed', e));
      setProduction(p);
      await new Promise((r) => setTimeout(r, 500));
      go('result');
    } catch (e) {
      console.error(e);
      const msg = (e as Error).message || 'error';
      if (msg === 'NO_CREDITS') return void go('paywall');
      if (msg === 'LOGIN_REQUIRED') return void go('login');
      setError(msg);
    }
    refreshMe();
  };

  const save = async () => {
    if (!production) return;
    try {
      const saved = await repository.save(production);
      setProduction(saved);
      setSavedIds((s) => new Set(s).add(saved.id));
      notify(t.savedToast);
    } catch (e) {
      notify((e as Error).message);
    }
  };

  /** 새 작품을 시작해도 되는지 (로그인·무료 작품 확인) */
  const canCreate = async () => {
    const m = await refreshMe();
    if (!m.requireLogin) return true;
    if (!m.user) {
      go('login');
      return false;
    }
    if ((m.credits ?? 0) <= 0) {
      go('paywall');
      return false;
    }
    return true;
  };

  const newShow = async () => {
    if (!(await canCreate())) return;
    if (draft.photoUrl) URL.revokeObjectURL(draft.photoUrl);
    setDraft(emptyDraft);
    setProduction(null);
    go('photo');
  };

  return (
    <div className="mx-auto flex min-h-dvh max-w-[460px] flex-col">
      {screen !== 'generating' && (
        <Header
          onHome={() => go('home')}
          right={
            me.requireLogin && me.user ? (
              <button onClick={() => go('library')} className="flex h-9 items-center gap-1 rounded-full bg-casty-pink px-3 text-[12.5px] font-bold text-gold">
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M4 8a2 2 0 0 0 0 4v4h16v-4a2 2 0 0 1 0-4V4H4zM14 4v16" />
                </svg>
                {t.ticketsLabel} {me.credits ?? 0}
              </button>
            ) : null
          }
        />
      )}
      <main className={`flex flex-1 flex-col ${showTabs ? 'pb-[calc(var(--safe-bottom)+72px)]' : ''}`}>
        {screen === 'home' && <Home onStart={newShow} onLibrary={() => go('library')} onOpenShow={openFromGallery} onGallery={() => go('gallery')} />}
        {screen === 'gallery' && <Gallery onOpen={openFromGallery} onCreate={newShow} />}
        {screen === 'login' && <Login notify={notify} />}
        {screen === 'paywall' && <Paywall onHome={() => go('home')} notify={notify} />}
        {screen === 'photo' && <PhotoStep draft={draft} setDraft={setDraft} onBack={() => go('home')} onNext={() => go('story')} />}
        {screen === 'story' && <StoryStep draft={draft} setDraft={setDraft} onBack={() => go('photo')} onNext={() => go('cast')} />}
        {screen === 'cast' && <CastStep draft={draft} setDraft={setDraft} onBack={() => go('story')} onNext={start} />}
        {screen === 'generating' && (
          <Generating
            stage={progress.stage}
            withActor={withActor}
            withVideo={withVideo}
            withPremium={withPremium}
            ratio={progress.ratio}
            error={error}
            onRetry={start}
            onBack={() => go('cast')}
          />
        )}
        {screen === 'result' && production && (
          <Result
            production={production}
            saved={savedIds.has(production.id)}
            onSave={save}
            onRemake={start}
            onNew={newShow}
            notify={notify}
            canRemake={draft.heroName !== '' || draft.story !== ''}
            onPublish={gallery ? publish : undefined}
            onLike={like}
          />
        )}
        {screen === 'library' && (
          <Library
            account={me.user ? { label: me.user.name ?? me.user.email ?? '', onLogout: async () => { await signOut(); refreshMe(); notify(t.logout); } } : undefined}
            onOpen={(p) => {
              setProduction(p);
              setSavedIds((s) => new Set(s).add(p.id));
              go('result');
            }}
            onCreate={newShow}
            onOpenShow={openFromGallery}
          />
        )}
      </main>
      {showTabs && (
        <nav className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-[460px] border-t border-ink-line bg-white/95 pb-[var(--safe-bottom)] backdrop-blur-xl" aria-label="menu">
          <div className="grid grid-cols-4">
            <TabBtn on={screen === 'home'} label={t.tabHome} onClick={() => go('home')}>
              <path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z" />
            </TabBtn>
            <TabBtn on={screen === 'gallery'} label={t.galleryNav} onClick={() => go('gallery')}>
              <path d="M4 5h16v12H4zM8 21h8M12 17v4" />
              <path d="M10 9l4 2-4 2z" fill="currentColor" />
            </TabBtn>
            <TabBtn on={false} label={t.tabCreate} onClick={newShow} primary>
              <path d="M12 5v14M5 12h14" />
            </TabBtn>
            <TabBtn on={screen === 'library'} label={t.libraryTitle} onClick={() => go('library')}>
              <path d="M6 3h12v18l-6-4-6 4z" />
            </TabBtn>
          </div>
        </nav>
      )}
      <Toast message={toast} />
    </div>
  );
}

export default function StageApp() {
  return (
    <I18nProvider>
      <App />
    </I18nProvider>
  );
}

function TabBtn({ on, label, onClick, primary, children }: { on: boolean; label: string; onClick: () => void; primary?: boolean; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className="flex h-16 flex-col items-center justify-center gap-0.5" aria-current={on ? 'page' : undefined}>
      <span className={primary ? 'flex h-9 w-9 items-center justify-center rounded-full bg-gold-grad text-white shadow-[0_6px_16px_-6px_rgba(238,48,48,.8)]' : `flex h-9 items-center ${on ? 'text-gold' : 'text-ivory-mute'}`}>
        <svg viewBox="0 0 24 24" className={primary ? 'h-5 w-5' : 'h-6 w-6'} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          {children}
        </svg>
      </span>
      <span className={`text-[11px] ${on ? 'font-bold text-gold' : 'text-ivory-mute'}`}>{label}</span>
    </button>
  );
}
