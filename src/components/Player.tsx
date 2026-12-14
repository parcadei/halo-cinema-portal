import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { foundationQuizzes } from '../data/foundationQuizzes';
import { FoundationQuizModal } from './FoundationQuizModal';
import { ListChecks, Maximize, Minimize, Music, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { StageHost } from '../engine/StageHost';
import { Timeline, type CinemaTourSpec } from '../engine/cinema';
const clock = (seconds: number) =>
  [Math.floor(seconds / 60), Math.floor(seconds % 60)]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');

export function Player({ tour }: { tour: CinemaTourSpec }) {
  const frame = useRef<HTMLDivElement>(null);
  const [captions, setCaptions] = useState(true);
  const [idle, setIdle] = useState(false);
  const timer = useRef<number>(0);
  const reveal = useCallback(() => {
    setIdle(false);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setIdle(true), 1800);
  }, []);
  const hideBar = useCallback(() => {
    clearTimeout(timer.current);
    setIdle(true);
  }, []);
  const canvas = useRef<HTMLCanvasElement>(null);
  const host = useRef<StageHost | null>(null);
  const voiceRef = useRef<HTMLAudioElement | null>(null);
  const musicRef = useRef<HTMLAudioElement | null>(null);
  const [timeline] = useState(() => new Timeline(tour));
  const [, update] = useReducer((n) => n + 1, 0);
  const [failed, fail] = useState(false);
  const [maximized, maximize] = useState(false);
  const [muted, setMuted] = useState(false);
  const [musicOn, setMusicOn] = useState(true);

  const { playing, time: t } = timeline;
  const quiz = foundationQuizzes[tour.id];
  const [quizOpen, setQuizOpen] = useState(false);
  const shown = useRef(false);
  const wasPlaying = useRef(false);
  const nearEnd = t >= tour.duration - 0.05;

  const openQuiz = useCallback(() => {
    timeline.pause();
    setQuizOpen(true);
  }, [timeline]);

  useEffect(() => {
    // Timeline can cross the threshold and pause in a single frame.
    const reachedEnd = nearEnd && (playing || wasPlaying.current);
    wasPlaying.current = playing;
    if (!quiz || quizOpen || shown.current || !reachedEnd) return;
    const delay = window.setTimeout(() => {
      shown.current = true;
      openQuiz();
    }, 400);
    return () => clearTimeout(delay);
  }, [nearEnd, playing, quiz, openQuiz, quizOpen]);

  useEffect(() => {
    if (playing) reveal();
    return () => clearTimeout(timer.current);
  }, [playing, reveal]);
  const syncAudioToTimeline = useCallback(
    (forceSeek = false) => {
      const v = voiceRef.current;
      const m = musicRef.current;
      if (v) {
        v.muted = muted;
        v.playbackRate = timeline.speed;
        const vEnd = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : tour.duration;
        if (forceSeek && Number.isFinite(v.duration)) {
          v.currentTime = Math.min(timeline.time, Math.max(0, v.duration - 0.05));
        } else if (forceSeek) {
          v.currentTime = timeline.time;
        }
        if (timeline.playing && timeline.time < vEnd - 0.05) {
          if (v.paused) {
            void v.play().catch(() => {});
          }
        } else if (!v.paused) {
          v.pause();
        }
      }
      if (m) {
        const baseVol = tour.audio?.musicVolume ?? 0.16;
        const rem = Math.max(0, tour.duration - timeline.time);
        m.muted = !musicOn;
        m.volume = rem < 2 ? baseVol * (rem / 2) : baseVol;
        m.playbackRate = timeline.speed;
        if (forceSeek && Number.isFinite(m.duration) && m.duration > 0) {
          m.currentTime = timeline.time % m.duration;
        }
        if (timeline.playing && rem > 0.02) {
          if (m.paused) void m.play().catch(() => {});
        } else if (!m.paused) {
          m.pause();
        }
      }
    },
    [muted, musicOn, timeline, tour.audio?.musicVolume, tour.duration],
  );

  useEffect(() => {
    syncAudioToTimeline(false);
  }, [playing, muted, musicOn, timeline.speed, syncAudioToTimeline]);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const baseVol = tour.audio?.musicVolume ?? 0.16;
    const tick = () => {
      const v = voiceRef.current;
      if (v && !v.paused && !v.ended && v.readyState >= 2 && Number.isFinite(v.currentTime)) {
        if (Math.abs(v.currentTime - timeline.time) > 0.06) {
          timeline.seek(v.currentTime);
          update();
        }
      }
      const m = musicRef.current;
      if (m) {
        const rem = Math.max(0, tour.duration - timeline.time);
        m.volume = rem < 2 ? baseVol * (rem / 2) : baseVol;
        if (rem <= 0.02 && !m.paused) {
          m.pause();
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, timeline, tour.audio?.voiceover, tour.audio?.musicVolume, tour.duration]);

  useEffect(() => {
    const gl = canvas.current!.getContext('webgl2', { powerPreference: 'high-performance' });
    if (!gl) {
      fail(true);
      return;
    }
    const stage = new StageHost(canvas.current!, timeline, update);
    host.current = stage;
    const voice = voiceRef.current,
      music = musicRef.current;
    return () => {
      voice?.pause();
      music?.pause();
      stage.dispose();
      host.current = null;
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
  }, [timeline]);
  const refresh = useCallback(
    (seekAudio = false) => {
      host.current?.resetView();
      syncAudioToTimeline(seekAudio);
      update();
    },
    [syncAudioToTimeline],
  );
  const toggle = useCallback(() => {
    if (timeline.playing) timeline.pause();
    else {
      if (timeline.time === 0 || timeline.time >= tour.duration) shown.current = false;
      timeline.play();
    }
    host.current?.resetView(true);
    syncAudioToTimeline(timeline.playing);
    update();
  }, [timeline, syncAudioToTimeline]);
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (quizOpen || e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.code === 'KeyC' && !e.repeat) setCaptions((v) => !v);
      if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        if (!e.repeat) toggle();
      }
      if (e.target instanceof HTMLInputElement) return;
      if (['ArrowLeft', 'ArrowRight', 'Home'].includes(e.code)) {
        e.preventDefault();
        timeline.seek(e.code === 'Home' ? 0 : timeline.time + (e.code === 'ArrowLeft' ? -1 : 1));
        refresh(true);
      }
    }
    const fullscreen = () => maximize(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', fullscreen);
    window.addEventListener('keydown', keys);
    return () => {
      document.removeEventListener('fullscreenchange', fullscreen);
      window.removeEventListener('keydown', keys);
    };
  }, [timeline, toggle, refresh, quizOpen]);
  return (
    <div
      ref={frame}
      className={'stage' + (playing ? ' playing' : '') + (playing && idle ? ' idle' : '')}
      onPointerEnter={reveal}
      onPointerMove={reveal}
      onPointerDown={reveal}
      onPointerLeave={hideBar}
      onKeyDown={reveal}
    >
      <canvas
        ref={canvas}
        tabIndex={0}
        aria-label="Hardware film. Space plays or pauses. Drag when paused to orbit, scroll to zoom, Shift-drag to pan. C toggles captions."
        onPointerDown={(e) => {
          if (!playing && e.button === 0) e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId))
            host.current?.inspect(e.movementX, e.movementY, e.shiftKey);
        }}
        onDoubleClick={() => refresh()}
      />
      {failed && (
        <div role="alert">
          This film needs WebGL 2. Try another browser or read the write-up below.
        </div>
      )}

      <div className="overlay">
        {captions && timeline.caption && (
          <div className="caption">
            {timeline.caption
              .replace(/(\d)[–—](?=\d)/g, '$1 to ')
              .replace(/\s*[–—]\s*/g, ', ')
              .replace(/,\s*,/g, ',')}
          </div>
        )}
        <div className="transport">
          <button className="play" aria-label={playing ? 'Pause' : 'Play'} onClick={toggle}>
            {playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
          </button>

          <div className="scrub">
            <input
              type="range"
              aria-label="Timeline"
              min="0"
              max={tour.duration}
              step="0.01"
              value={t}
              style={{ backgroundSize: (100 * t) / tour.duration + '% 100%' }}
              onChange={(e) => {
                timeline.seek(e.target.valueAsNumber);
                refresh(true);
              }}
            />
            {tour.beats.slice(1).map((b) => (
              <i key={b.start} style={{ left: (100 * b.start) / tour.duration + '%' }} />
            ))}
          </div>

          <time>
            {clock(t)} / {clock(tour.duration)}
          </time>
          <button aria-label="Narration" aria-pressed={!muted} onClick={() => setMuted((v) => !v)}>
            {muted ? <VolumeX /> : <Volume2 />}
            <span>Narration</span>
          </button>
          <button aria-label="Music" aria-pressed={musicOn} onClick={() => setMusicOn((v) => !v)}>
            <Music />
            <span>Music</span>
          </button>
          <button
            aria-label="Captions"
            aria-pressed={captions}
            onClick={() => setCaptions((v) => !v)}
          >
            CC
          </button>
          {quiz && (
            <button aria-label="Quick Check" aria-haspopup="dialog" onClick={openQuiz}>
              <ListChecks />
              <span>Quick Check</span>
            </button>
          )}
          {document.fullscreenEnabled && (
            <button
              aria-label={maximized ? 'Exit fullscreen' : 'Enter fullscreen'}
              onClick={() =>
                maximized ? document.exitFullscreen() : frame.current?.requestFullscreen()
              }
            >
              {maximized ? <Minimize /> : <Maximize />}
            </button>
          )}
        </div>
      </div>
      {quiz && quizOpen && (
        <FoundationQuizModal
          id={tour.id}
          quiz={quiz}
          onClose={() => setQuizOpen(false)}
          onReplay={() => {
            setQuizOpen(false);
            timeline.seek(0);
            toggle();
          }}
        />
      )}
      {tour.audio?.voiceover && <audio ref={voiceRef} src={tour.audio.voiceover} preload="auto" />}
      {tour.audio?.music && <audio ref={musicRef} src={tour.audio.music} loop preload="auto" />}
    </div>
  );
}
