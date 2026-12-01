import { useEffect, useState } from 'react';
import { ArrowRight, Box, Film, Play } from 'lucide-react';
import AsciiCanvasView from './AsciiCanvasView';

function ArtworkCard({ artwork, onSelect }) {
  const [isHovered, setIsHovered] = useState(false);
  const [previewIdx, setPreviewIdx] = useState(artwork.previewFrameIndex ?? 0);

  useEffect(() => {
    if (!isHovered) {
      setPreviewIdx(artwork.previewFrameIndex ?? 0);
      return undefined;
    }

    setPreviewIdx(0);
    const stepMs = artwork.is3D ? 115 : 240;
    const interval = setInterval(() => {
      setPreviewIdx((prev) => (prev + 1) % artwork.frames.length);
    }, stepMs);

    return () => clearInterval(interval);
  }, [isHovered, artwork]);

  const currentFrame = artwork.frames[previewIdx] || artwork.frames[0];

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
              3D
            </span>
          )}
        </span>
        <span className="card-category">{artwork.category}</span>
      </div>

      <div className="card-preview">
        <AsciiCanvasView
          frame={currentFrame}
          variant="preview"
          is3D={Boolean(artwork.is3D)}
          ariaLabel={`${artwork.title} preview`}
        />
        <span className="card-preview-badge">
          <Film size={12} />
          {isHovered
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
            <span>{artwork.is3D ? 'เปิดชม 3D' : 'ชมแอนิเมชัน'}</span>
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
  const totalFrames = artworks.reduce((sum, art) => sum + art.frames.length, 0);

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
            {theme === 'retro' ? '// SELECT_PROGRAM_TO_RUN [2D/3D]' : 'Curated 2D & 3D Monospace Motion'}
          </span>
          <h1 className="hero-title">
            {theme === 'retro' ? 'ASCII ART GALLERY [v2.0 3D]' : 'แกลเลอรีศิลปะ ASCII Art'}
          </h1>
          <p className="hero-subtitle">
            เลือกผลงานทั้งเวอร์ชัน 2D คลาสสิก และเวอร์ชัน 3D Volumetric ที่มีแสงเงา Z-buffer
            หมุนได้ 360° พร้อมลากเมาส์เปลี่ยนมุมกล้องได้แบบเรียลไทม์
          </p>
        </div>

        <div className="hero-stats">
          <div className="stat-chip">
            <strong>{String(artworks.length).padStart(2, '0')}</strong>
            EXHIBITS
          </div>
          <div className="stat-chip">
            <strong>{totalFrames}</strong>
            FRAMES
          </div>
          <div className="stat-chip">
            <strong>2D + 3D</strong>
            ENGINE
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
          <span>3D Volumetric ({String(count3D).padStart(2, '0')})</span>
        </button>
      </div>

      <div className="gallery-grid">
        {visibleArtworks.map((artwork) => (
          <ArtworkCard
            key={artwork.id}
            artwork={artwork}
            onSelect={onSelectArtwork}
          />
        ))}
      </div>
    </section>
  );
}
