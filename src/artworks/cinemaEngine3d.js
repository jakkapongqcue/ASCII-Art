/**
 * CinemaEngine3D — High-Density Z-Buffered True-RGB 3D ASCII Renderer
 * with Optical Bloom & Real-Time 60fps Canvas Output.
 *
 * Architecture inspired by demoscene / NumPy-style point-cloud ASCII projection:
 * - Pre-baked or dynamic 3D point buffers projected with perspective + aspect correction
 * - Per-cell Z-buffer, true 24-bit RGB color, emissive/bloom intensity channel
 * - Crisp monospace Canvas2D rendering + multi-pass additive optical bloom halo
 * - Supports both Modern Dark Gallery (True RGB Cinema) & Retro Terminal (CRT Glow / Mono)
 */

export const SHADE_CHARS = '.,-:=+*x#%@';
export const FOLIAGE_CHARS = '.,--:=~+*vxwn#W';
export const GIFT_CHARS = '.:-=+xX#%W';

// Upper-front-right directional key light + cool rim light
const LX = 0.48;
const LY = 0.68;
const LZ = -0.55;

export function createCinemaGrid(cols = 132, rows = 66) {
  const size = cols * rows;
  return {
    cols,
    rows,
    size,
    zbuf: new Float32Array(size),
    chars: new Uint16Array(size), // charCode (0 = space)
    r: new Uint8Array(size),
    g: new Uint8Array(size),
    b: new Uint8Array(size),
    bloom: new Uint8Array(size), // 0..255 emissive bloom intensity
  };
}

export function clearCinemaGrid(grid) {
  grid.zbuf.fill(-1e9);
  grid.chars.fill(0);
  grid.bloom.fill(0);
}

/**
 * Reusable camera projector closure for ultra-fast inner loops (zero allocations).
 */
