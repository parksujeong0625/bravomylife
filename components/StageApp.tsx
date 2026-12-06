'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { I18nProvider, useI18n } from '@/lib/i18n';
import { produceMusical } from '@/lib/pipeline';
import { actorReady } from '@/lib/providers/actor';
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
import { likeShow, openShow, publishShow, showsReady } from '@/lib/shows';

export interface Draft {
  photo: Blob | null;
  photoUrl: string | null;
  heroName: string;
  theme: string;
  story: string;
  genre: GenreId;
  vocal: VocalId;
  actorVideo: boolean; // 립싱크 영상 추가 (유료, 선택)
}

type Screen = 'home' | 'photo' | 'story' | 'cast' | 'generating' | 'result' | 'library' | 'gallery';

const emptyDraft: Draft = { photo: null, photoUrl: null, heroName: '', theme: '', story: '', genre: 'broadway', vocal: 'female', actorVideo: false };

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
  const [toast, setToast] = useState<string | null>(null);
  const [gallery, setGallery] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const notify = useCallback((m: string) => {
    setToast(m);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  const showTabs = screen === 'home' || screen === 'gallery' || screen === 'library';

  const go = (s: Screen) => {
    setScreen(s);
    window.scrollTo({ top: 0 });
  };

  // 공유 링크(?show=id)로 들어온 경우 갤러리에서 작품 열기
  useEffect(() => {
    showsReady().then(setGallery);
    const id = new URLSearchParams(window.location.search).get('show');
    if (id) openFromGallery(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openFromGallery = async (id: string) => {
    notify(t.openingShow);
    const p = await openShow(id);
    if (!p) return notify(t.showNotFound);
    setProduction(p);
    go('result');
  };

  const publish = async () => {
    if (!production) return null;
    const pub = await publishShow(production);
    const next = { ...production, published: pub };
    setProduction(next);
    if (savedIds.has(next.id)) repository.save(next).catch(() => {});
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
    setWithVideo(actor && draft.actorVideo);
    try {
      const p = await produceMusical(
        { locale, heroName: draft.heroName, theme: draft.theme, story: draft.story, genre: draft.genre, vocal: draft.vocal, photo: draft.photo },
        (stage, ratio) => setProgress({ stage, ratio }),
        { actor, actorVideo: actor && draft.actorVideo },
      );
      if (p.actorError) notify(`배우 영상은 이번에 만들지 못했어요: ${p.actorError.slice(0, 80)}`);
      setProduction(p);
      await new Promise((r) => setTimeout(r, 500));
      go('result');
    } catch (e) {
      console.error(e);
      setError((e as Error).message || 'error');
    }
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

  const newShow = () => {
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
        />
      )}
      <main className={`flex flex-1 flex-col ${showTabs ? 'pb-[calc(var(--safe-bottom)+72px)]' : ''}`}>
        {screen === 'home' && <Home onStart={() => go('photo')} onLibrary={() => go('library')} onOpenShow={openFromGallery} onGallery={() => go('gallery')} />}
        {screen === 'gallery' && <Gallery onOpen={openFromGallery} onCreate={newShow} />}
        {screen === 'photo' && <PhotoStep draft={draft} setDraft={setDraft} onBack={() => go('home')} onNext={() => go('story')} />}
        {screen === 'story' && <StoryStep draft={draft} setDraft={setDraft} onBack={() => go('photo')} onNext={() => go('cast')} />}
        {screen === 'cast' && <CastStep draft={draft} setDraft={setDraft} onBack={() => go('story')} onNext={start} />}
        {screen === 'generating' && (
          <Generating
            stage={progress.stage}
            withActor={withActor}
            withVideo={withVideo}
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
            onOpen={(p) => {
              setProduction(p);
              setSavedIds((s) => new Set(s).add(p.id));
              go('result');
            }}
            onCreate={newShow}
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
