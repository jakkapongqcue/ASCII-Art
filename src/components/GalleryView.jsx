import { useEffect, useState } from 'react';
import { ArrowRight, Box, Film, Play } from 'lucide-react';
import AsciiCanvasView from './AsciiCanvasView';
import AsciiCanvas3D from './AsciiCanvas3D';

function ArtworkCard({ artwork, theme, onSelect }) {
  const [isHovered, setIsHovered] = useState(false);
  const [previewIdx, setPreviewIdx] = useState(artwork.previewFrameIndex ?? 0);
  const [previewTime, setPreviewTime] = useState(artwork.previewTimeNorm ?? 0.78);

  useEffect(() => {
    if (artwork.isCinema3D) {
      if (!isHovered) {
        setPreviewTime(artwork.previewTimeNorm ?? 0.78);
        return undefined;
      }

      let rafId = 0;
      let lastTs = performance.now();
      let t = artwork.previewTimeNorm ?? 0.78;
      const tick = (now) => {
        const dt = Math.min(0.05, (now - lastTs) / 1000);
        lastTs = now;
        t = (t + dt / (artwork.durationSec || 14)) % 1;
        setPreviewTime(t);
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(rafId);
    }

    if (!isHovered) {
      setPreviewIdx(artwork.previewFrameIndex ?? 0);
      return undefined;
    }

    setPreviewIdx(0);
    const interval = setInterval(() => {
      setPreviewIdx((prev) => (prev + 1) % artwork.frames.length);
    }, 240);

    return () => clearInterval(interval);
  }, [isHovered, artwork]);

  const currentFrame = !artwork.isCinema3D
    ? artwork.frames[previewIdx] || artwork.frames[0]
    : null;

  return (
    <button
      type="button"
      className={`artwork-card${artwork.is3D ? ' artwork-card--3d' : ''}`}
      style={{ '--card-accent': artwork.accentColor }}
      onClick={() => onSelect(artwork.id)}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocus={() => setIsHovered(true)}
      onBlur={() => setIsHovered(false)}
    >
      <div className="card-topbar">
        <span className="card-index">
          <span className="card-dot" aria-hidden="true" />
          EXHIBIT {artwork.number}
          {artwork.is3D && (
            <span className="badge-3d">
              <Box size={11} />
              3D HD
            </span>
          )}
        </span>
        <span className="card-category">{artwork.category}</span>
      </div>

      <div className={`card-preview${artwork.isCinema3D ? ' card-preview--cinema' : ''}`}>
        {artwork.isCinema3D ? (
          <AsciiCanvas3D
            artwork={artwork}
            timeNorm={previewTime}
            theme={theme}
            variant="preview"
            ariaLabel={`${artwork.title} 3D preview`}
          />
        ) : (
          <AsciiCanvasView
            frame={currentFrame}
            variant="preview"
            ariaLabel={`${artwork.title} preview`}
          />
        )}
        <span className="card-preview-badge">
          <Film size={12} />
          {artwork.isCinema3D
            ? isHovered
              ? `LIVE 3D · ${Math.round(previewTime * 100)}%`
              : `60 FPS · ${artwork.canvas.cols}×${artwork.canvas.rows} BLOOM`
            : isHovered
            ? `PREVIEW ${String(previewIdx + 1).padStart(2, '0')}/${artwork.frames.length}`
            : `${artwork.frames.length} FRAMES · ${artwork.canvas.cols}×${artwork.canvas.rows}`}
        </span>
      </div>

      <div className="card-body">
        <div className="card-title-row">
          <h2 className="card-title">{artwork.title}</h2>
          <span className="card-title-th">{artwork.titleTh}</span>
        </div>

        <p className="card-description">{artwork.description}</p>

        <div className="card-footer">
          <div className="card-tags">
            {artwork.tags.slice(0, 3).map((tag) => (
              <span key={tag} className="tag-pill">
                #{tag}
              </span>
            ))}
          </div>
          <span className="launch-cta">
            <Play size={13} />
            <span>{artwork.is3D ? 'เปิดชม 3D HD' : 'ชมแอนิเมชัน'}</span>
            <ArrowRight size={13} />
          </span>
        </div>
      </div>
    </button>
  );
}

export default function GalleryView({ artworks, theme, onSelectArtwork }) {
  const [filter, setFilter] = useState('all');

  const count2D = artworks.filter((a) => !a.is3D).length;
  const count3D = artworks.filter((a) => a.is3D).length;

  const visibleArtworks = artworks.filter((art) => {
    if (filter === '2d') return !art.is3D;
    if (filter === '3d') return Boolean(art.is3D);
    return true;
  });

  return (
    <section aria-label="ASCII Art Gallery">
      <div className="gallery-hero">
        <div>
          <span className="hero-eyebrow">
            {theme === 'retro' ? '// SELECT_PROGRAM_TO_RUN [2D/3D HD]' : 'Curated 2D & 3D Cinema ASCII Motion'}
          </span>
          <h1 className="hero-title">
            {theme === 'retro' ? 'ASCII ART GALLERY [v2.5 HD]' : 'แกลเลอรีศิลปะ ASCII Art'}
          </h1>
          <p className="hero-subtitle">
            เลือกชมผลงานทั้งเวอร์ชัน 2D คลาสสิก และเวอร์ชัน 3D Cinema HD ความละเอียดสูง 152×76
            พร้อมแสง Optical Bloom 60 FPS ที่ลากเมาส์หมุนมุมกล้อง 360° ได้แบบเรียลไทม์
          </p>
        </div>

        <div className="hero-stats">
          <div className="stat-chip">
            <strong>{String(artworks.length).padStart(2, '0')}</strong>
            EXHIBITS
          </div>
          <div className="stat-chip">
            <strong>152×76</strong>
            3D HD GRID
          </div>
          <div className="stat-chip">
            <strong>60 FPS</strong>
            BLOOM
          </div>
        </div>
      </div>

      <div className="gallery-filter-bar" role="group" aria-label="กรองประเภทผลงาน">
        <button
          type="button"
          className={`filter-pill${filter === 'all' ? ' is-active' : ''}`}
          onClick={() => setFilter('all')}
        >
          ทั้งหมด ({String(artworks.length).padStart(2, '0')})
        </button>
        <button
          type="button"
          className={`filter-pill${filter === '2d' ? ' is-active' : ''}`}
          onClick={() => setFilter('2d')}
        >
          2D Classic ({String(count2D).padStart(2, '0')})
        </button>
        <button
          type="button"
          className={`filter-pill${filter === '3d' ? ' is-active' : ''}`}
          onClick={() => setFilter('3d')}
        >
          <Box size={13} />
          <span>3D Cinema HD ({String(count3D).padStart(2, '0')})</span>
        </button>
      </div>

      <div className="gallery-grid">
        {visibleArtworks.map((artwork) => (
          <ArtworkCard
            key={artwork.id}
            artwork={artwork}
            theme={theme}
            onSelect={onSelectArtwork}
          />
        ))}
      </div>
    </section>
  );
}
