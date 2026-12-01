import { createAsciiCanvas } from './canvasBuilder.js';

const COLS = 59;
const ROWS = 24;
const CX = 29;

const TREE_TIERS = [
  // Tier 5 (bottom skirt, rows 17..19)
  {
    startRow: 17,
    lines: [
      '/    ~ . . ~    \\',
      '/  ~   . ~ .   ~  \\',
      '/_.__.___._.___.__._\\',
    ],
  },
  // Tier 4 (rows 13..16)
  {
    startRow: 13,
    lines: [
      '/    ~.~    \\',
      '/  ~  . .  ~  \\',
      '/ ~   . ~ .   ~ \\',
      '/_.__.___.___.__._\\',
    ],
  },
  // Tier 3 (rows 9..12)
  {
    startRow: 9,
    lines: [
      '/   ~   \\',
      '/  ~ . ~  \\',
      '/ ~  . .  ~ \\',
      '/_.__.___.__._\\',
    ],
  },
  // Tier 2 (rows 6..8)
  {
    startRow: 6,
    lines: ['/  ~  \\', '/ ~ . ~ \\', '/_.__.__._\\'],
  },
  // Tier 1 (apex, rows 3..5)
  {
    startRow: 3,
    lines: ['^', '/ \\', '/._.\\'],
  },
];

const ORNAMENTS = [
  { dx: 0, y: 5, group: 0 },
  { dx: -1, y: 6, group: 1 },
  { dx: 1, y: 6, group: 2 },
  { dx: -2, y: 7, group: 3 },
  { dx: 0, y: 7, group: 0 },
  { dx: 2, y: 7, group: 1 },
  { dx: -2, y: 9, group: 2 },
  { dx: 2, y: 9, group: 3 },
  { dx: -3, y: 10, group: 0 },
  { dx: 0, y: 10, group: 1 },
  { dx: 3, y: 10, group: 2 },
  { dx: -4, y: 11, group: 3 },
  { dx: -1, y: 11, group: 0 },
  { dx: 2, y: 11, group: 1 },
  { dx: 4, y: 11, group: 2 },
  { dx: -3, y: 13, group: 3 },
  { dx: 0, y: 13, group: 0 },
  { dx: 3, y: 13, group: 1 },
  { dx: -5, y: 14, group: 2 },
  { dx: -2, y: 14, group: 3 },
  { dx: 2, y: 14, group: 0 },
  { dx: 5, y: 14, group: 1 },
  { dx: -6, y: 15, group: 2 },
  { dx: -3, y: 15, group: 3 },
  { dx: 0, y: 15, group: 0 },
  { dx: 3, y: 15, group: 1 },
  { dx: 6, y: 15, group: 2 },
  { dx: -5, y: 17, group: 3 },
  { dx: -1, y: 17, group: 0 },
  { dx: 2, y: 17, group: 1 },
  { dx: 5, y: 17, group: 2 },
  { dx: -7, y: 18, group: 3 },
  { dx: -4, y: 18, group: 0 },
  { dx: 0, y: 18, group: 1 },
  { dx: 4, y: 18, group: 2 },
  { dx: 7, y: 18, group: 3 },
];

const SNOWFLAKES = [
  { x: 3, y: 2, speed: 1, ch: '*' },
  { x: 9, y: 9, speed: 1, ch: '.' },
  { x: 14, y: 4, speed: 2, ch: '+' },
  { x: 17, y: 13, speed: 1, ch: '*' },
  { x: 6, y: 15, speed: 1, ch: '.' },
  { x: 12, y: 1, speed: 1, ch: '*' },
  { x: 20, y: 3, speed: 2, ch: '.' },
  { x: 38, y: 2, speed: 1, ch: '+' },
  { x: 43, y: 7, speed: 2, ch: '*' },
  { x: 48, y: 1, speed: 1, ch: '.' },
  { x: 52, y: 11, speed: 1, ch: '*' },
  { x: 55, y: 4, speed: 2, ch: '+' },
  { x: 46, y: 15, speed: 1, ch: '.' },
  { x: 51, y: 17, speed: 1, ch: '*' },
  { x: 40, y: 12, speed: 1, ch: '.' },
  { x: 2, y: 11, speed: 1, ch: '+' },
];

