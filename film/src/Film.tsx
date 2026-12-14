import { memo, useCallback, useEffect, useRef, useState } from 'react';
import {
  BRAND,
  FILM_DURATION,
  FilmGrain,
  FullscreenIcon,
  NauticalGrid,
  PauseIcon,
  PlayIcon,
  RegistrationMarks,
  STAGE_H,
  STAGE_W,
  StageHUD,
  VolumeOffIcon,
  VolumeOnIcon
} from './filmPrimitives';
import { IntroScene, NightPlateScene, OutroScene, PondAndEconomyScene } from './filmScenes';
import { FilmAudioController } from './filmAudio';

declare global {
  interface Window {
    __film?: {
      seek: (seconds: number) => void;
      duration: number;
    };
  }
}

/* Pure deterministic root canvas: state = f(t) */
export function FilmCanvas({ t }: { t: number }) {
  /* Flip HUD contrast only when the Night Plate wipe crosses the top HUD band (y ~ 60px) */
  const hudDark = t >= 21.82 && t < 28.82;

  return (
    <div
      style={{
        position: 'relative',
        width: STAGE_W,
        height: STAGE_H,
        overflow: 'hidden',
        background: `linear-gradient(180deg, ${BRAND.parchmentTop} 0%, ${BRAND.parchmentBot} 100%)`,
        perspective: '1400px',
        transformStyle: 'preserve-3d',
        WebkitFontSmoothing: 'antialiased',
        textRendering: 'geometricPrecision',
        userSelect: 'none'
      }}
    >
      {/* Subtle overhead radial studio key light */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          background: 'radial-gradient(ellipse at 50% -10%, rgba(255,255,255,0.72) 0%, transparent 64%)',
          pointerEvents: 'none'
        }}
      />

      <NauticalGrid t={t} dark={false} />

      <IntroScene t={t} />
      <PondAndEconomyScene t={t} />
      <NightPlateScene t={t} />
      <OutroScene t={t} />

      <StageHUD t={t} dark={hudDark} />
      <RegistrationMarks dark={hudDark} />
      <FilmGrain dark={hudDark} />
    </div>
  );
}

interface FilmStageRunnerProps {
  initialT: number;
  scale: number;
  playingRef: React.MutableRefObject<boolean>;
  tRef: React.MutableRefObject<number>;
  audioRef: React.MutableRefObject<FilmAudioController | null>;
  rootRef: React.RefObject<HTMLElement | null>;
  scrubberRef: React.RefObject<HTMLInputElement | null>;
  timecodeRef: React.RefObject<HTMLSpanElement | null>;
  registerSeek: (fn: (seconds: number) => void) => void;
}

