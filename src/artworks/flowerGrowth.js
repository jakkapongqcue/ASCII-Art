import { createAsciiCanvas } from './canvasBuilder.js';

const COLS = 59;
const ROWS = 24;
const CX = 29;

function drawSun(canvas, frameIdx, dim = false) {
  const pulse = frameIdx % 2 === 0;
  const rayColor = dim ? 's' : 'y';
  const coreColor = dim ? 's' : 'Y';
  const sx = 48;
  const sy = 1;

  if (pulse) {
    canvas.drawBlock(
      sx,
      sy,
      ['   \\ | /  ', '  --(@)-- ', '   / | \\  '],
      [rayColor, `${rayColor}${rayColor}${rayColor}${rayColor}${coreColor}${coreColor}${coreColor}${rayColor}${rayColor} `, rayColor]
    );
  } else {
    canvas.drawBlock(
      sx,
      sy,
      ['   . | .  ', ' .- (O) -.', "   ' | '  "],
      [rayColor, `${rayColor}${rayColor}${rayColor}${rayColor}${coreColor}${coreColor}${coreColor}${rayColor}${rayColor}${rayColor}`, rayColor]
    );
  }
}

function drawCloud(canvas, x, y, rainy = false) {
  const color = rainy ? 'C' : 'w';
  canvas.drawBlock(
    x,
    y,
    ['    .-~~~-.    ', ' .-~       ~-. ', '(_____________)'],
    color
  );
}

function drawRain(canvas, phase) {
  const drops = [
    { x: 22, y: 5 },
    { x: 25, y: 7 },
    { x: 28, y: 6 },
    { x: 31, y: 8 },
    { x: 34, y: 5 },
    { x: 24, y: 11 },
    { x: 27, y: 10 },
    { x: 30, y: 12 },
    { x: 33, y: 10 },
    { x: 26, y: 15 },
    { x: 29, y: 14 },
    { x: 32, y: 16 },
    { x: 23, y: 16 },
    { x: 35, y: 14 },
  ];
  for (const drop of drops) {
    const dy = 5 + ((drop.y - 5 + phase * 3) % 13);
    const ch = (drop.x + phase) % 2 === 0 ? '/' : '|';
    canvas.set(drop.x, dy, ch, 'c');
  }
}

function drawGround(canvas, lushness = 0, wet = false) {
  // Meadow horizon line (row 19)
  const grassLine =
    lushness >= 2
      ? ".,_,,,._.,v,._.,,_.,___.,_______,.___,._,,._,v,._.,,,_,. "
      : lushness >= 1
      ? ".._,,,..__...,..__..___.._______..___..__..,..__..,,,_..."
      : "....__....___...__..___.._______..___..__...___....__....";

  canvas.drawText(1, 19, grassLine.slice(0, COLS - 2), lushness >= 1 ? 'g' : 'B');

  // Soil strata (rows 20-23)
  canvas.drawText(
    1,
    20,
    "~~.~~..~~~.~~..~~~..~~~~~~~~~~~~~~~~~..~~~..~~.~~~..~~.~~",
    wet ? 'c' : 'B'
  );
  canvas.drawText(
    1,
    21,
    " :  .   :   .  :   .  :   .   .   :  .   :  .   :   .  : ",
    'b'
  );
  canvas.drawText(
    1,
    22,
    "   .  ,   .   ,   .   ,   .   .   ,   .   ,   .  ,   .   ",
    'B'
  );
  canvas.drawText(
    1,
    23,
    " ~    .    ~    .   ~    .     .   ~    .    ~    .    ~ ",
    's'
  );

  // Small soil mound around center stem
  canvas.drawCentered(19, '_.~---~._', 'b');
}

function drawRoots(canvas, depth) {
  if (depth >= 1) {
    canvas.set(CX, 21, '|', 'b');
  }
  if (depth >= 2) {
    canvas.drawCentered(21, '/|\\', 'b');
    canvas.drawCentered(22, '/   \\', 'b');
  }
  if (depth >= 3) {
    canvas.drawCentered(21, '/|\\', 'b');
    canvas.drawCentered(22, '/ | \\', 'b');
    canvas.drawCentered(23, "/'  |  '\\", 'b');
  }
}

function drawStem(canvas, topRow, sway = 0) {
  for (let row = topRow; row <= 18; row++) {
    const progress = (18 - row) / Math.max(1, 18 - topRow);
    const dx = Math.round(sway * progress);
    const ch = dx === 0 ? '|' : sway > 0 && row < 15 ? '/' : sway < 0 && row < 15 ? '\\' : '|';
    canvas.set(CX + dx, row, ch, 'g');
  }
}