const LIGHT_PALETTE = ['r', 'Y', 'c', 'm'];

function drawNightSky(canvas, frameIdx) {
  // Crescent moon at top-left
  canvas.drawBlock(
    3,
    1,
    ['  _.._ ', ".' .-' ", '(  (   ', "'._'-."],
    'y'
  );

  // Twinkling background stars in upper sky
  const stars = [
    { x: 16, y: 1 },
    { x: 23, y: 1 },
    { x: 36, y: 1 },
    { x: 45, y: 2 },
    { x: 53, y: 1 },
    { x: 11, y: 6 },
    { x: 49, y: 6 },
  ];
  stars.forEach((st, idx) => {
    const bright = (frameIdx + idx) % 3 === 0;
    canvas.set(st.x, st.y, bright ? '+' : '.', bright ? 'Y' : 's');
  });
}

function drawSnowfall(canvas, frameIdx, treeBuiltTiers = 0) {
  for (let i = 0; i < SNOWFLAKES.length; i++) {
    const flake = SNOWFLAKES[i];
    const y = (flake.y + frameIdx * flake.speed) % 21;
    const drift = ((frameIdx + i) % 3) - 1;
    const x = Math.max(1, Math.min(COLS - 2, flake.x + drift));

    // Keep moon, dense tree interior, and gift zone crisp
    if (x >= 2 && x <= 10 && y >= 1 && y <= 4) continue;
    if (y >= 19 && x >= 11 && x <= 47) continue;
    if (treeBuiltTiers >= 3 && y >= 4 && y <= 19) {
      const halfSpan = Math.min(11, Math.floor((y - 2) * 0.68));
      if (Math.abs(x - CX) <= halfSpan) continue;
    }

    const ch = (frameIdx + i) % 4 === 0 ? '*' : flake.ch;
    canvas.set(x, y, ch, ch === '*' ? 'w' : 'C');
  }
}

function drawSnowGround(canvas, frameIdx) {
  canvas.drawText(
    1,
    21,
    '~..~~~.._..~~~..___..~~~~~~~~~~~~~~~..___..~~~.._..~~~..~',
    'C'
  );
  canvas.drawText(
    1,
    22,
    '  .   *    .    ~    .   *   .   ~    .    *   .    ~   .',
    'w'
  );
  canvas.drawText(
    1,
    23,
    '~   .    ~   .    ~    .   ~   .    ~    .   ~    .    ~ ',
    's'
  );

  // Soft sparkling snow flecks
  const sparkCols = [6, 19, 39, 52];
  sparkCols.forEach((sx, idx) => {
    if ((frameIdx + idx) % 2 === 0) {
      canvas.set(sx, 22, '+', 'w');
    }
  });
}

function drawTrunk(canvas) {
  canvas.drawCentered(20, '|###|', 'b');
  canvas.drawCentered(21, '|###|', 'b');
}

function drawTreeTiers(canvas, tierCount, withGarland = false) {
  for (let t = 0; t < tierCount && t < TREE_TIERS.length; t++) {
    const tier = TREE_TIERS[t];
    tier.lines.forEach((line, idx) => {
      const y = tier.startRow + idx;
      const startX = Math.floor((COLS - line.length) / 2);
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === ' ') continue;
        let color = 'g';
        if (ch === '~') {
          color = withGarland ? 'Y' : 'G';
        } else if (ch === '.' || ch === '_') {
          color = idx === tier.lines.length - 1 ? 'G' : 'g';
        } else if (ch === '^') {
          color = 'G';
        }
        canvas.set(startX + i, y, ch, color);
      }
    });
  }
}