export function createProjector(
  grid,
  {
    yaw = 0,
    pitch = 0.14,
    camDist = 9.2,
    camY = 0,
    fov = 62,
    aspect = 0.52,
  } = {}
) {
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);

  const halfW = grid.cols * 0.5;
  const halfH = grid.rows * 0.5;
  const cols = grid.cols;
  const rows = grid.rows;
  const zbuf = grid.zbuf;
  const chars = grid.chars;
  const gr = grid.r;
  const gg = grid.g;
  const gb = grid.b;
  const gbloom = grid.bloom;

  function plotLit(
    x,
    y,
    z,
    nx,
    ny,
    nz,
    baseR,
    baseG,
    baseB,
    {
      ramp = SHADE_CHARS,
      charCode = 0,
      ambient = 0.24,
      specStrength = 0.0,
      bloom = 0,
      zBias = 0,
      brightness = 1.0,
    } = {}
  ) {
    // Rotate around Y (orbit yaw)
    const x1 = x * cosY + z * sinY;
    const z1 = -x * sinY + z * cosY;
    const y1 = y - camY;

    // Rotate around X (camera pitch)
    const y2 = y1 * cosP - z1 * sinP;
    const z2 = y1 * sinP + z1 * cosP;

    const depth = camDist + z2;
    if (depth <= 0.6) return;

    const inv = fov / depth;
    const sx = (halfW + (x1 * inv) / aspect) | 0;
    const sy = (halfH - y2 * inv) | 0;
    if (sx < 0 || sx >= cols || sy < 0 || sy >= rows) return;

    const zKey = 1 / depth + zBias;
    const idx = sy * cols + sx;
    if (zKey <= zbuf[idx]) return;

    // Transform normal & compute Lambertian + depth attenuation + optional specular
    const nx1 = nx * cosY + nz * sinY;
    const nz1 = -nx * sinY + nz * cosY;
    const ny2 = ny * cosP - nz1 * sinP;
    const nz2 = ny * sinP + nz1 * cosP;

    let ndl = nx1 * LX + ny2 * LY + nz2 * LZ;
    if (ndl < 0) ndl = Math.abs(ndl) * 0.22; // subtle bounce wrap

    const depthFade = Math.max(0.58, Math.min(1.16, (camDist + 1.8) / (depth + 1.4)));
    let shade = (ambient + ndl * (1 - ambient)) * depthFade * brightness;

    let spec = 0;
    if (specStrength > 0) {
      // Half-vector approximation toward viewer (0, 0, -1)
      const hx = LX * 0.56;
      const hy = LY * 0.56;
      const hz = (LZ - 1) * 0.56;
      const hLen = Math.hypot(hx, hy, hz) || 1;
      const ndh = Math.max(0, (nx1 * hx + ny2 * hy + nz2 * hz) / hLen);
      spec = Math.pow(ndh, 14) * specStrength;
    }

    const lum = Math.max(0.04, Math.min(0.999, shade + spec * 0.6));
    const code = charCode || ramp.charCodeAt(Math.min(ramp.length - 1, (lum * ramp.length) | 0));

    const rr = Math.min(255, (baseR * shade + spec * 255) | 0);
    const rg = Math.min(255, (baseG * shade + spec * 245) | 0);
    const rb = Math.min(255, (baseB * shade + spec * 235) | 0);

    zbuf[idx] = zKey;
    chars[idx] = code;
    gr[idx] = rr;
    gg[idx] = rg;
    gb[idx] = rb;
    gbloom[idx] = bloom > 0 ? bloom : spec > 0.38 ? Math.min(220, (spec * 200) | 0) : 0;
  }

  function plotEmissive(x, y, z, charStr, r, g, b, bloom = 210, zBias = 0.003) {
    const x1 = x * cosY + z * sinY;
    const z1 = -x * sinY + z * cosY;
    const y1 = y - camY;

    const y2 = y1 * cosP - z1 * sinP;
    const z2 = y1 * sinP + z1 * cosP;

    const depth = camDist + z2;
    if (depth <= 0.6) return;

    const inv = fov / depth;
    const sx = (halfW + (x1 * inv) / aspect) | 0;
    const sy = (halfH - y2 * inv) | 0;
    if (sx < 0 || sx >= cols || sy < 0 || sy >= rows) return;

    const zKey = 1 / depth + zBias;
    const idx = sy * cols + sx;
    if (zKey <= zbuf[idx]) return;

    zbuf[idx] = zKey;
    chars[idx] = charStr.charCodeAt(0);
    gr[idx] = r;
    gg[idx] = g;
    gb[idx] = b;
    gbloom[idx] = bloom;
  }

  /**
   * Add warm light spill onto existing nearby cells (simulates fairy-light & ribbon glow on foliage!)
   */
  function addLightSpill(x, y, z, lr, lg, lb, radiusCells = 2, strength = 0.42) {
    const x1 = x * cosY + z * sinY;
    const z1 = -x * sinY + z * cosY;
    const y1 = y - camY;
    const y2 = y1 * cosP - z1 * sinP;
    const z2 = y1 * sinP + z1 * cosP;
    const depth = camDist + z2;
    if (depth <= 0.6) return;

    const inv = fov / depth;
    const cx = (halfW + (x1 * inv) / aspect) | 0;
    const cy = (halfH - y2 * inv) | 0;
    const targetInvZ = 1 / depth;

    for (let dy = -radiusCells; dy <= radiusCells; dy++) {
      const sy = cy + dy;
      if (sy < 0 || sy >= rows) continue;
      for (let dx = -radiusCells; dx <= radiusCells; dx++) {
        const sx = cx + dx;
        if (sx < 0 || sx >= cols) continue;
        const dist2 = dx * dx + dy * dy;
        if (dist2 > radiusCells * radiusCells + 1) continue;
        const idx = sy * cols + sx;
        if (chars[idx] === 0) continue;
        // Only spill onto surfaces at similar depth (front side of tree)
        if (Math.abs(zbuf[idx] - targetInvZ) > 0.032) continue;
        const falloff = strength * (1 - Math.sqrt(dist2) / (radiusCells + 1));
        gr[idx] = Math.min(255, (gr[idx] + lr * falloff) | 0);
        gg[idx] = Math.min(255, (gg[idx] + lg * falloff) | 0);
        gb[idx] = Math.min(255, (gb[idx] + lb * falloff) | 0);
        if (gbloom[idx] < 130) {
          gbloom[idx] = Math.min(180, (gbloom[idx] + 95 * falloff) | 0);
        }
      }
    }
  }

  function plotScreen(sx, sy, charStr, r, g, b, bloom = 0, zKey = -999) {
    const ix = sx | 0;
    const iy = sy | 0;
    if (ix < 0 || ix >= cols || iy < 0 || iy >= rows) return;
    const idx = iy * cols + ix;
    if (zKey <= zbuf[idx]) return;
    zbuf[idx] = zKey;
    chars[idx] = charStr.charCodeAt(0);
    gr[idx] = r;
    gg[idx] = g;
    gb[idx] = b;
    gbloom[idx] = bloom;
  }

  return { plotLit, plotEmissive, addLightSpill, plotScreen };
}

/**
 * Deterministic fast PRNG (Mulberry32) so 3D point clouds stay rock-solid across reloads.
 */
export function createRng(seed = 1337) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Extract plain-text ASCII lines from a CinemaGrid (for Copy ASCII button).
 */
export function gridToPlainText(grid) {
  const lines = new Array(grid.rows);
  for (let y = 0; y < grid.rows; y++) {
    let rowStr = '';
    const offset = y * grid.cols;
    for (let x = 0; x < grid.cols; x++) {
      const c = grid.chars[offset + x];
      rowStr += c ? String.fromCharCode(c) : ' ';
    }
    lines[y] = rowStr;
  }
  return lines.join('\n');
}

