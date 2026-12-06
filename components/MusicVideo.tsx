'use client';
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { useI18n } from '@/lib/i18n';
import { downloadBlob, nativeShare, safeFilename } from '@/lib/share';
import { videoClips, type Production } from '@/lib/types';
import { drawFrame, prepareAssets, VH, VW, type VideoAssets } from '@/lib/video/renderer';
import { GhostButton, GoldButton } from './ui';

interface Props {
  production: Production;
  audio: RefObject<HTMLAudioElement | null>;
  onToggle: () => void;
  playing: boolean;
  notify: (m: string) => void;
  /** 값이 바뀌면 영상 만들기를 자동 시작 (공유 화면의 '영상 저장'에서 호출) */
  exportSignal?: number;
  onExported?: (v: { blob: Blob; ext: string }) => void;
}

function pickMime() {
  if (typeof MediaRecorder === 'undefined') return null;
  return (
    ['video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find((m) =>
      MediaRecorder.isTypeSupported(m),
    ) ?? null
  );
}

export default function MusicVideo({ production: p, audio, onToggle, playing, notify, exportSignal = 0, onExported }: Props) {
  const { t } = useI18n();
  const canvas = useRef<HTMLCanvasElement>(null);
  const assets = useRef<VideoAssets | null>(null);
  const clock = useRef<HTMLAudioElement | null>(null); // 녹화 중에는 녹화용 오디오가 시계
  const clips = useMemo(() => videoClips(p), [p]);
  const clipVids = useRef<(HTMLVideoElement | null)[]>([]);
  const clipUrls = useMemo(() => clips.map((c) => URL.createObjectURL(c.video)), [clips]);
  useEffect(() => () => clipUrls.forEach((u) => URL.revokeObjectURL(u)), [clipUrls]);
  const [ready, setReady] = useState(false);
  const [rec, setRec] = useState<number | null>(null);
  const [video, setVideo] = useState<{ blob: Blob; url: string; ext: string } | null>(null);

  useEffect(() => {
    let alive = true;
    prepareAssets(p).then((a) => {
      if (!alive) return;
      assets.current = a;
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, [p]);

  // 렌더 루프: 오디오 시간에 맞춰 프레임을 그림
  useEffect(() => {
    if (!ready) return;
    const ctx = canvas.current!.getContext('2d')!;
    let raf = 0;
    let lastT = -1;
    const loop = () => {
      const src = clock.current ?? audio.current;
      const tm = src?.currentTime ?? 0;
      const moving = !!src && !src.paused;
      // 장면 영상들을 노래 시간에 맞춰 재생/정지 (지금 구간의 장면만 재생)
      let scene: { el: HTMLVideoElement; start: number; end: number } | null = null;
      clips.forEach((c, i) => {
        const v = clipVids.current[i];
        if (!v) return;
        const inClip = tm >= c.start && tm <= c.end;
        if (inClip) {
          scene = { el: v, start: c.start, end: c.end };
          const want = tm - c.start;
          if (moving) {
            if (Math.abs(v.currentTime - want) > 0.3) v.currentTime = Math.max(0, want);
            if (v.paused) v.play().catch(() => {});
          } else if (Math.abs(v.currentTime - want) > 0.3) v.currentTime = Math.max(0, want);
        } else if (!v.paused) v.pause();
      });
      if (moving || tm !== lastT || scene) drawFrame(ctx, p, assets.current!, moving ? tm : Math.max(tm, 2.4), scene);
      lastT = tm;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [ready, p, audio, clips]);

  useEffect(() => () => void (video && URL.revokeObjectURL(video.url)), [video]);

  // 영상 녹화는 별도의 오디오로 진행 — 화면의 <audio>를 Web Audio에 연결하면
  // iOS에서 무음 모드일 때 노래가 안 들리게 되므로, 원래 플레이어는 건드리지 않음
  const exportVideo = async () => {
    const mime = pickMime();
    if (!canvas.current || !mime || !canvas.current.captureStream || typeof AudioContext === 'undefined') {
      notify(t.videoUnsupported);
      return;
    }
    const url = URL.createObjectURL(p.audio);
    const rec2 = new Audio(url);
    rec2.preload = 'auto';
    let ctx: AudioContext | null = null;
    try {
      audio.current?.pause();
      ctx = new AudioContext();
      const src = ctx.createMediaElementSource(rec2);
      const dest = ctx.createMediaStreamDestination();
      src.connect(ctx.destination);
      src.connect(dest);
      await ctx.resume();
      const stream = new MediaStream([...canvas.current.captureStream(30).getVideoTracks(), ...dest.stream.getAudioTracks()]);
      const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 4_000_000 });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      const done = new Promise<void>((r) => (recorder.onstop = () => r()));

      setVideo(null);
      setRec(0);
      clock.current = rec2;
      recorder.start(1000);
      await rec2.play();
      const tick = setInterval(() => setRec(Math.round((rec2.currentTime / (p.song.duration || 1)) * 100)), 500);
      await new Promise<void>((r) => rec2.addEventListener('ended', () => r(), { once: true }));
      clearInterval(tick);
      recorder.stop();
      await done;
      const type = mime.split(';')[0];
      const blob = new Blob(chunks, { type });
      const ext = type.includes('mp4') ? 'mp4' : 'webm';
      setVideo({ blob, url: URL.createObjectURL(blob), ext });
      onExported?.({ blob, ext });
      notify(t.videoReady);
    } catch (e) {
      console.error(e);
      notify(t.videoUnsupported);
    } finally {
      clock.current = null;
      rec2.pause();
      ctx?.close().catch(() => {});
      URL.revokeObjectURL(url);
      setRec(null);
    }
  };

  // 공유 화면에서 요청하면 준비되는 대로 자동 시작
  useEffect(() => {
    if (!exportSignal || !ready || rec !== null) return;
    exportVideo();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exportSignal, ready]);

  const name = safeFilename(p.libretto.title);

  return (
    <div className="animate-rise">
      <button
        onClick={onToggle}
        disabled={rec !== null}
        style={{ width: 'min(300px, max(200px, calc((100dvh - 430px) * 0.5625)))' }}
        className="relative mx-auto block aspect-[9/16] overflow-hidden rounded-2xl border border-gold/30 bg-ink-2 shadow-[0_30px_80px_-30px_rgba(238,48,48,.45)]"
        aria-label={playing ? t.pause : t.play}
      >
        <canvas ref={canvas} width={VW} height={VH} className="h-full w-full" />
        {clipUrls.map((u, i) => (
          <video key={u} ref={(el) => void (clipVids.current[i] = el)} src={u} muted playsInline preload="auto" className="hidden" />
        ))}
        {!playing && rec === null && ready && (
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-ink/60 text-gold-light backdrop-blur">
              <svg viewBox="0 0 24 24" className="ml-1 h-7 w-7" fill="currentColor">
                <path d="M7 4.5v15l13-7.5z" />
              </svg>
            </span>
          </span>
        )}
        {!ready && <span className="absolute inset-0 animate-pulse bg-ink-3" />}
      </button>
      <p className="mx-auto mt-3 max-w-[300px] text-center text-[12.5px] text-ivory-mute">{t.videoHint}</p>

      <div className="mx-auto mt-4 max-w-[300px] space-y-2">
        {rec !== null ? (
          <div className="rounded-full border border-gold/40 p-1">
            <div className="flex h-10 items-center justify-center rounded-full bg-gold/10 text-[14px] text-gold-light" style={{ background: `linear-gradient(90deg, rgba(238,48,48,.3) ${rec}%, transparent ${rec}%)` }}>
              ● {t.recording(rec)}
            </div>
          </div>
        ) : (
          <GoldButton onClick={exportVideo} className="h-12" disabled={!ready}>
            {t.makeVideo}
          </GoldButton>
        )}
        {video && (
          <div className="grid grid-cols-2 gap-2">
            <GoldButton
              className="col-span-2 h-12"
              onClick={async () => {
                const file = new File([video.blob], `${name}.${video.ext}`, { type: video.blob.type });
                const ok = await nativeShare({ title: p.libretto.title, text: t.shareText(p.libretto.title), files: [file] });
                if (!ok && !downloadBlob(video.blob, `${name}.${video.ext}`)) notify(t.blockedToast);
              }}
            >
              {t.saveToPhotos}
            </GoldButton>
            <GhostButton className="col-span-2" onClick={() => !downloadBlob(video.blob, `${name}.${video.ext}`) && notify(t.blockedToast)}>
              {t.saveToFiles}
            </GhostButton>
          </div>
        )}
      </div>
    </div>
  );
}