function drawOrnaments(canvas, { lit = false, waveLimitY = 24, phase = 0, showRatio = 1 }) {
  const count = Math.floor(ORNAMENTS.length * showRatio);
  for (let i = 0; i < count; i++) {
    const orn = ORNAMENTS[i];
    if (orn.y > waveLimitY) continue;
    const x = CX + orn.dx;
    if (!lit) {
      const baseColor = LIGHT_PALETTE[orn.group % LIGHT_PALETTE.length];
      canvas.set(x, orn.y, 'o', baseColor);
    } else {
      const colorIdx = (orn.group + phase) % LIGHT_PALETTE.length;
      const isSparkle = (i + phase) % 3 === 0;
      const ch = isSparkle ? '*' : (i + phase) % 2 === 0 ? '@' : 'o';
      const color = isSparkle && (i + phase) % 6 === 0 ? 'w' : LIGHT_PALETTE[colorIdx];
      canvas.set(x, orn.y, ch, color);
    }
  }
}

function drawStar(canvas, stage, phase = 0) {
  if (stage <= 0) return;

  if (stage === 1) {
    canvas.set(CX, 2, '*', 'Y');
    return;
  }

  if (stage === 2) {
    canvas.drawBlockCentered(1, [' | ', '-*-', ' | '], [' y ', 'yYy', ' y ']);
    return;
  }

  // Full radiant shimmering star (rows 0..2)
  const radiantA = phase % 2 === 0;
  if (radiantA) {
    canvas.drawBlockCentered(
      0,
      [' \\ | / ', '--(@)--', ' / | \\ '],
      [' y Y y ', 'yyYYYyy', ' y Y y ']
    );
  } else {
    canvas.drawBlockCentered(
      0,
      [' . | . ', '-=(*)=-', " ' | ' "],
      [' w y w ', 'YYwYwYY', ' w y w ']
    );
  }
}

function drawGifts(canvas, count = 4) {
  if (count >= 1) {
    // Inner-left gift (red box, gold ribbon)
    canvas.drawBlock(
      21,
      20,
      ['._v_.', '[_|_]'],
      ['rrYrr', 'rrYrr']
    );
  }
  if (count >= 2) {
    // Inner-right gift (gold box, red ribbon)
    canvas.drawBlock(
      33,
      20,
      ['._v_.', '[_|_]'],
      ['YYrYY', 'YYrYY']
    );
  }
  if (count >= 3) {
    // Outer-left gift (magenta box, cyan ribbon)
    canvas.drawBlock(
      12,
      19,
      ['  _v_  ', '.[ | ].', '[__|__]'],
      ['  ccc  ', 'mm c mm', 'mmmcmmm']
    );
  }
  if (count >= 4) {
    // Outer-right gift (red box, gold ribbon)
    canvas.drawBlock(
      40,
      19,
      ['  _v_  ', '.[ | ].', '[__|__]'],
      ['  YYY  ', 'rr Y rr', 'rrrYrrr']
    );
  }
}

function drawTreeAura(canvas, phase) {
  const auraPoints = [
    { x: 22, y: 4 },
    { x: 36, y: 4 },
    { x: 18, y: 9 },
    { x: 40, y: 9 },
    { x: 15, y: 15 },
    { x: 43, y: 15 },
  ];
  auraPoints.forEach((pt, idx) => {
    if ((phase + idx) % 2 === 0) {
      canvas.set(pt.x, pt.y, '+', 'y');
    } else {
      canvas.set(pt.x, pt.y, '.', 'C');
    }
  });
}