/**
 * Paint a CinemaGrid onto an HTML5 Canvas2D with crisp monospace characters
 * and true additive multi-pass optical bloom glow!
 */
export function paintCinemaGridToCanvas(
  canvas,
  bloomCanvas,
  grid,
  { theme = 'gallery', mono = false } = {}
) {
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  const cols = grid.cols;
  const rows = grid.rows;

  // Background fill matching theme
  ctx.fillStyle = theme === 'retro' ? '#020b05' : '#05080f';
  ctx.fillRect(0, 0, w, h);

  // Compute crisp cell dimensions filling the canvas cleanly
  const cellW = w / cols;
  const cellH = h / rows;
  const fontSize = Math.max(6, Math.min(cellH * 1.06, cellW * 1.85));
  const fontSpec = `600 ${fontSize.toFixed(1)}px "JetBrains Mono", Consolas, monospace`;

  ctx.font = fontSpec;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Prepare offscreen bloom buffer at 1/2 resolution for buttery-fast wide optical glow
  let bctx = null;
  if (bloomCanvas) {
    const bw = Math.max(160, Math.round(w * 0.5));
    const bh = Math.max(90, Math.round(h * 0.5));
    if (bloomCanvas.width !== bw || bloomCanvas.height !== bh) {
      bloomCanvas.width = bw;
      bloomCanvas.height = bh;
    }
    bctx = bloomCanvas.getContext('2d');
    if (bctx) {
      bctx.clearRect(0, 0, bw, bh);
      bctx.font = `700 ${(fontSize * 0.52).toFixed(1)}px "JetBrains Mono", Consolas, monospace`;
      bctx.textAlign = 'center';
      bctx.textBaseline = 'middle';
    }
  }

  const chars = grid.chars;
  const gr = grid.r;
  const gg = grid.g;
  const gb = grid.b;
  const gbloom = grid.bloom;
  const isRetroMono = mono;

  let lastFill = '';
  let lastBloomFill = '';

  for (let y = 0; y < rows; y++) {
    const py = (y + 0.5) * cellH;
    const rowOff = y * cols;
    for (let x = 0; x < cols; x++) {
      const idx = rowOff + x;
      const code = chars[idx];
      if (code === 0) continue;

      let rr = gr[idx];
      let rg = gg[idx];
      let rb = gb[idx];
      const bl = gbloom[idx];

      if (isRetroMono) {
        const lum = Math.min(255, (rr * 0.3 + rg * 0.58 + rb * 0.12) * 1.15);
        if (theme === 'retro') {
          rr = (lum * 0.28) | 0;
          rg = Math.min(255, (lum * 1.08 + 20) | 0);
          rb = (lum * 0.36) | 0;
        } else {
          rr = (lum * 0.85) | 0;
          rg = (lum * 0.9) | 0;
          rb = Math.min(255, (lum * 1.05) | 0);
        }
      } else if (theme === 'retro') {
        // Slightly boost luminance for authentic CRT phosphor pop
        rr = Math.min(255, (rr * 1.08) | 0);
        rg = Math.min(255, (rg * 1.12) | 0);
        rb = Math.min(255, (rb * 1.05) | 0);
      }

      // Quantize RGB to step of 4 to minimize fillStyle string swaps
      const qr = rr & 0xfc;
      const qg = rg & 0xfc;
      const qb = rb & 0xfc;
      const fill = `rgb(${qr},${qg},${qb})`;
      if (fill !== lastFill) {
        ctx.fillStyle = fill;
        lastFill = fill;
      }

      const ch = String.fromCharCode(code);
      const px = (x + 0.5) * cellW;
      ctx.fillText(ch, px, py);

      // Paint glowing emissive cells into bloom layer
      if (bctx && bl > 40) {
        const alpha = (bl / 255).toFixed(2);
        const bFill = `rgba(${qr},${qg},${qb},${alpha})`;
        if (bFill !== lastBloomFill) {
          bctx.fillStyle = bFill;
          lastBloomFill = bFill;
        }
        bctx.fillText(ch, px * 0.5, py * 0.5);
      }
    }
  }

  // Composite multi-radius additive optical bloom over the crisp ASCII text
  if (bloomCanvas && bctx) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Tight inner incandescent halo
    ctx.filter = 'blur(4px)';
    ctx.globalAlpha = theme === 'retro' ? 0.95 : 0.9;
    ctx.drawImage(bloomCanvas, 0, 0, w, h);

    // Wide cinematic atmospheric glow
    ctx.filter = 'blur(15px)';
    ctx.globalAlpha = theme === 'retro' ? 0.78 : 0.68;
    ctx.drawImage(bloomCanvas, 0, 0, w, h);

    ctx.restore();
  }
}
