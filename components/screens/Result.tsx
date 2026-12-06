'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { copyText, downloadBlob, nativeShare, safeFilename, snsLinks } from '@/lib/share';
import type { Production } from '@/lib/types';
import { GhostButton, GoldButton } from '../ui';
import MusicVideo from '../MusicVideo';

interface Props {
  production: Production;
  saved: boolean;
  canRemake: boolean;
  onSave: () => void;
  onRemake: () => void;
  onNew: () => void;
  notify: (m: string) => void;
  onPublish?: () => Promise<{ id: string; url: string } | null>;
  onLike?: () => void;
}

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export default function Result({ production: p, saved, canRemake, onSave, onRemake, onNew, notify, onPublish, onLike }: Props) {
  const { t } = useI18n();
  const [tab, setTab] = useState<'video' | 'poster' | 'lyrics'>('video');
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [sheet, setSheet] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [mv, setMv] = useState<{ blob: Blob; ext: string } | null>(null);
  const [exportSignal, setExportSignal] = useState(0);
  const [instaPending, setInstaPending] = useState(false); // 영상이 다 만들어지면 인스타 공유 버튼 띄우기
  const [liked, setLiked] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);
  const lineRefs = useRef<Record<string, HTMLLIElement | null>>({});

  const posterUrl = useMemo(() => URL.createObjectURL(p.poster), [p.poster]);
  const audioUrl = useMemo(() => URL.createObjectURL(p.audio), [p.audio]);
  const actorUrl = useMemo(() => (p.actorPortrait ? URL.createObjectURL(p.actorPortrait) : null), [p.actorPortrait]);
  const partnerUrl = useMemo(() => (p.partnerPortrait ? URL.createObjectURL(p.partnerPortrait) : null), [p.partnerPortrait]);
  useEffect(() => () => void (actorUrl && URL.revokeObjectURL(actorUrl)), [actorUrl]);
  useEffect(() => () => URL.revokeObjectURL(posterUrl), [posterUrl]);
  useEffect(() => () => URL.revokeObjectURL(audioUrl), [audioUrl]);

  // 재생 위치 추적 (rAF로 부드러운 가사 하이라이트)
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const tick = () => {
      if (audio.current) setTime(audio.current.currentTime);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const active = p.song.timings.find((x) => time >= x.start && time < x.end)?.lineId;
  useEffect(() => {
    if (tab === 'lyrics' && active && playing) lineRefs.current[active]?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [active, tab, playing]);

  const toggle = async () => {
    const a = audio.current;
    if (!a) return;
    if (a.paused) {
      try {
        // iOS: 무음 모드에서도 노래가 들리도록 '재생' 오디오로 지정 (Safari 16.4+)
        const nav = navigator as Navigator & { audioSession?: { type: string } };
        if (nav.audioSession) nav.audioSession.type = 'playback';
        a.muted = false;
        if (a.volume === 0) a.volume = 1;
        await a.play();
      } catch {
        notify(t.blockedToast);
      }
    } else a.pause();
  };

  const seek = (v: number) => {
    if (audio.current) audio.current.currentTime = v;
    setTime(v);
  };

  const jumpTo = (lineId: string) => {
    const tm = p.song.timings.find((x) => x.lineId === lineId);
    if (tm) {
      seek(tm.start);
      if (audio.current?.paused) toggle();
    }
  };

  // 인스타그램: 웹 공유 링크가 없어 영상(없으면 포스터) 파일을 공유창으로 보냄 → 인스타 선택
  const shareVideoToInsta = async (v: { blob: Blob; ext: string }) => {
    const file = new File([v.blob], `${name}.${v.ext}`, { type: v.blob.type });
    // 인스타는 공유창의 글을 받지 않아서, 제목·링크·해시태그를 복사해 두고 붙여넣게 안내
    const ok = await copyText(t.instaCaption(p.libretto.title, shareUrl));
    if (await nativeShare({ title: p.libretto.title, text: shareText, files: [file] })) {
      if (ok) notify(t.instaPaste);
      return;
    }
    if (downloadBlob(file, file.name)) notify(t.instaSaved);
    else notify(t.blockedToast);
  };
  // 인스타그램: 웹에서 바로 올리는 링크가 없어 뮤직비디오 파일을 공유창으로 보냄 → 인스타 선택
  // 영상이 아직 없으면 먼저 만들고, 완성되면 '인스타에 올리기' 버튼을 띄움 (iOS는 탭해야 공유창이 열림)
  const shareInstagram = async () => {
    if (mv) return shareVideoToInsta(mv);
    setSheet(false);
    setTab('video');
    setInstaPending(true);
    setExportSignal((n) => n + 1);
    notify(t.instaMaking);
  };
  // 카카오톡: 공유창에서 카카오톡 선택 (링크 + 문구)
  const shareKakao = async () => {
    if (await nativeShare({ title: p.libretto.title, text: shareText, url: shareUrl })) return;
    notify((await copyText(`${shareText} ${shareUrl}`)) ? t.kakaoCopied : t.blockedToast);
  };

  const shareUrl = p.published?.url ?? (typeof window !== 'undefined' ? window.location.origin + window.location.pathname : '');
  const shareText = t.shareText(p.libretto.title);
  const name = safeFilename(p.libretto.title);

  const audioExt = p.audio.type.includes('mpeg') ? 'mp3' : 'wav';
  const hasShowLink = !!p.published;

  /** 링크 보내기: 공유창 → 안 되면 복사 */
  const sendLink = async (url: string) => {
    try {
      if (navigator.share) {
        await navigator.share({ title: p.libretto.title, text: shareText, url });
        return;
      }
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
    notify((await copyText(`${shareText} ${url}`)) ? t.copied : t.blockedToast);
  };

  const publishAndSend = async () => {
    if (p.published) return sendLink(p.published.url);
    if (!onPublish) return;
    setPublishing(true);
    try {
      const pub = await onPublish();
      if (pub) {
        notify(t.published);
        await sendLink(pub.url);
      }
    } catch (e) {
      notify((e as Error).message.slice(0, 120));
    } finally {
      setPublishing(false);
    }
  };

  /** 노래 파일(+포스터)을 그대로 보냄 — 링크가 아니라 실제 노래가 전달되도록 */
  const shareSong = async () => {
    const song = new File([p.audio], `${name}.${audioExt}`, { type: p.audio.type || 'audio/mpeg' });
    const poster = new File([p.poster], `${name}.jpg`, { type: 'image/jpeg' });
    const can = (files: File[]) => !!navigator.canShare?.({ files });
    const files = can([song, poster]) ? [song, poster] : can([song]) ? [song] : null;
    if (files && navigator.share) {
      try {
        await navigator.share({ title: p.libretto.title, text: shareText, files });
        return;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
      }
    }
    if (downloadBlob(p.audio, `${name}.${audioExt}`)) notify(t.songSavedInstead);
    else notify(t.blockedToast);
  };

  const timingStart = p.song.timings[0]?.start ?? 0;
  const progressPct = p.song.duration ? (time / p.song.duration) * 100 : 0;

  return (
    <div className="relative flex flex-1 flex-col">
      {/* 커튼 오프닝 */}
      <div className="pointer-events-none fixed inset-0 z-40 mx-auto flex max-w-[460px] overflow-hidden">
        <div className="h-full w-1/2 animate-curtainL bg-[repeating-linear-gradient(90deg,#D92424_0_16px,#EE3030_16px_32px)] shadow-2xl" />
        <div className="h-full w-1/2 animate-curtainR bg-[repeating-linear-gradient(90deg,#EE3030_0_16px,#D92424_16px_32px)] shadow-2xl" />
      </div>

      {/* 작품 타이틀 */}
      <section className="px-6 pt-2 text-center">
        <p className="inline-block rounded-full bg-casty-pink px-3 py-1 text-[11px] font-bold tracking-[0.2em] text-gold">{t.nowPlaying}</p>
        <h1 className="mt-2 text-[26px] font-black leading-tight tracking-tight text-ivory [text-wrap:balance]">{p.libretto.title}</h1>
        <p className="mt-1 font-display text-[13px] italic text-ivory-dim">{p.libretto.subtitle}</p>
        <p className="mt-1 text-[12px] text-ivory-mute">
          {[t.genres[p.input.genre].name, t.vocals[p.input.vocal].name, p.song.key, p.song.bpm ? `${p.song.bpm} BPM` : ''].filter(Boolean).join(' · ')}
        </p>
      </section>

      {/* 갤러리 올리기 — 결과 화면에서 바로 보이게 */}
      {(onPublish || p.published) && !p.fromGallery && (
        <div className="mx-6 mt-4">
          <button
            onClick={publishAndSend}
            disabled={publishing}
            className={`flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left transition active:scale-[.99] disabled:opacity-60 ${
              p.published ? 'border border-ink-line bg-white' : 'bg-gold-grad text-white shadow-[0_10px_30px_-12px_rgba(238,48,48,.8)]'
            }`}
          >
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${p.published ? 'bg-casty-pink text-gold' : 'bg-white/20'}`}>
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                {p.published ? <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /> : <path d="M12 16V4M7 9l5-5 5 5M5 20h14" />}
              </svg>
            </span>
            <span className="min-w-0">
              <span className={`block text-[15px] font-black ${p.published ? 'text-ivory' : ''}`}>
                {publishing ? t.publishing : p.published ? t.publishedCta : t.publishCta}
              </span>
              {!p.published && <span className="block text-[12px] text-white/85">{t.publishCtaSub}</span>}
            </span>
          </button>
        </div>
      )}

      {/* 탭 */}
      <div className="mx-6 mt-5 grid grid-cols-3 rounded-full border border-ink-line bg-ink-2 p-1" role="tablist">
        {(['video', 'poster', 'lyrics'] as const).map((k) => (
          <button
            key={k}
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={`h-10 rounded-full text-[14px] font-semibold transition ${tab === k ? 'bg-white text-ivory shadow-sm' : 'text-ivory-dim'}`}
          >
            {k === 'video' ? t.tabVideo : k === 'poster' ? t.tabPoster : t.tabLyrics}
          </button>
        ))}
      </div>

      <section className="flex-1 px-6 pb-56 pt-5">
        {tab === 'video' ? (
          <MusicVideo production={p} audio={audio} onToggle={toggle} playing={playing} notify={notify} exportSignal={exportSignal} onExported={setMv} />
        ) : tab === 'poster' ? (
          <div className="animate-rise">
            <div className="mx-auto w-full max-w-[340px] overflow-hidden rounded-xl border border-gold/30 shadow-[0_30px_80px_-30px_rgba(238,48,48,.45)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={posterUrl} alt={p.libretto.title} className="block w-full" />
            </div>
            <p className="mt-4 text-center font-serif text-[15px] text-ivory-dim">“{p.libretto.tagline}”</p>
            {actorUrl && (
              <div className="mx-auto mt-8 w-full max-w-[340px]">
                <p className="mb-3 text-center text-[14px] font-black text-ivory">{t.actorTitle}</p>
                <div className="overflow-hidden rounded-2xl border border-ink-line shadow-[0_20px_50px_-25px_rgba(238,48,48,.6)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={actorUrl} alt={t.actorTitle} className="block w-full" />
                </div>
                <div className="mt-2">
                  <GhostButton className="w-full" onClick={() => !downloadBlob(p.actorPortrait!, `${name}-actor.jpg`) && notify(t.blockedToast)}>
                    {t.downloadPoster.replace(t.tabPoster, t.actorTitle)}
                  </GhostButton>
                </div>
              </div>
            )}
            {partnerUrl && (
              <div className="mx-auto mt-8 w-full max-w-[340px]">
                <p className="mb-3 text-center text-[14px] font-black text-ivory">{t.partnerCard}</p>
                <div className="overflow-hidden rounded-2xl border border-ink-line shadow-[0_20px_50px_-25px_rgba(238,48,48,.6)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={partnerUrl} alt={t.partnerCard} className="block w-full" />
                </div>
              </div>
            )}
          </div>
        ) : (
          <ol className="animate-rise space-y-7">
            {p.libretto.sections.map((s, si) => (
              <li key={si}>
                <div className="mb-3 flex items-center gap-3">
                  <span className="font-display text-[11px] uppercase tracking-[0.3em] text-gold/80">{s.label}</span>
                  <span className="gold-line flex-1 opacity-40" />
                </div>
                <ul className="space-y-2.5">
                  {s.lines.map((l) => {
                    const tm = p.song.timings.find((x) => x.lineId === l.id);
                    const isActive = l.id === active;
                    const past = tm ? time >= tm.end : false;
                    return (
                      <li
                        key={l.id}
                        ref={(el) => {
                          lineRefs.current[l.id] = el;
                        }}
                      >
                        <button
                          onClick={() => jumpTo(l.id)}
                          className={`w-full text-left font-serif leading-snug transition-all duration-300 ${
                            isActive ? 'scale-[1.02] text-[20px] font-bold text-gold-light' : past ? 'text-[17px] text-ivory-mute' : 'text-[17px] text-ivory-dim'
                          }`}
                        >
                          {p.input.vocal === 'duet' && (
                            <span
                              className={`mr-2 inline-block rounded-full px-2 py-0.5 align-middle font-sans text-[10.5px] font-semibold ${
                                l.singer === 'AB' ? 'bg-gold/20 text-gold-light' : l.singer === 'A' ? 'bg-ivory/10 text-ivory-dim' : 'bg-velvet/60 text-ivory'
                              }`}
                            >
                              {l.singer === 'AB' ? t.singerAB : l.singer === 'A' ? t.singerA('duet') : t.singerB}
                            </span>
                          )}
                          {l.text}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ol>
        )}
        {p.song.provider !== 'api' && <p className="mt-8 text-center text-[11.5px] text-ivory-mute">{t.mockNotice}</p>}
      </section>

      {/* 하단 플레이어 + 액션 */}
      <div className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-[460px] border-t border-ink-line bg-white/95 px-5 pb-[calc(var(--safe-bottom)+14px)] pt-3 backdrop-blur-xl">
        <audio
          ref={audio}
          src={audioUrl}
          preload="auto"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => {
            setPlaying(false);
            setTime(0);
            if (audio.current) audio.current.currentTime = 0;
          }}
        />
        <div className="flex items-center gap-4">
          <button
            onClick={toggle}
            aria-label={playing ? t.pause : t.play}
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gold-grad text-white shadow-[0_0_30px_-6px_rgba(238,48,48,.8)] active:scale-95"
          >
            {playing ? (
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor">
                <rect x="6" y="5" width="4" height="14" rx="1" />
                <rect x="14" y="5" width="4" height="14" rx="1" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="ml-1 h-6 w-6" fill="currentColor">
                <path d="M7 4.5v15l13-7.5z" />
              </svg>
            )}
          </button>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between text-[12px] text-ivory-mute">
              <span className="truncate pr-2 text-ivory-dim">
                {active ? p.libretto.sections.flatMap((s) => s.lines).find((l) => l.id === active)?.text : time < timingStart && playing ? '♪ Overture' : p.libretto.title}
              </span>
              <span className="shrink-0 tabular-nums">
                {fmt(time)} / {fmt(p.song.duration)}
              </span>
            </div>
            <input
              type="range"
              className="seek w-full"
              min={0}
              max={p.song.duration}
              step={0.1}
              value={time}
              style={{ ['--p' as string]: `${progressPct}%` }}
              onChange={(e) => seek(Number(e.target.value))}
              aria-label="seek"
            />
          </div>
        </div>
        <div className="mt-2 grid grid-cols-4 gap-2">
          <Action onClick={onSave} label={saved ? t.saved : t.save} disabled={saved}>
            {saved ? <path d="M5 12l4 4 10-10" /> : <path d="M6 3h12v18l-6-4-6 4z" />}
          </Action>
          <Action onClick={() => setSheet(true)} label={t.share}>
            <path d="M12 3v13M7 8l5-5 5 5M5 14v6h14v-6" />
          </Action>
          {p.fromGallery ? (
            <Action
              onClick={() => {
                if (liked) return;
                setLiked(true);
                onLike?.();
              }}
              label={`${t.like} ${p.likes ?? 0}`}
              disabled={liked}
            >
              <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill={liked ? 'currentColor' : 'none'} />
            </Action>
          ) : (
            <Action onClick={onRemake} label={t.remake} disabled={!canRemake}>
              <path d="M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5" />
            </Action>
          )}
          <Action onClick={onNew} label={p.fromGallery ? t.makeMine : t.newShow}>
            <path d="M12 5v14M5 12h14" />
          </Action>
        </div>
      </div>

      {/* 공유 시트 */}
      {instaPending && mv && (
        <div className="fixed inset-x-0 bottom-[calc(var(--safe-bottom)+150px)] z-40 mx-auto flex max-w-[460px] justify-center px-6">
          <button
            onClick={() => {
              setInstaPending(false);
              shareVideoToInsta(mv);
            }}
            className="flex h-14 w-full animate-rise items-center justify-center gap-2.5 rounded-2xl bg-[linear-gradient(45deg,#F9CE34,#EE2A7B,#6228D7)] text-[16px] font-bold text-white shadow-[0_16px_40px_-12px_rgba(238,42,123,.8)]"
          >
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
              <circle cx="12" cy="12" r="4" />
            </svg>
            {t.instaReady}
          </button>
        </div>
      )}
      {sheet && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm" onClick={() => setSheet(false)}>
          <div
            role="dialog"
            aria-label={t.shareTitle}
            className="max-h-[90dvh] w-full max-w-[460px] animate-rise overflow-y-auto rounded-t-[28px] bg-white px-6 pb-[calc(var(--safe-bottom)+24px)] pt-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-ink-line" />
            <h2 className="text-center font-serif text-[18px] font-bold text-ivory">{t.shareTitle}</h2>
            <button
              onClick={shareInstagram}
              className="mt-5 flex h-14 w-full items-center justify-center gap-2.5 rounded-2xl bg-[linear-gradient(45deg,#F9CE34,#EE2A7B,#6228D7)] text-[16px] font-bold text-white shadow-[0_12px_30px_-12px_rgba(238,42,123,.7)] active:scale-[.98]"
            >
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
                <circle cx="12" cy="12" r="4" />
                <circle cx="17.2" cy="6.8" r="0.6" fill="currentColor" />
              </svg>
              {t.shareInsta}
            </button>
            <p className="mt-1.5 text-center text-[12px] text-ivory-mute">{mv ? t.shareInstaHintVideo : t.shareInstaHint}</p>
            {(onPublish || p.published) && (
              <div className="mt-5">
                <GoldButton onClick={publishAndSend} disabled={publishing}>
                  {publishing ? t.publishing : p.published ? t.sendLink : t.publish}
                </GoldButton>
                <p className="mt-1.5 text-center text-[12px] text-ivory-mute">{t.publishHint}</p>
              </div>
            )}
            <div className="mt-5 space-y-2">
              <GoldButton onClick={shareSong} className={onPublish || p.published ? '!bg-none !bg-ivory !shadow-none' : ''}>
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 18V5l11-2v13" />
                  <circle cx="6" cy="18" r="3" />
                  <circle cx="17" cy="16" r="3" />
                </svg>
                {t.shareSong}
              </GoldButton>
              <p className="text-center text-[12px] text-ivory-mute">{t.shareSongHint}</p>

              <div className="grid grid-cols-3 gap-2">
                <GhostButton className="whitespace-nowrap px-1 text-[14px]" onClick={() => !downloadBlob(p.poster, `${name}.jpg`) && notify(t.blockedToast)}>{t.downloadPoster}</GhostButton>
                <GhostButton className="whitespace-nowrap px-1 text-[14px]" onClick={() => !downloadBlob(p.audio, `${name}.${audioExt}`) && notify(t.blockedToast)}>{t.downloadSong}</GhostButton>
                <GhostButton
                  className="whitespace-nowrap px-1 text-[14px]"
                  onClick={async () => {
                    if (mv) {
                      const file = new File([mv.blob], `${name}.${mv.ext}`, { type: mv.blob.type });
                      const ok = await nativeShare({ title: p.libretto.title, text: shareText, files: [file] });
                      if (!ok && !downloadBlob(mv.blob, `${name}.${mv.ext}`)) notify(t.blockedToast);
                      return;
                    }
                    // 아직 영상 파일이 없으면 뮤직비디오 탭에서 바로 만들기 시작
                    setSheet(false);
                    setTab('video');
                    setExportSignal((n) => n + 1);
                    notify(t.mvMaking);
                  }}
                >
                  {t.saveVideoBtn}
                </GhostButton>
              </div>
            </div>

            <div className="mt-6 border-t border-ink-line pt-4">
              <p className="mb-3 text-[13px] font-bold text-ivory">{hasShowLink ? t.linkShow : t.linkApp}</p>
              <div className="grid grid-cols-4 gap-3 text-center">
                <ShareIcon label={t.kakaoTalk} onClick={shareKakao}>
                  <path d="M12 4c5 0 9 3 9 7s-4 7-9 7c-.6 0-1.2 0-1.8-.1L6 20.5l1.2-3.7C4.7 15.5 3 13.4 3 11c0-4 4-7 9-7z" />
                </ShareIcon>
                <ShareLink label="X" href={snsLinks(shareUrl, shareText).x}>
                  <path d="M4 4l16 16M20 4L4 20" />
                </ShareLink>
                <ShareIcon label={t.copyLink} onClick={async () => notify((await copyText(`${shareText} ${shareUrl}`)) ? t.copied : t.blockedToast)}>
                  <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
                </ShareIcon>
              </div>
              {!hasShowLink && <p className="mt-3 text-[12px] leading-relaxed text-ivory-mute">{t.linkNote}</p>}
            </div>
            <div className="mt-4">
              <GhostButton onClick={() => setSheet(false)} className="w-full">
                OK
              </GhostButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Action({ onClick, label, disabled, children }: { onClick: () => void; label: string; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button onClick={onClick} disabled={disabled} className="flex h-14 flex-col items-center justify-center gap-1 rounded-xl text-ivory-dim transition active:bg-ink-3 disabled:text-gold">
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        {children}
      </svg>
      <span className="text-[11.5px]">{label}</span>
    </button>
  );
}

function ShareIcon({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className="flex flex-col items-center gap-2">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-ink-2 text-ivory active:bg-ink-3">
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          {children}
        </svg>
      </span>
      <span className="text-[12px] text-ivory-dim">{label}</span>
    </button>
  );
}

function ShareLink({ label, href, children }: { label: string; href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="flex flex-col items-center gap-2">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-ink-2 text-ivory active:bg-ink-3">
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          {children}
        </svg>
      </span>
      <span className="text-[12px] text-ivory-dim">{label}</span>
    </a>
  );
}