function drawLeaves(canvas, stage, sway = 0) {
  if (stage <= 0) return;

  if (stage === 1) {
    // Baby cotyledon leaves
    canvas.drawCentered(17, '\\ /', 'G', { offsetX: sway });
    return;
  }

  if (stage === 2) {
    // Emerging small leaves
    canvas.drawText(CX - 4, 16, '.-.', 'g');
    canvas.drawText(CX - 4, 17, "'._\\", 'g');
    canvas.drawText(CX + 2, 15, '.-.', 'g');
    canvas.drawText(CX + 1, 16, "/_.'", 'g');
    return;
  }

  // Full sculpted botanical leaves
  const lowerShift = 0;
  const upperShift = sway;

  // Lower-left leaf attached near row 17
  canvas.drawBlock(
    CX - 9 + lowerShift,
    15,
    [' .----.  ', '/  ~~  \\ ', "'---.___\\"],
    [' gggggg  ', 'g  GG  g ', 'ggggggggg']
  );

  // Upper-right leaf attached near row 15
  canvas.drawBlock(
    CX + 1 + upperShift,
    13,
    ['  .----. ', ' /  ~~  \\', "/___.---'"],
    ['  gggggg ', ' g  GG  g', 'ggggggggg']
  );

  // Subtle young side-shoot on left for extra lushness at full maturity
  if (stage >= 4) {
    canvas.drawText(CX - 2 + upperShift, 13, '.-', 'G');
    canvas.drawText(CX - 3 + upperShift, 14, '(_\\', 'g');
  }
}

function drawMeadowMiniFlowers(canvas, stage) {
  if (stage <= 0) return;
  const spots = [
    { x: 9, color: 'y' },
    { x: 15, color: 'p' },
    { x: 44, color: 'c' },
    { x: 50, color: 'y' },
  ];
  for (const s of spots) {
    canvas.set(s.x, 18, '|', 'g');
    if (stage >= 2) {
      canvas.set(s.x, 17, '*', s.color);
    } else {
      canvas.set(s.x, 17, '.', 'G');
    }
  }
}

function drawFullBlossom(canvas, sway = 0, pulseCore = false) {
  const blossomLines = [
    "     _.-'''-._     ",
    "  .-'  \\ | /  '-.  ",
    " /  .-' .-. '-.  \\ ",
    "|  /  .'(@)'.  \\  |",
    pulseCore ? "| |  ( ((*)) )  | |" : "| |  ( ((O)) )  | |",
    "|  \\  '.(@).'  /  |",
    " \\  '-. '-' .-'  / ",
    "  '-.  / | \\  .-'  ",
    "     `-.___.-'     ",
    "        \\|/        ",
  ];

  const blossomColors = [
    '     PPPPPPPPP     ',
    '  PPP  p p p  PPP  ',
    ' P  ppp yyy ppp  P ',
    'P  p  ppYYYpp  p  P',
    'P p  p YYYYY p  p P',
    'P  p  ppYYYpp  p  P',
    ' P  ppp yyy ppp  P ',
    '  PPP  p p p  PPP  ',
    '     PPPPPPPPP     ',
    '        GGG        ',
  ];

  canvas.drawBlockCentered(2, blossomLines, blossomColors, { offsetX: sway });
}

function drawPollenSparkles(canvas, step) {
  const sparkles = [
    { x: 16, y: 4, ch: '*', color: 'y' },
    { x: 42, y: 3, ch: '+', color: 'Y' },
    { x: 13, y: 9, ch: '.', color: 'p' },
    { x: 45, y: 8, ch: '*', color: 'y' },
    { x: 18, y: 12, ch: '+', color: 'G' },
    { x: 41, y: 11, ch: '.', color: 'p' },
  ];
  sparkles.forEach((sp, i) => {
    const dy = (i + step) % 2 === 0 ? 0 : -1;
    const ch = (i + step) % 3 === 0 ? '+' : sp.ch;
    canvas.set(sp.x, sp.y + dy, ch, sp.color);
  });
}

function drawButterfly(canvas, x, y, wingsOpen) {
  if (wingsOpen) {
    canvas.drawBlock(x, y, ['\\ /', '-o-', '/ \\'], ['m m', 'mYm', 'm m']);
  } else {
    canvas.drawBlock(x, y, [' | ', '-o-', ' | '], [' m ', 'mYm', ' m ']);
  }
}