/* Isolated 120Hz stage runner: FilmPlayer controls perform 0 React re-renders/sec during playback */
const FilmStageRunner = memo(function FilmStageRunner({
  initialT,
  scale,
  playingRef,
  tRef,
  audioRef,
  rootRef,
  scrubberRef,
  timecodeRef,
  registerSeek
}: FilmStageRunnerProps) {
  const [t, setT] = useState<number>(initialT);
  const lastTimecodeSecRef = useRef<number>(-1);

  useEffect(() => {
    const seek = (seconds: number) => {
      const clamped = Math.max(0, Math.min(FILM_DURATION, Number(seconds) || 0));
      tRef.current = clamped;
      setT(clamped);
      audioRef.current?.seek(clamped);
      if (scrubberRef.current) scrubberRef.current.value = String(clamped);
      if (timecodeRef.current) {
        timecodeRef.current.textContent = `${clamped.toFixed(1)}s / ${FILM_DURATION.toFixed(1)}s`;
      }
      if (rootRef.current) {
        rootRef.current.dataset.filmTime = clamped.toFixed(3);
      }
    };
    registerSeek(seek);
  }, [audioRef, registerSeek, rootRef, scrubberRef, tRef, timecodeRef]);

  useEffect(() => {
    let rafId = 0;
    let lastNow = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
      lastNow = now;

      if (playingRef.current) {
        let next = tRef.current + dt;
        if (next >= FILM_DURATION) {
          next = 0;
          audioRef.current?.seek(0);
        }
        tRef.current = next;
        setT(next);
        audioRef.current?.syncPlayback(next, true);

        if (scrubberRef.current) scrubberRef.current.value = String(next);
        if (rootRef.current) rootRef.current.dataset.filmTime = next.toFixed(3);

        const wholeSec = Math.floor(next);
        if (wholeSec !== lastTimecodeSecRef.current && timecodeRef.current) {
          lastTimecodeSecRef.current = wholeSec;
          timecodeRef.current.textContent = `${next.toFixed(1)}s / ${FILM_DURATION.toFixed(1)}s`;
        }
      } else {
        audioRef.current?.syncPlayback(tRef.current, false);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [audioRef, playingRef, rootRef, scrubberRef, tRef, timecodeRef]);

  return (
    <div
      style={{
        width: STAGE_W * scale,
        height: STAGE_H * scale,
        borderRadius: 16,
        overflow: 'hidden',
        boxShadow: '0 24px 64px rgba(0, 0, 0, 0.6)',
        border: `2px solid ${BRAND.woodBorder}`
      }}
    >
      <div
        style={{
          width: STAGE_W,
          height: STAGE_H,
          transform: `scale(${scale})`,
          transformOrigin: 'top left'
        }}
      >
        <FilmCanvas t={t} />
      </div>
    </div>
  );
});

export function FilmPlayer() {
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const initialT = prefersReduced ? 10.6 : 0;

  const [playing, setPlaying] = useState<boolean>(!prefersReduced);
  const [muted, setMuted] = useState<boolean>(true);
  const [scale, setScale] = useState<number>(1);
  const [statusMessage, setStatusMessage] = useState<string>(
    prefersReduced ? 'Reduced motion active: paused on poster frame' : ''
  );

  const tRef = useRef<number>(initialT);
  const playingRef = useRef<boolean>(playing);
  const audioRef = useRef<FilmAudioController | null>(null);
  const rootRef = useRef<HTMLElement | null>(null);
  const scrubberRef = useRef<HTMLInputElement | null>(null);
  const timecodeRef = useRef<HTMLSpanElement | null>(null);
  const seekFnRef = useRef<(seconds: number) => void>(() => {});

  useEffect(() => {
    playingRef.current = playing;
  }, [playing]);

  /* Responsive stage scaling across 1440, 1024, 768, and 390px viewports */
  useEffect(() => {
    const updateScale = () => {
      const maxW = Math.max(320, window.innerWidth - 32);
      const maxH = Math.max(200, window.innerHeight - 136);
      setScale(Math.min(1, maxW / STAGE_W, maxH / STAGE_H));
    };
    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, []);

  const registerSeek = useCallback((fn: (seconds: number) => void) => {
    seekFnRef.current = fn;
    window.__film = { seek: fn, duration: FILM_DURATION };
  }, []);

  /* Initialize audio controller & cleanup */
  useEffect(() => {
    const audio = new FilmAudioController();
    audioRef.current = audio;

    return () => {
      delete window.__film;
      audio.dispose();
    };
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const nextMuted = !prev;
      audioRef.current?.unlockAndSetMuted(nextMuted, tRef.current, playingRef.current);
      setStatusMessage(nextMuted ? 'Audio muted' : 'Voiceover and music unmuted');
      return nextMuted;
    });
  }, []);

  const handleTogglePlay = useCallback(() => {
    setPlaying((prev) => {
      const next = !prev;
      playingRef.current = next;
      audioRef.current?.syncPlayback(tRef.current, next);
      setStatusMessage(next ? 'Launch film playing' : 'Launch film paused');
      return next;
    });
  }, []);

  const handleScrub = useCallback((ev: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(ev.target.value);
    seekFnRef.current(val);
  }, []);

  const handleFullscreen = useCallback(() => {
    const el = rootRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  /* Accessible keyboard shortcuts: Space (Play/Pause), M (Mute), Arrows (±2s), F (Fullscreen) */
  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      const tag = (ev.target as HTMLElement | null)?.tagName;
      const isRange = tag === 'INPUT';
      if (ev.code === 'Space' && !isRange && tag !== 'BUTTON') {
        ev.preventDefault();
        handleTogglePlay();
      } else if (ev.key === 'm' || ev.key === 'M') {
        ev.preventDefault();
        handleToggleMute();
      } else if (ev.key === 'f' || ev.key === 'F') {
        ev.preventDefault();
        handleFullscreen();
      } else if (ev.key === 'ArrowRight' && !isRange) {
        ev.preventDefault();
        seekFnRef.current(tRef.current + 2);
      } else if (ev.key === 'ArrowLeft' && !isRange) {
        ev.preventDefault();
        seekFnRef.current(tRef.current - 2);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleFullscreen, handleToggleMute, handleTogglePlay]);

  return (
    <main
      ref={rootRef}
      data-film-time={initialT.toFixed(3)}
      style={{
        minHeight: '100dvh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 16,
        paddingTop: 'max(16px, env(safe-area-inset-top))',
        paddingBottom: 'max(16px, env(safe-area-inset-bottom))',
        paddingLeft: 'max(16px, env(safe-area-inset-left))',
        paddingRight: 'max(16px, env(safe-area-inset-right))',
        background: 'radial-gradient(circle at center, #082f4e 0%, #041527 100%)'
      }}
    >
      <h1 className="sr-only">Lagoon Frenzy: Gone Fishing Launch Film</h1>
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {statusMessage}
      </div>

      <div style={{ position: 'relative' }}>
        <FilmStageRunner
          initialT={initialT}
          scale={scale}
          playingRef={playingRef}
          tRef={tRef}
          audioRef={audioRef}
          rootRef={rootRef}
          scrubberRef={scrubberRef}
          timecodeRef={timecodeRef}
          registerSeek={registerSeek}
        />

        {/* Clearly labeled Unmute pill when muted (unlocks Kokoro VO + Web Audio synchronously) */}
        {muted ? (
          <button
            type="button"
            className="film-btn"
            onClick={handleToggleMute}
            style={{
              position: 'absolute',
              right: 16,
              bottom: 16,
              borderRadius: 12,
              background: '#261403',
              border: `2px solid ${BRAND.gold}`,
              color: BRAND.gold,
              boxShadow: '0 10px 24px rgba(0,0,0,0.45)',
              zIndex: 70
            }}
          >
            <VolumeOffIcon />
            <span>Unmute voiceover &amp; music</span>
          </button>
        ) : null}
      </div>

      {/* Ref-driven Transport Controls (0 React re-renders/sec during playback) */}
      <div
        role="region"
        aria-label="Launch film playback controls"
        style={{
          width: Math.min(STAGE_W * scale, 920),
          maxWidth: '100%',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 12,
          padding: '8px 12px',
          borderRadius: 16,
          background: 'rgba(8, 47, 78, 0.94)',
          border: '1px solid rgba(56,189,248,0.32)'
        }}
      >
        <button
          type="button"
          className="film-btn"
          onClick={handleTogglePlay}
          aria-pressed={playing}
          style={{
            background: '#15803d',
            border: '1.5px solid #d49746',
            color: '#ffffff'
          }}
        >
          {playing ? <PauseIcon /> : <PlayIcon />}
          <span>{playing ? 'Pause' : 'Play'}</span>
        </button>

        <button
          type="button"
          className="film-btn"
          onClick={handleToggleMute}
          aria-pressed={!muted}
          style={{
            background: muted ? '#b45309' : '#0369a1',
            border: '1.5px solid #d49746',
            color: '#ffffff'
          }}
        >
          {muted ? <VolumeOffIcon /> : <VolumeOnIcon />}
          <span>{muted ? 'Unmute' : 'Mute'}</span>
        </button>

        <input
          ref={scrubberRef}
          type="range"
          className="film-scrubber"
          min={0}
          max={FILM_DURATION}
          step={0.05}
          defaultValue={initialT}
          onChange={handleScrub}
          aria-label="Seek launch film timeline"
        />

        <span
          ref={timecodeRef}
          style={{
            fontFamily: BRAND.fontMono,
            fontSize: 13,
            color: '#e0f2fe',
            minWidth: 100,
            textAlign: 'right',
            fontVariantNumeric: 'tabular-nums'
          }}
        >
          {initialT.toFixed(1)}s / {FILM_DURATION.toFixed(1)}s
        </span>

        <button
          type="button"
          className="film-btn"
          onClick={handleFullscreen}
          aria-label="Toggle fullscreen"
          style={{
            background: '#0f172a',
            border: '1.5px solid rgba(125,211,252,0.4)',
            color: '#e0f2fe'
          }}
        >
          <FullscreenIcon />
          <span>Fullscreen</span>
        </button>
      </div>
    </main>
  );
}
