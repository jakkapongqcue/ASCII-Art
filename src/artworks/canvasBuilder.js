/**
 * AsciiCanvas — Deterministic fixed-grid ASCII art & color-layer builder.
 *
 * Ensures every frame has identical width and height (zero layout jitter),
 * clean centering, and per-character semantic color tokens that adapt to
 * both Modern Dark Gallery and Retro Terminal themes.
 */

export const COLOR_TOKENS = {
  '.': 'default',
  w: 'white',
  s: 'dim',
  b: 'brown',
  B: 'soil',
  g: 'green',
  G: 'brightGreen',
  p: 'pink',
  P: 'brightPink',
  r: 'red',
  y: 'yellow',
  Y: 'gold',
  c: 'cyan',
  C: 'ice',
  m: 'magenta',
  o: 'orange',
};

export function createAsciiCanvas(cols = 58, rows = 24) {
  const chars = Array.from({ length: rows }, () => Array(cols).fill(' '));
  const colors = Array.from({ length: rows }, () => Array(cols).fill('.'));

  const api = {
    cols,
    rows,

    set(x, y, ch, color = '.') {
      const ix = Math.round(x);
      const iy = Math.round(y);
      if (iy < 0 || iy >= rows || ix < 0 || ix >= cols) return api;
      if (!ch || ch.length === 0) return api;
      chars[iy][ix] = ch[0];
      colors[iy][ix] = color;
      return api;
    },

    drawText(x, y, text, color = '.', { transparent = true } = {}) {
      const ix = Math.round(x);
      const iy = Math.round(y);
      if (iy < 0 || iy >= rows) return api;
      const isColorArray = Array.isArray(color) || (typeof color === 'string' && color.length > 1);
      for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (transparent && ch === ' ') continue;
        const cx = ix + i;
        if (cx < 0 || cx >= cols) continue;
        chars[iy][cx] = ch;
        colors[iy][cx] = isColorArray ? (color[i] || '.') : color;
      }
      return api;
    },

    drawCentered(y, text, color = '.', options = {}) {
      const startX = Math.floor((cols - text.length) / 2);
      return api.drawText(startX, y, text, color, options);
    },

    drawBlock(x, y, lines, color = '.', { transparent = true } = {}) {
      const isPerLineColor = Array.isArray(color);
      for (let rowOffset = 0; rowOffset < lines.length; rowOffset++) {
        const line = lines[rowOffset];
        const lineColor = isPerLineColor ? (color[rowOffset] || '.') : color;
        api.drawText(x, y + rowOffset, line, lineColor, { transparent });
      }
      return api;
    },

    drawBlockCentered(y, lines, color = '.', { offsetX = 0, transparent = true } = {}) {
      const maxLen = lines.reduce((max, l) => Math.max(max, l.length), 0);
      const startX = Math.floor((cols - maxLen) / 2) + offsetX;
      return api.drawBlock(startX, y, lines, color, { transparent });
    },

    build() {
      return {
        lines: chars.map((row) => row.join('')),
        colors: colors.map((row) => row.join('')),
      };
    },
  };

  return api;
}

/**
 * Group contiguous characters with the same color code on a single line
 * into lightweight runs for crisp, zero-jank React rendering.
 */
export function buildLineRuns(line, colorLine) {
  if (!colorLine) {
    return [{ text: line, token: 'default' }];
  }
  const runs = [];
  let currentCode = colorLine[0] || '.';
  let buffer = '';

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    const code = ch === ' ' ? currentCode : (colorLine[i] || '.');
    if (code === currentCode) {
      buffer += ch;
    } else {
      if (buffer.length > 0) {
        runs.push({ text: buffer, token: COLOR_TOKENS[currentCode] || 'default' });
      }
      currentCode = code;
      buffer = ch;
    }
  }
  if (buffer.length > 0) {
    runs.push({ text: buffer, token: COLOR_TOKENS[currentCode] || 'default' });
  }
  return runs;
}
