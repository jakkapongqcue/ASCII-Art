import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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

const SPEED_OPTIONS = [0.5, 1, 1.5, 2];

export default function StagePlayer({
  artwork,
  artworks,
  theme,
  onBack,
  onSelectArtwork,
}) {
  const [frameIndex, setFrameIndex] = useState(0);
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

  const totalFrames = artwork.frames.length;
  const is3D = Boolean(artwork.is3D && artwork.renderFrame);
  const hasCustomOrbit = Math.abs(yawOffset) > 0.01 || Math.abs(pitchOffset) > 0.01;

  // Compute current frame (using live 3D re-render whenever user orbits camera)
  const currentFrame = useMemo(() => {
    if (is3D && hasCustomOrbit) {
      return artwork.renderFrame(frameIndex, { yawOffset, pitchOffset });
    }
    return artwork.frames[frameIndex] || artwork.frames[0];
  }, [artwork, is3D, hasCustomOrbit, frameIndex, yawOffset, pitchOffset]);

  // Reset playback and 3D camera whenever selected artwork changes
  useEffect(() => {
    setFrameIndex(0);
    setIsPlaying(true);
    setCopied(false);
    setYawOffset(0);
    setPitchOffset(0);
    setIsDragging(false);
  }, [artwork.id]);

  // Frame-accurate timer supporting per-frame durations & speed multiplier
  useEffect(() => {
    if (!isPlaying) return undefined;

    const baseDuration = currentFrame?.durationMs ?? 320;
    const delay = Math.max(55, Math.round(baseDuration / speed));

    const timer = setTimeout(() => {
      setFrameIndex((prev) => {
        if (prev + 1 < totalFrames) {
          return prev + 1;
        }
        if (isLooping) {
          return 0;
        }
        setIsPlaying(false);
        return prev;
      });
    }, delay);

    return () => clearTimeout(timer);
  }, [isPlaying, frameIndex, currentFrame, speed, totalFrames, isLooping]);

  const handleTogglePlay = useCallback(() => {
    setIsPlaying((prev) => {
      if (!prev && frameIndex >= totalFrames - 1) {
        setFrameIndex(0);
      }
      return !prev;
    });
  }, [frameIndex, totalFrames]);

  const handleReplay = useCallback(() => {
    setFrameIndex(0);
    setIsPlaying(true);
  }, []);

  const handleStepPrev = useCallback(() => {
    setIsPlaying(false);
    setFrameIndex((prev) => (prev - 1 + totalFrames) % totalFrames);
  }, [totalFrames]);

  const handleStepNext = useCallback(() => {
    setIsPlaying(false);
    setFrameIndex((prev) => (prev + 1) % totalFrames);
  }, [totalFrames]);

  const handleResetOrbit = useCallback(() => {
    setYawOffset(0);
    setPitchOffset(0);
  }, []);

  const handleCopyFrame = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(currentFrame.lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }, [currentFrame]);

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

      setYawOffset((prev) => prev + dx * 0.014);
      setPitchOffset((prev) => Math.max(-0.75, Math.min(0.65, prev + dy * 0.01)));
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
              <span>{item.titleTh}</span>
              {item.is3D && <span className="tab-badge-3d">3D</span>}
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
                VOLUMETRIC 3D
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
                ? `RUN ./artworks/${artwork.id}.${is3D ? '3d.ascii' : 'ascii'}`
                : `EXHIBIT ${artwork.number} · ${artwork.subtitle}`}
            </span>
          </div>

          <span className="stage-meta-dim">
            {isPlaying ? '● PLAYING' : '❚❚ PAUSED'} · {artwork.canvas.cols}×
            {artwork.canvas.rows} · {speed}×
          </span>
        </div>

        <div
          className={`stage-canvas-wrap${is3D ? ' stage-canvas-wrap--3d' : ''}${isDragging ? ' is-dragging' : ''}`}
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

          <AsciiCanvasView
            frame={currentFrame}
            variant="stage"
            is3D={is3D}
            mono={monoMode}
            ariaLabel={`${artwork.title} — ${currentFrame.label}`}
          />
        </div>

        <div className="stage-caption-bar">
          <div className="phase-label-group">
            <span className="phase-label-th">{currentFrame.labelTh}</span>
            <span className="phase-label-en">{currentFrame.label}</span>
          </div>
          <span className="frame-counter-pill">
            FRAME {String(frameIndex + 1).padStart(2, '0')} /{' '}
            {String(totalFrames).padStart(2, '0')}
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
            {String(frameIndex + 1).padStart(2, '0')}
          </span>
          <input
            type="range"
            min={0}
            max={totalFrames - 1}
            value={frameIndex}
            onChange={(e) => {
              setIsPlaying(false);
              setFrameIndex(Number(e.target.value));
            }}
            className="timeline-slider"
            aria-label="เลื่อนตำแหน่งเฟรมแอนิเมชัน"
          />
          <span
            className="stage-meta-dim"
            style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem' }}
          >
            {String(totalFrames).padStart(2, '0')}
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
              title="เฟรมก่อนหน้า (←)"
              aria-label="เฟรมก่อนหน้า"
            >
              <SkipBack size={15} />
            </button>

            <button
              type="button"
              className="btn btn-icon"
              onClick={handleStepNext}
              title="เฟรมถัดไป (→)"
              aria-label="เฟรมถัดไป"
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
          <span className="kbd">→</span>เลื่อนทีละเฟรม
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
