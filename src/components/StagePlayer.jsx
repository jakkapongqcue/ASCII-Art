import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Box,
  Check,
  Compass,
  Copy,
  Move3d,
  Palette,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import AsciiCanvasView from './AsciiCanvasView';
import AsciiCanvas3D from './AsciiCanvas3D';

const SPEED_OPTIONS = [0.5, 1, 1.5, 2];

export default function StagePlayer({
  artwork,
  artworks,
  theme,
  onBack,
  onSelectArtwork,
}) {
  const isCinema3D = Boolean(artwork.isCinema3D);
  const is3D = Boolean(artwork.is3D);
  const totalFrames = artwork.frames.length;

  const [frameIndex, setFrameIndex] = useState(0);
  const [cinemaTime, setCinemaTime] = useState(0); // 0.0 -> 1.0 continuous timeline
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [isLooping, setIsLooping] = useState(true);
  const [monoMode, setMonoMode] = useState(false);
  const [copied, setCopied] = useState(false);

  // Interactive 3D camera orbit state
  const [yawOffset, setYawOffset] = useState(0);
  const [pitchOffset, setPitchOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef({ active: false, lastX: 0, lastY: 0 });
  const canvas3dRef = useRef(null);

  const hasCustomOrbit = Math.abs(yawOffset) > 0.01 || Math.abs(pitchOffset) > 0.01;

  // Reset state whenever selected artwork changes
  useEffect(() => {
    setFrameIndex(0);
    setCinemaTime(0);
    setIsPlaying(true);
    setCopied(false);
    setYawOffset(0);
    setPitchOffset(0);
    setIsDragging(false);
  }, [artwork.id]);

  // Continuous 60fps playback loop for Cinema HD 3D exhibits
  useEffect(() => {
    if (!isCinema3D || !isPlaying) return undefined;

    let rafId = 0;
    let lastTs = performance.now();
    const durationSec = artwork.durationSec || 16;

    const tick = (now) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      setCinemaTime((prev) => {
        const next = prev + (dt * speed) / durationSec;
        if (next < 1) return next;
        if (isLooping) return next % 1;
        setIsPlaying(false);
        return 1;
      });

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isCinema3D, isPlaying, speed, isLooping, artwork.durationSec]);

  // Discrete frame-accurate timer for Classic 2D exhibits
  useEffect(() => {
    if (isCinema3D || !isPlaying) return undefined;

    const current2D = artwork.frames[frameIndex] || artwork.frames[0];
    const baseDuration = current2D?.durationMs ?? 320;
    const delay = Math.max(55, Math.round(baseDuration / speed));

    const timer = setTimeout(() => {
      setFrameIndex((prev) => {
        if (prev + 1 < totalFrames) return prev + 1;
        if (isLooping) return 0;
        setIsPlaying(false);
        return prev;
      });
    }, delay);

    return () => clearTimeout(timer);
  }, [isCinema3D, isPlaying, frameIndex, artwork.frames, speed, totalFrames, isLooping]);

  const current2DFrame = !isCinema3D ? artwork.frames[frameIndex] || artwork.frames[0] : null;
  const currentPhase = isCinema3D
    ? artwork.getPhaseInfo(cinemaTime)
    : { label: current2DFrame.label, labelTh: current2DFrame.labelTh };

  const handleTogglePlay = useCallback(() => {
    setIsPlaying((prev) => {
      if (!prev) {
        if (isCinema3D && cinemaTime >= 0.995) setCinemaTime(0);
        if (!isCinema3D && frameIndex >= totalFrames - 1) setFrameIndex(0);
      }
      return !prev;
    });
  }, [isCinema3D, cinemaTime, frameIndex, totalFrames]);

  const handleReplay = useCallback(() => {
    setFrameIndex(0);
    setCinemaTime(0);
    setIsPlaying(true);
  }, []);

  const handleStepPrev = useCallback(() => {
    setIsPlaying(false);
    if (isCinema3D) {
      setCinemaTime((prev) => (prev - 0.025 + 1) % 1);
    } else {
      setFrameIndex((prev) => (prev - 1 + totalFrames) % totalFrames);
    }
  }, [isCinema3D, totalFrames]);

  const handleStepNext = useCallback(() => {
    setIsPlaying(false);
    if (isCinema3D) {
      setCinemaTime((prev) => (prev + 0.025) % 1);
    } else {
      setFrameIndex((prev) => (prev + 1) % totalFrames);
    }
  }, [isCinema3D, totalFrames]);

  const handleResetOrbit = useCallback(() => {
    setYawOffset(0);
    setPitchOffset(0);
  }, []);

  const handleCopyFrame = useCallback(async () => {
    try {
      const text = isCinema3D
        ? canvas3dRef.current?.getPlainText() || ''
        : current2DFrame.lines.join('\n');
      if (!text) return;
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }, [isCinema3D, current2DFrame]);

  // Interactive 3D pointer drag handlers
  const handlePointerDown = useCallback(
    (event) => {
      if (!is3D) return;
      event.currentTarget.setPointerCapture?.(event.pointerId);
      dragRef.current = {
        active: true,
        lastX: event.clientX,
        lastY: event.clientY,
      };
      setIsDragging(true);
    },
    [is3D]
  );

  const handlePointerMove = useCallback(
    (event) => {
      if (!is3D || !dragRef.current.active) return;
      const dx = event.clientX - dragRef.current.lastX;
      const dy = event.clientY - dragRef.current.lastY;
      dragRef.current.lastX = event.clientX;
      dragRef.current.lastY = event.clientY;

      setYawOffset((prev) => prev + dx * 0.012);
      setPitchOffset((prev) => Math.max(-0.55, Math.min(0.6, prev + dy * 0.008)));
    },
    [is3D]
  );

  const handlePointerUp = useCallback((event) => {
    if (!dragRef.current.active) return;
    event.currentTarget.releasePointerCapture?.(event.pointerId);
    dragRef.current.active = false;
    setIsDragging(false);
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA') {
        return;
      }
      if (event.code === 'Space') {
        event.preventDefault();
        handleTogglePlay();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        handleStepNext();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        handleStepPrev();
      } else if (event.key === 'r' || event.key === 'R') {
        event.preventDefault();
        handleReplay();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        onBack();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTogglePlay, handleStepNext, handleStepPrev, handleReplay, onBack]);

  const yawDeg = Math.round((yawOffset * 180) / Math.PI);
  const pitchDeg = Math.round((pitchOffset * 180) / Math.PI);
  const pct = Math.round(cinemaTime * 100);

  return (
    <section className="stage-view" aria-label={`Playing ${artwork.title}`}>
      {/* Top Navigation & Exhibit Switcher */}
      <div className="stage-nav">
        <button type="button" className="btn" onClick={onBack}>
          <ArrowLeft size={15} />
          <span>กลับสู่แกลเลอรี</span>
        </button>

        <div className="exhibit-tabs" role="tablist" aria-label="สลับผลงาน ASCII Art">
          {artworks.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={item.id === artwork.id}
              className={`exhibit-tab${item.id === artwork.id ? ' is-active' : ''}`}
              onClick={() => onSelectArtwork(item.id)}
            >
              <span>{item.number}</span>
              <span>{item.titleTh.replace(' (Cinema HD)', '')}</span>
              {item.is3D && <span className="tab-badge-3d">3D HD</span>}
            </button>
          ))}
        </div>
      </div>

      {/* Artwork Heading */}
      <div className="artwork-info-bar">
        <div>
          <div className="artwork-heading">
            <h1>{artwork.title}</h1>
            <span className="artwork-heading-th">{artwork.titleTh}</span>
            {is3D && (
              <span className="badge-3d badge-3d--lg">
                <Box size={12} />
                CINEMA 3D · BLOOM
              </span>
            )}
          </div>
          <p className="artwork-desc">{artwork.description}</p>
        </div>
      </div>

      {/* Main Exhibition Stage */}
      <div
        className="stage-frame"
        style={{ '--stage-accent': artwork.accentColor }}
      >
        <div className="stage-frame-chrome">
          <div className="chrome-left">
            <span className="traffic-dots" aria-hidden="true">
              <span className="traffic-dot" />
              <span className="traffic-dot" />
              <span className="traffic-dot" />
            </span>
            <span className="stage-meta-title">
              {theme === 'retro'
                ? `RUN ./artworks/${artwork.id}.${isCinema3D ? 'cinema3d.py' : 'ascii'}`
                : `EXHIBIT ${artwork.number} · ${artwork.subtitle}`}
            </span>
          </div>

          <span className="stage-meta-dim">
            {isPlaying ? '● PLAYING' : '❚❚ PAUSED'} · {artwork.canvas.cols}×
            {artwork.canvas.rows}
            {isCinema3D ? ' · 60 FPS' : ''} · {speed}×
          </span>
        </div>

        <div
          className={`stage-canvas-wrap${is3D ? ' stage-canvas-wrap--3d' : ''}${isCinema3D ? ' stage-canvas-wrap--cinema' : ''}${isDragging ? ' is-dragging' : ''}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          {is3D && (
            <div className="orbit-hud">
              <span className="orbit-hint">
                <Move3d size={13} />
                <span>
                  {hasCustomOrbit
                    ? `ORBIT YAW ${yawDeg >= 0 ? '+' : ''}${yawDeg}° · PITCH ${pitchDeg >= 0 ? '+' : ''}${pitchDeg}°`
                    : 'ลากเมาส์บนภาพเพื่อหมุนมุมกล้อง 3D'}
                </span>
              </span>
              {hasCustomOrbit && (
                <button
                  type="button"
                  className="orbit-reset-btn"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={handleResetOrbit}
                >
                  <Compass size={12} />
                  <span>รีเซ็ตมุมกล้อง</span>
                </button>
              )}
            </div>
          )}

          {isCinema3D ? (
            <AsciiCanvas3D
              ref={canvas3dRef}
              artwork={artwork}
              timeNorm={cinemaTime}
              yawOffset={yawOffset}
              pitchOffset={pitchOffset}
              theme={theme}
              mono={monoMode}
              variant="stage"
              ariaLabel={`${artwork.title} — ${currentPhase.label}`}
            />
          ) : (
            <AsciiCanvasView
              frame={current2DFrame}
              variant="stage"
              mono={monoMode}
              ariaLabel={`${artwork.title} — ${currentPhase.label}`}
            />
          )}
        </div>

        <div className="stage-caption-bar">
          <div className="phase-label-group">
            <span className="phase-label-th">{currentPhase.labelTh}</span>
            <span className="phase-label-en">{currentPhase.label}</span>
          </div>
          <span className="frame-counter-pill">
            {isCinema3D
              ? `TIMELINE ${String(pct).padStart(2, '0')}% · ${(cinemaTime * (artwork.durationSec || 16)).toFixed(1)}s`
              : `FRAME ${String(frameIndex + 1).padStart(2, '0')} / ${String(totalFrames).padStart(2, '0')}`}
          </span>
        </div>
      </div>

      {/* Interactive Playback Controls Deck */}
      <div className="controls-panel">
        <div className="timeline-row">
          <span
            className="stage-meta-dim"
            style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem' }}
          >
            {isCinema3D ? `${pct}%` : String(frameIndex + 1).padStart(2, '0')}
          </span>
          <input
            type="range"
            min={0}
            max={isCinema3D ? 1000 : totalFrames - 1}
            value={isCinema3D ? Math.round(cinemaTime * 1000) : frameIndex}
            onChange={(e) => {
              setIsPlaying(false);
              if (isCinema3D) {
                setCinemaTime(Number(e.target.value) / 1000);
              } else {
                setFrameIndex(Number(e.target.value));
              }
            }}
            className="timeline-slider"
            aria-label="เลื่อนตำแหน่งแอนิเมชัน"
          />
          <span
            className="stage-meta-dim"
            style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem' }}
          >
            {isCinema3D ? '100%' : String(totalFrames).padStart(2, '0')}
          </span>
        </div>

        <div className="controls-row">
          {/* Transport Controls */}
          <div className="control-group">
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleTogglePlay}
            >
              {isPlaying ? <Pause size={15} /> : <Play size={15} />}
              <span>{isPlaying ? 'หยุดชั่วคราว' : 'เล่นต่อ'}</span>
            </button>

            <button
              type="button"
              className="btn btn-icon"
              onClick={handleReplay}
              title="เล่นใหม่ตั้งแต่ต้น (R)"
              aria-label="เล่นใหม่ตั้งแต่ต้น"
            >
              <RotateCcw size={15} />
            </button>

            <button
              type="button"
              className="btn btn-icon"
              onClick={handleStepPrev}
              title="ย้อนกลับ (←)"
              aria-label="ย้อนกลับ"
            >
              <SkipBack size={15} />
            </button>

            <button
              type="button"
              className="btn btn-icon"
              onClick={handleStepNext}
              title="เดินหน้า (→)"
              aria-label="เดินหน้า"
            >
              <SkipForward size={15} />
            </button>
          </div>

          {/* Speed, Loop, Color Mode & Copy */}
          <div className="control-group">
            <div className="speed-pills" role="group" aria-label="ปรับความเร็วแอนิเมชัน">
              {SPEED_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  className={`speed-pill${speed === opt ? ' is-active' : ''}`}
                  onClick={() => setSpeed(opt)}
                >
                  {opt}×
                </button>
              ))}
            </div>

            <button
              type="button"
              className={`btn${isLooping ? ' btn-primary' : ''}`}
              onClick={() => setIsLooping((prev) => !prev)}
              aria-pressed={isLooping}
              title="เล่นวนซ้ำ"
            >
              <Repeat size={14} />
              <span>{isLooping ? 'Loop: ON' : 'Loop: OFF'}</span>
            </button>

            <button
              type="button"
              className={`btn${monoMode ? ' btn-primary' : ''}`}
              onClick={() => setMonoMode((prev) => !prev)}
              aria-pressed={monoMode}
              title="สลับสีเต็มรูปแบบ / โมโนโครม"
            >
              <Palette size={14} />
              <span>{monoMode ? 'Mono' : 'Color'}</span>
            </button>

            <button
              type="button"
              className="btn"
              onClick={handleCopyFrame}
              title="คัดลอก ASCII เฟรมปัจจุบัน"
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
              <span>{copied ? 'คัดลอกแล้ว!' : 'Copy ASCII'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Keyboard Shortcuts Bar */}
      <div className="shortcuts-hint">
        <span>
          <span className="kbd">Space</span>เล่น/หยุด
        </span>
        <span>
          <span className="kbd">←</span>
          <span className="kbd">→</span>เลื่อนจังหวะ
        </span>
        <span>
          <span className="kbd">R</span>เริ่มใหม่
        </span>
        <span>
          <span className="kbd">Esc</span>กลับแกลเลอรี
        </span>
        {is3D && (
          <span>
            <span className="kbd">Drag</span>หมุนมุมกล้อง 3D อิสระ
          </span>
        )}
      </div>
    </section>
  );
}