function buildFlowerFrames() {
  const specs = [
    // Phase 1: Dormant seed
    {
      label: 'Phase 01 · Dormant Seed',
      labelTh: 'ระยะที่ 1 · เมล็ดพันธุ์ใต้ผืนดิน',
      durationMs: 420,
      render(c, i) {
        drawSun(c, i);
        drawCloud(c, 5, 2, false);
        drawGround(c, 0, false);
        c.drawCentered(20, '(o)', 'Y');
      },
    },
    {
      label: 'Phase 01 · Gathering Clouds',
      labelTh: 'ระยะที่ 1 · เมฆฝนลอยเข้ามา',
      durationMs: 380,
      render(c, i) {
        drawSun(c, i, true);
        drawCloud(c, 15, 2, true);
        drawGround(c, 0, false);
        c.drawCentered(20, '(o)', 'Y');
      },
    },
    // Phase 2: Gentle Rain & Awakening Roots
    {
      label: 'Phase 02 · Spring Rain',
      labelTh: 'ระยะที่ 2 · หยาดฝนโปรยปราย',
      durationMs: 300,
      render(c, i) {
        drawSun(c, i, true);
        drawCloud(c, 21, 1, true);
        drawRain(c, 0);
        drawGround(c, 0, true);
        c.drawCentered(20, '(o)', 'Y');
        drawRoots(c, 1);
      },
    },
    {
      label: 'Phase 02 · Nourishing Earth',
      labelTh: 'ระยะที่ 2 · รากน้อยเริ่มหยั่งลึก',
      durationMs: 300,
      render(c, i) {
        drawSun(c, i, true);
        drawCloud(c, 22, 1, true);
        drawRain(c, 1);
        drawGround(c, 0, true);
        c.drawCentered(20, '(o)', 'G');
        drawRoots(c, 2);
      },
    },
    {
      label: 'Phase 02 · Passing Shower',
      labelTh: 'ระยะที่ 2 · ความชุ่มชื้นปลุกชีวิต',
      durationMs: 300,
      render(c, i) {
        drawSun(c, i, false);
        drawCloud(c, 24, 1, true);
        drawRain(c, 2);
        drawGround(c, 1, true);
        c.drawCentered(20, '(o)', 'G');
        drawRoots(c, 2);
      },
    },
    // Phase 3: First Sprout
    {
      label: 'Phase 03 · First Sprout',
      labelTh: 'ระยะที่ 3 · ต้นอ่อนแทงยอดพ้นดิน',
      durationMs: 340,
      render(c, i) {
        drawSun(c, i);
        drawCloud(c, 33, 2, false);
        drawGround(c, 1, false);
        drawRoots(c, 2);
        c.set(CX, 18, 'v', 'G');
      },
    },
    {
      label: 'Phase 03 · Baby Cotyledons',
      labelTh: 'ระยะที่ 3 · แตกใบเลี้ยงคู่แรก',
      durationMs: 340,
      render(c, i) {
        drawSun(c, i);
        drawCloud(c, 37, 2, false);
        drawGround(c, 1, false);
        drawRoots(c, 3);
        drawStem(c, 18);
        drawLeaves(c, 1);
      },
    },
    {
      label: 'Phase 03 · Reaching for Light',
      labelTh: 'ระยะที่ 3 · ชูยอดรับแสงอาทิตย์',
      durationMs: 320,
      render(c, i) {
        drawSun(c, i);
        drawGround(c, 1, false);
        drawRoots(c, 3);
        drawStem(c, 16);
        c.drawCentered(15, 'v', 'G');
        drawLeaves(c, 1);
      },
    },
    // Phase 4: Rising Stem & Unfurling Leaves
    {
      label: 'Phase 04 · Growing Stem',
      labelTh: 'ระยะที่ 4 · ลำต้นยืดสูงขึ้น',
      durationMs: 300,
      render(c, i) {
        drawSun(c, i);
        drawGround(c, 1, false);
        drawRoots(c, 3);
        drawStem(c, 14);
        c.drawCentered(13, '\\|/', 'G');
        drawLeaves(c, 2);
      },
    },
    {
      label: 'Phase 04 · Unfurling Leaves',
      labelTh: 'ระยะที่ 4 · ผลิใบเขียวชอุ่ม',
      durationMs: 300,
      render(c, i) {
        drawSun(c, i);
        drawGround(c, 2, false);
        drawRoots(c, 3);
        drawStem(c, 13);
        c.drawCentered(12, '\\|/', 'G');
        drawLeaves(c, 3);
        drawMeadowMiniFlowers(c, 1);
      },
    },
    {
      label: 'Phase 04 · Lush Foliage',
      labelTh: 'ระยะที่ 4 · กิ่งใบแผ่ขยายเต็มที่',
      durationMs: 300,
      render(c, i) {
        drawSun(c, i);
        drawGround(c, 2, false);
        drawRoots(c, 3);
        drawStem(c, 12);
        c.drawCentered(11, '\\|/', 'G');
        drawLeaves(c, 4);
        drawMeadowMiniFlowers(c, 1);
      },
    },
    // Phase 5: Forming the Bud
    {
      label: 'Phase 05 · Tiny Flower Bud',
      labelTh: 'ระยะที่ 5 · ก่อตัวเป็นดอกตูม',
      durationMs: 340,
      render(c, i) {
        drawSun(c, i);
        drawGround(c, 2, false);
        drawRoots(c, 3);
        drawStem(c, 12);
        drawLeaves(c, 4);
        drawMeadowMiniFlowers(c, 1);
        c.drawBlockCentered(9, [' . ', '(o)', '\\|/'], [' P ', 'PpP', 'GGG']);
      },
    },
    {
      label: 'Phase 05 · Swelling Rosebud',
      labelTh: 'ระยะที่ 5 · ดอกตูมเริ่มอวบอิ่ม',
      durationMs: 340,
      render(c, i) {
        drawSun(c, i);
        drawGround(c, 2, false);
        drawRoots(c, 3);
        drawStem(c, 12);
        drawLeaves(c, 4);
        drawMeadowMiniFlowers(c, 1);
        c.drawBlockCentered(
          8,
          [' .-. ', '( @ )', ' \\ / ', ' \\|/ '],
          [' PPP ', 'P Y P', ' P P ', ' GGG ']
        );
      },
    },
    {
      label: 'Phase 05 · Petals Parting',
      labelTh: 'ระยะที่ 5 · กลีบดอกเริ่มแย้มบาน',
      durationMs: 340,
      render(c, i) {
        drawSun(c, i);
        drawGround(c, 2, false);
        drawRoots(c, 3);
        drawStem(c, 12);
        drawLeaves(c, 4);
        drawMeadowMiniFlowers(c, 2);
        c.drawBlockCentered(
          7,
          ['  .-^-.  ', ' / .@. \\ ', '(  (@)  )', " '.\\ /.' ", '   \\|/   '],
          ['  PPPPP  ', ' P pYp P ', 'P  pYp  P', ' PPp pPP ', '   GGG   ']
        );
      },
    },
    // Phase 6: Opening & Full Radiant Bloom
    {
      label: 'Phase 06 · Half Bloom',
      labelTh: 'ระยะที่ 6 · กลีบดอกค่อยๆ คลี่ออก',
      durationMs: 340,
      render(c, i) {
        drawSun(c, i);
        drawGround(c, 2, false);
        drawRoots(c, 3);
        drawStem(c, 12);
        drawLeaves(c, 4);
        drawMeadowMiniFlowers(c, 2);
        c.drawBlockCentered(
          5,
          [
            "    _.-._    ",
            "  .' \\ / '.  ",
            " /  .'@'.  \\ ",
            "|  ( (@) )  |",
            " \\  '.@.'  / ",
            "  '. /|\\ .'  ",
            "     \\|/     ",
          ],
          [
            '    PPPPP    ',
            '  PP p p PP  ',
            ' P  ppYpp  P ',
            'P  p YYY p  P',
            ' P  ppYpp  P ',
            '  PP ppp PP  ',
            '     GGG     ',
          ]
        );
      },
    },
    {
      label: 'Phase 06 · Opening Wide',
      labelTh: 'ระยะที่ 6 · เบ่งบานรับอรุณ',
      durationMs: 340,
      render(c, i) {
        drawSun(c, i);
        drawGround(c, 2, false);
        drawRoots(c, 3);
        drawStem(c, 12);
        drawLeaves(c, 4);
        drawMeadowMiniFlowers(c, 2);
        c.drawBlockCentered(
          3,
          [
            "     _.-''-._     ",
            "  .-'  \\  /  '-.  ",
            " /  .-'.--. '-. \\ ",
            "|  /  .'@@'.  \\  |",
            "|  \\  '.@@.'  /  |",
            " \\  '-.'--'.-'  / ",
            "  '-.  /  \\  .-'  ",
            "     `-.__.-'     ",
            "       \\|/        ",
          ],
          [
            '     PPPPPPPP     ',
            '  PPP  p  p  PPP  ',
            ' P  ppppppp ppp P ',
            'P  p  ppYYpp  p  P',
            'P  p  ppYYpp  p  P',
            ' P  pppppppppp  P ',
            '  PPP  p  p  PPP  ',
            '     PPPPPPPP     ',
            '       GGG        ',
          ]
        );
      },
    },
    {
      label: 'Phase 06 · Full Radiant Bloom',
      labelTh: 'ระยะที่ 6 · ผลิบานเต็มที่งดงาม',
      durationMs: 420,
      render(c, i) {
        drawSun(c, i);
        drawGround(c, 2, false);
        drawRoots(c, 3);
        drawStem(c, 12);
        drawLeaves(c, 4);
        drawMeadowMiniFlowers(c, 2);
        drawFullBlossom(c, 0, false);
        drawPollenSparkles(c, 0);
      },
    },
    // Phase 7: Living Meadow, Breeze Sway & Butterfly Visit
    {
      label: 'Phase 07 · Gentle Breeze & Visitor',
      labelTh: 'ระยะที่ 7 · โอนเอนตามลมพร้อมผีเสื้อโบยบิน',
      durationMs: 360,
      render(c, i) {
        drawSun(c, i);
        drawGround(c, 2, false);
        drawRoots(c, 3);
        drawStem(c, 12, 1);
        drawLeaves(c, 4, 1);
        drawMeadowMiniFlowers(c, 2);
        drawFullBlossom(c, 1, true);
        drawPollenSparkles(c, 1);
        drawButterfly(c, 6, 6, true);
      },
    },
    {
      label: 'Phase 07 · Butterfly Approaching',
      labelTh: 'ระยะที่ 7 · ผีเสื้อบินเข้าใกล้กลีบดอกไม้',
      durationMs: 360,
      render(c, i) {
        drawSun(c, i);
        drawGround(c, 2, false);
        drawRoots(c, 3);
        drawStem(c, 12, 0);
        drawLeaves(c, 4, 0);
        drawMeadowMiniFlowers(c, 2);
        drawFullBlossom(c, 0, false);
        drawPollenSparkles(c, 2);
        drawButterfly(c, 10, 4, false);
      },
    },
    {
      label: 'Phase 07 · Fluttering by the Petals',
      labelTh: 'ระยะที่ 7 · ผีเสื้อโบยบินคลอเคลียดอกไม้',
      durationMs: 360,
      render(c, i) {
        drawSun(c, i);
        drawGround(c, 2, false);
        drawRoots(c, 3);
        drawStem(c, 12, -1);
        drawLeaves(c, 4, -1);
        drawMeadowMiniFlowers(c, 2);
        drawFullBlossom(c, -1, true);
        drawPollenSparkles(c, 3);
        drawButterfly(c, 14, 5, true);
      },
    },
    {
      label: 'Phase 07 · Golden Sunlight',
      labelTh: 'ระยะที่ 7 · อาบแสงแดดอบอุ่นกลางทุ่ง',
      durationMs: 380,
      render(c, i) {
        drawSun(c, i);
        drawGround(c, 2, false);
        drawRoots(c, 3);
        drawStem(c, 12, 0);
        drawLeaves(c, 4, 0);
        drawMeadowMiniFlowers(c, 2);
        drawFullBlossom(c, 0, false);
        drawPollenSparkles(c, 4);
        drawButterfly(c, 15, 3, false);
      },
    },
    {
      label: 'Phase 07 · Dancing in the Breeze',
      labelTh: 'ระยะที่ 7 · พลิ้วไหวอย่างมีชีวิตชีวา',
      durationMs: 420,
      render(c, i) {
        drawSun(c, i);
        drawGround(c, 2, false);
        drawRoots(c, 3);
        drawStem(c, 12, 1);
        drawLeaves(c, 4, 1);
        drawMeadowMiniFlowers(c, 2);
        drawFullBlossom(c, 1, true);
        drawPollenSparkles(c, 5);
        drawButterfly(c, 11, 2, true);
      },
    },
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

export const flowerGrowthArtwork = {
  id: 'flower-growth',
  number: '01',
  title: 'Bloom Sequence',
  titleTh: 'การเติบโตของดอกไม้',
  subtitle: 'Botanical Lifecycle in Monospace',
  category: 'Nature',
  tags: ['botanical', 'growth', 'lifecycle', 'butterfly'],
  description:
    'แอนิเมชันการเติบโตของดอกไม้ตั้งแต่เมล็ดพันธุ์ใต้ผืนดิน รับหยาดฝน แตกหน่อ ชูใบเขียวชอุ่ม จนผลิบานเต็มที่พร้อมผีเสื้อโบยบิน',
  accentColor: '#f472b6',
  secondaryColor: '#4ade80',
  canvas: { cols: COLS, rows: ROWS },
  previewFrameIndex: 17,
  frames: buildFlowerFrames(),
};