function buildChristmasFrames() {
  const specs = [
    // Phase 1: Silent Winter Night
    {
      label: 'Phase 01 · Silent Winter Night',
      labelTh: 'ระยะที่ 1 · ค่ำคืนเหมันต์อันเงียบสงบ',
      durationMs: 360,
      render(c, i) {
        drawNightSky(c, i);
        drawSnowGround(c, i);
        drawSnowfall(c, i, 0);
      },
    },
    {
      label: 'Phase 01 · First Snowflakes',
      labelTh: 'ระยะที่ 1 · เกล็ดหิมะเริ่มโปรยปราย',
      durationMs: 340,
      render(c, i) {
        drawNightSky(c, i);
        drawSnowGround(c, i);
        drawSnowfall(c, i, 0);
      },
    },
    // Phase 2: Building the Evergreen Tree
    {
      label: 'Phase 02 · Planting the Trunk',
      labelTh: 'ระยะที่ 2 · ตั้งลำต้นกลางลานหิมะ',
      durationMs: 320,
      render(c, i) {
        drawNightSky(c, i);
        drawSnowGround(c, i);
        drawTrunk(c);
        drawSnowfall(c, i, 0);
      },
    },
    {
      label: 'Phase 02 · Lower Pine Boughs',
      labelTh: 'ระยะที่ 2 · แผ่กิ่งสนชั้นล่าง',
      durationMs: 300,
      render(c, i) {
        drawNightSky(c, i);
        drawSnowGround(c, i);
        drawTrunk(c);
        drawTreeTiers(c, 1, false);
        drawSnowfall(c, i, 1);
      },
    },
    {
      label: 'Phase 02 · Growing Tier by Tier',
      labelTh: 'ระยะที่ 2 · ก่อรูปทรงพุ่มสนชั้นที่สอง',
      durationMs: 290,
      render(c, i) {
        drawNightSky(c, i);
        drawSnowGround(c, i);
        drawTrunk(c);
        drawTreeTiers(c, 2, false);
        drawSnowfall(c, i, 2);
      },
    },
    {
      label: 'Phase 02 · Lush Mid Canopy',
      labelTh: 'ระยะที่ 2 · ต่อยอดทรงพุ่มชั้นกลาง',
      durationMs: 280,
      render(c, i) {
        drawNightSky(c, i);
        drawSnowGround(c, i);
        drawTrunk(c);
        drawTreeTiers(c, 3, false);
        drawSnowfall(c, i, 3);
      },
    },
    {
      label: 'Phase 02 · Upper Evergreen',
      labelTh: 'ระยะที่ 2 · ก่อทรงพุ่มชั้นบน',
      durationMs: 280,
      render(c, i) {
        drawNightSky(c, i);
        drawSnowGround(c, i);
        drawTrunk(c);
        drawTreeTiers(c, 4, false);
        drawSnowfall(c, i, 4);
      },
    },
    {
      label: 'Phase 02 · Full Evergreen Silhouette',
      labelTh: 'ระยะที่ 2 · ต้นสนสมบูรณ์เต็มรูปทรง',
      durationMs: 320,
      render(c, i) {
        drawNightSky(c, i);
        drawSnowGround(c, i);
        drawTrunk(c);
        drawTreeTiers(c, 5, false);
        drawSnowfall(c, i, 5);
      },
    },
    // Phase 3: Garland, Ornaments & Gifts
    {
      label: 'Phase 03 · Golden Garland',
      labelTh: 'ระยะที่ 3 · ประดับสายรุ้งสีทอง',
      durationMs: 340,
      render(c, i) {
        drawNightSky(c, i);
        drawSnowGround(c, i);
        drawTrunk(c);
        drawTreeTiers(c, 5, true);
        drawSnowfall(c, i, 5);
      },
    },
    {
      label: 'Phase 03 · Hanging Ornaments',
      labelTh: 'ระยะที่ 3 · แขวนลูกบอลประดับหลากสี',
      durationMs: 320,
      render(c, i) {
        drawNightSky(c, i);
        drawSnowGround(c, i);
        drawTrunk(c);
        drawTreeTiers(c, 5, true);
        drawOrnaments(c, { lit: false, showRatio: 0.5 });
        drawSnowfall(c, i, 5);
      },
    },
    {
      label: 'Phase 03 · Decking the Boughs',
      labelTh: 'ระยะที่ 3 · ตกแต่งเครื่องประดับเต็มต้น',
      durationMs: 320,
      render(c, i) {
        drawNightSky(c, i);
        drawSnowGround(c, i);
        drawTrunk(c);
        drawTreeTiers(c, 5, true);
        drawOrnaments(c, { lit: false, showRatio: 1 });
        drawSnowfall(c, i, 5);
      },
    },
    {
      label: 'Phase 03 · Placing Gift Boxes',
      labelTh: 'ระยะที่ 3 · วางกล่องของขวัญใต้ต้นสน',
      durationMs: 320,
      render(c, i) {
        drawNightSky(c, i);
        drawSnowGround(c, i);
        drawTrunk(c);
        drawTreeTiers(c, 5, true);
        drawOrnaments(c, { lit: false, showRatio: 1 });
        drawGifts(c, 2);
        drawSnowfall(c, i, 5);
      },
    },
    {
      label: 'Phase 03 · Ready for Illumination',
      labelTh: 'ระยะที่ 3 · ของขวัญครบพร้อมจุดไฟ',
      durationMs: 340,
      render(c, i) {
        drawNightSky(c, i);
        drawSnowGround(c, i);
        drawTrunk(c);
        drawTreeTiers(c, 5, true);
        drawOrnaments(c, { lit: false, showRatio: 1 });
        drawGifts(c, 4);
        drawStar(c, 1);
        drawSnowfall(c, i, 5);
      },
    },
    // Phase 4: Star Crowning & Cascading Lights
    {
      label: 'Phase 04 · Star Ignites',
      labelTh: 'ระยะที่ 4 · ดาวบนยอดส่องประกาย',
      durationMs: 320,
      render(c, i) {
        drawNightSky(c, i);
        drawSnowGround(c, i);
        drawTrunk(c);
        drawTreeTiers(c, 5, true);
        drawOrnaments(c, { lit: true, waveLimitY: 9, phase: 0 });
        drawGifts(c, 4);
        drawStar(c, 2);
        drawSnowfall(c, i, 5);
      },
    },
    {
      label: 'Phase 04 · Cascade of Lights',
      labelTh: 'ระยะที่ 4 · แสงไฟไล่สว่างลงทั่วกิ่งสน',
      durationMs: 300,
      render(c, i) {
        drawNightSky(c, i);
        drawSnowGround(c, i);
        drawTrunk(c);
        drawTreeTiers(c, 5, true);
        drawOrnaments(c, { lit: true, waveLimitY: 14, phase: 1 });
        drawGifts(c, 4);
        drawStar(c, 3, 0);
        drawSnowfall(c, i, 5);
      },
    },
    // Phase 5: Twinkling Holiday Wonderland (8 seamless festive frames)
    ...Array.from({ length: 8 }, (_, step) => ({
      label: `Phase 05 · Twinkling Wonderland (${step + 1}/8)`,
      labelTh: 'ระยะที่ 5 · ไฟประดับระยิบระยับท่ามกลางหิมะตก',
      durationMs: 340,
      render(c, i) {
        drawNightSky(c, i);
        drawSnowGround(c, i);
        drawTrunk(c);
        drawTreeTiers(c, 5, true);
        drawOrnaments(c, { lit: true, waveLimitY: 24, phase: step });
        drawGifts(c, 4);
        drawStar(c, 3, step);
        drawTreeAura(c, step);
        drawSnowfall(c, i, 5);
      },
    })),
  ];

  return specs.map((spec, idx) => {
    const canvas = createAsciiCanvas(COLS, ROWS);
    spec.render(canvas, idx);
    const built = canvas.build();
    return {
      label: spec.label,
      labelTh: spec.labelTh,
      durationMs: spec.durationMs,
      lines: built.lines,
      colors: built.colors,
    };
  });
}

export const christmasTreeArtwork = {
  id: 'christmas-tree',
  number: '02',
  title: 'Winter Pines',
  titleTh: 'ต้นคริสต์มาส',
  subtitle: 'Festive Illumination & Falling Snow',
  category: 'Seasonal',
  tags: ['christmas', 'holiday', 'lights', 'snow'],
  description:
    'แอนิเมชันต้นคริสต์มาสกลางคืนหิมะตก ค่อยๆ ก่อทรงพุ่มสน ประดับสายรุ้ง ลูกบอลหลากสี กล่องของขวัญ และจุดดาวบนยอดให้ไฟกะพริบระยิบระยับ',
  accentColor: '#34d399',
  secondaryColor: '#facc15',
  canvas: { cols: COLS, rows: ROWS },
  previewFrameIndex: 17,
  frames: buildChristmasFrames(),
};
