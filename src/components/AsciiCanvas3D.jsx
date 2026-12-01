import { useEffect, useImperativeHandle, useRef, forwardRef } from 'react';
import {
  createCinemaGrid,
  gridToPlainText,
  paintCinemaGridToCanvas,
} from '../artworks/cinemaEngine3d.js';

/**
 * AsciiCanvas3D — HiDPI HTML5 Canvas renderer for High-Density Cinema 3D ASCII Art
 * with true RGB shading and additive multi-pass optical bloom.
 */
const AsciiCanvas3D = forwardRef(function AsciiCanvas3D(
  {
    artwork,
    timeNorm = 0.78,
    yawOffset = 0,
    pitchOffset = 0,
    theme = 'gallery',
    mono = false,
    variant = 'stage',
    ariaLabel = '3D ASCII Art Animation',
  },
  ref
) {
  const canvasRef = useRef(null);
  const bloomCanvasRef = useRef(null);
  const gridRef = useRef(null);

  if (!gridRef.current || gridRef.current.cols !== artwork.canvas.cols || gridRef.current.rows !== artwork.canvas.rows) {
    gridRef.current = createCinemaGrid(artwork.canvas.cols, artwork.canvas.rows);
  }

  useImperativeHandle(
    ref,
    () => ({
      getPlainText() {
        return gridRef.current ? gridToPlainText(gridRef.current) : '';
      },
    }),
    []
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !artwork?.renderToGrid) return;

    if (!bloomCanvasRef.current) {
      bloomCanvasRef.current = document.createElement('canvas');
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = variant === 'preview' ? 540 : 780;
    const targetH = variant === 'preview' ? 490 : 710;
    const pixelW = Math.round(targetW * dpr);
    const pixelH = Math.round(targetH * dpr);

    if (canvas.width !== pixelW || canvas.height !== pixelH) {
      canvas.width = pixelW;
      canvas.height = pixelH;
    }

    const grid = gridRef.current;
    artwork.renderToGrid(grid, timeNorm, { yawOffset, pitchOffset });
    paintCinemaGridToCanvas(canvas, bloomCanvasRef.current, grid, {
      theme,
      mono,
    });
  }, [artwork, timeNorm, yawOffset, pitchOffset, theme, mono, variant]);

  return (
    <canvas
      ref={canvasRef}
      className={`ascii-canvas-3d ascii-canvas-3d--${variant}`}
      role="img"
      aria-label={ariaLabel}
    />
  );
});

export default AsciiCanvas3D;
