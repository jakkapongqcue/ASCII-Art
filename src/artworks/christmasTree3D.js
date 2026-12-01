import { createScene3D } from './engine3d.js';

const COLS = 68;
const ROWS = 30;
const TOTAL_FRAMES = 36;

const LIGHT_COLORS = ['r', 'Y', 'c', 'm'];

const TIERS = [
  { y0: -1.6, y1: -0.05, r0: 2.38, r1: 1.0, scallops: 9, startFrame: 3 },
  { y0: -0.35, y1: 1.0, r0: 1.9, r1: 0.72, scallops: 8, startFrame: 6 },
  { y0: 0.65, y1: 1.95, r0: 1.4, r1: 0.42, scallops: 7, startFrame: 9 },
  { y0: 1.6, y1: 2.8, r0: 0.92, r1: 0.04, scallops: 6, startFrame: 12 },
];

function treeRadiusAtY(y) {
  let maxR = 0;
  for (const tier of TIERS) {
    if (y >= tier.y0 && y <= tier.y1) {
      const t = (y - tier.y0) / (tier.y1 - tier.y0);
      const r = tier.r0 + (tier.r1 - tier.r0) * t;
      if (r > maxR) maxR = r;
    }
  }
  return maxR;
}

const ORNAMENTS_3D = Array.from({ length: 32 }, (_, i) => {
  const frac = i / 31;
  const y = -1.35 + frac * 3.78;
  const angle = i * 2.3999632;
  const r = treeRadiusAtY(y) + 0.1;
  return {
    x: Math.cos(angle) * r,
    y,
    z: Math.sin(angle) * r,
    group: i % 4,
    size: frac > 0.72 ? 0.15 : 0.19,
  };
});

const SNOW_3D = Array.from({ length: 36 }, (_, i) => ({
  angle: i * 1.93,
  radius: 2.0 + (i % 6) * 0.35,
  yOffset: (i * 0.47) % 6.4,
  speed: 0.16 + (i % 3) * 0.055,
  swirl: (i % 2 === 0 ? 1 : -1) * 0.06,
}));

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function getPhaseInfo(frameIdx) {
  if (frameIdx <= 2) {
    return {
      label: 'Phase 01 · 3D Winter Snowscape',
      labelTh: 'ระยะที่ 1 · ลานหิมะ 3 มิติกลางคืนเหมันต์',
    };
  }
  if (frameIdx <= 14) {
    return {
      label: 'Phase 02 · Sculpting 3D Pine Tiers',
      labelTh: 'ระยะที่ 2 · ก่อทรงพุ่มสน 3 มิติทีละชั้น',
    };
  }
  if (frameIdx <= 20) {
    return {
      label: 'Phase 03 · 3D Garland, Ornaments & Gifts',
      labelTh: 'ระยะที่ 3 · พันสายรุ้ง แขวนลูกบอล และวางกล่องของขวัญ 3 มิติ',
    };
  }
  if (frameIdx <= 24) {
    return {
      label: 'Phase 04 · Crowning the 3D Star',
      labelTh: 'ระยะที่ 4 · จุดดาว 3 มิติบนยอดและเปิดไฟทั้งต้น',
    };
  }
  return {
    label: 'Phase 05 · 360° Festive Wonderland',
    labelTh: 'ระยะที่ 5 · ต้นคริสต์มาส 3 มิติหมุนรอบทิศพร้อมไฟระยิบระยับ',
  };
}

export function renderChristmas3DFrame(
  frameIdx,
  { yawOffset = 0, pitchOffset = 0 } = {}
) {
  const progress = frameIdx / (TOTAL_FRAMES - 1);
  const baseYaw = progress * Math.PI * 2 + 0.25;
  const yaw = baseYaw + yawOffset;
  const pitch = Math.max(-0.45, Math.min(0.95, 0.2 + pitchOffset));

  const scene = createScene3D(COLS, ROWS, {
    yaw,
    pitch,
    cameraDist: 9.6,
    fov: 61,
    charAspect: 0.52,
    offsetY: -0.35,
  });

  const groundY = -2.45;

  // 1. Solid Floating 3D Snow Diorama Island
  scene.drawDisk(0, groundY, 0, 2.95, 'C', {
    thickness: 0.36,
    rimColor: 'c',
    radialSteps: 18,
    angleSteps: 80,
    ramp: '.,-~:;=+*#',
    ambient: 0.22,
  });

  scene.drawSphere(0, groundY - 0.14, 0, 0.72, 'w', {
    uSteps: 18,
    vSteps: 10,
    ramp: '.:-=+*',
  });

  // 2. 3D Wooden Tree Trunk
  const trunkGrow = smoothstep(1.5, 4.5, frameIdx);
  if (trunkGrow > 0.02) {
    scene.drawTube(
      [0, groundY + 0.02, 0],
      [0, groundY + 0.02 + 1.2 * trunkGrow, 0],
      0.38,
      0.28,
      'b',
      { lengthSteps: 14, radialSteps: 16, ramp: '.,-~:;=+*#@', ambient: 0.16 }
    );
  }

  // 3. Four Volumetric Scalloped 3D Pine Cone Tiers
  for (const tier of TIERS) {
    const grow = smoothstep(tier.startFrame - 0.5, tier.startFrame + 3.2, frameIdx);
    if (grow <= 0.01) continue;
    const currentTop = tier.y0 + (tier.y1 - tier.y0) * grow;
    const currentR0 = tier.r0 * (0.35 + 0.65 * grow);
    const currentR1 = tier.r1 * grow + (1 - grow) * 0.15;

    scene.drawConeTier(0, tier.y0, currentTop, 0, currentR0, currentR1, 'g', {
      tipColor: 'G',
      scallops: tier.scallops,
      scallopAmp: 0.13,
      heightSteps: 24,
      angleSteps: 72,
      ramp: '.,-~:;=+*#%@',
    });
  }

  // 4. 3D Helical Golden Garland wrapping continuously around the boughs
  const garlandGrow = smoothstep(14, 18.5, frameIdx);
  if (garlandGrow > 0.02) {
    const totalPts = 120;
    const maxPts = Math.floor(totalPts * garlandGrow);
    for (let i = 0; i < maxPts; i++) {
      const t = i / (totalPts - 1);
      const y = -1.35 + t * 3.88;
      const turns = 4.6;
      const angle = t * turns * Math.PI * 2;
      const r = treeRadiusAtY(y) + 0.12;
      const gx = Math.cos(angle) * r;
      const gz = Math.sin(angle) * r;
      const shimmer = (i + frameIdx) % 4 === 0;
      scene.plotRaw(gx, y, gz, shimmer ? '*' : '~', shimmer ? 'w' : 'Y', 0.004);
    }
  }

  // 5. 3D Spherical Ornaments & Cascading Twinkling Fairy Lights
  const ornamentGrow = smoothstep(16, 20.5, frameIdx);
  const lightsLit = frameIdx >= 22;
  const lightWaveY = lightsLit
    ? 2.9 - smoothstep(22, 26, frameIdx) * 4.6
    : 99;

  if (ornamentGrow > 0.02) {
    const visibleCount = Math.floor(ORNAMENTS_3D.length * ornamentGrow);
    for (let i = 0; i < visibleCount; i++) {
      const orn = ORNAMENTS_3D[i];
      const isLit = lightsLit && orn.y >= lightWaveY;
      const colorIdx = isLit ? (orn.group + Math.floor(frameIdx / 2)) % LIGHT_COLORS.length : orn.group;
      const col = LIGHT_COLORS[colorIdx];

      if (isLit) {
        const pulse = (i + frameIdx) % 3 === 0;
        scene.drawSphere(orn.x, orn.y, orn.z, orn.size, pulse ? 'w' : col, {
          uSteps: 10,
          vSteps: 7,
          ramp: 'o@*#',
          emissive: 0.48,
          glyph: pulse ? '*' : '@',
        });
      } else {
        scene.drawSphere(orn.x, orn.y, orn.z, orn.size, col, {
          uSteps: 10,
          vSteps: 7,
          ramp: '.:o@',
          ambient: 0.35,
        });
      }
    }
  }

  // 6. Four 3D Wrapped Gift Boxes rotating around the trunk
  const giftProgress = smoothstep(17.5, 21.5, frameIdx);
  if (giftProgress > 0.05) {
    const gifts = [
      { a: 0.55, r: 1.72, sx: 0.78, sy: 0.66, sz: 0.78, rot: 0.4, box: 'r', rib: 'Y' },
      { a: 2.15, r: 1.78, sx: 0.72, sy: 0.82, sz: 0.68, rot: 1.1, box: 'm', rib: 'c' },
      { a: 3.7, r: 1.74, sx: 0.8, sy: 0.62, sz: 0.74, rot: 2.3, box: 'Y', rib: 'r' },
      { a: 5.15, r: 1.76, sx: 0.72, sy: 0.74, sz: 0.72, rot: 0.8, box: 'c', rib: 'w' },
    ];
    const count = Math.ceil(gifts.length * giftProgress);
    for (let g = 0; g < count; g++) {
      const gf = gifts[g];
      const scale = Math.min(1, giftProgress * gifts.length - g);
      if (scale <= 0.1) continue;
      const gx = Math.cos(gf.a) * gf.r;
      const gz = Math.sin(gf.a) * gf.r;
      const gy = groundY + (gf.sy * scale) / 2 + 0.03;
      scene.drawBox3D(gx, gy, gz, gf.sx * scale, gf.sy * scale, gf.sz * scale, {
        rotY: gf.rot,
        boxColor: gf.box,
        ribbonColor: gf.rib,
        steps: 9,
      });
    }
  }

  // 7. Spinning 3D Volumetric Faceted Golden Star on the Peak
  const starGrow = smoothstep(20.5, 24, frameIdx);
  if (starGrow > 0.02) {
    const starY = 3.22;
    scene.drawStar3D(0, starY, 0, {
      outerR: 0.76 * starGrow,
      innerR: 0.32 * starGrow,
      depth: 0.28 * starGrow,
      spin: progress * Math.PI * 5,
      color: 'Y',
      coreColor: 'w',
    });

    if (starGrow > 0.65) {
      const rayLen = 0.96 + (frameIdx % 2) * 0.16;
      const rayDirs = [
        [1, 0, 0],
        [-1, 0, 0],
        [0, 1, 0],
        [0, 0, 1],
        [0, 0, -1],
        [0.7, 0.7, 0],
        [-0.7, 0.7, 0],
      ];
      rayDirs.forEach(([dx, dy, dz], idx) => {
        const ch = (idx + frameIdx) % 2 === 0 ? '+' : '.';
        scene.plotRaw(dx * rayLen, starY + dy * rayLen, dz * rayLen, ch, 'y', 0.005);
      });
    }
  }

  // 8. 3D Swirling Winter Snowstorm surrounding the diorama
  for (let i = 0; i < SNOW_3D.length; i++) {
    const fl = SNOW_3D[i];
    const y = 3.7 - ((fl.yOffset + frameIdx * fl.speed) % 6.2);
    const a = fl.angle + frameIdx * fl.swirl;
    const x = Math.cos(a) * fl.radius;
    const z = Math.sin(a) * fl.radius;
    const ch = (i + frameIdx) % 4 === 0 ? '*' : (i + frameIdx) % 2 === 0 ? '+' : '.';
    scene.plotRaw(x, y, z, ch, ch === '*' ? 'w' : 'C', 0.002);
  }

  // 9. Fixed Upper-Left Crescent Moon in sky (counter-rotated by -yaw)
  const moonLocalX = -3.75;
  const moonLocalY = 2.95;
  const moonLocalZ = 1.4;
  const cNeg = Math.cos(-yaw);
  const sNeg = Math.sin(-yaw);
  const moonX = moonLocalX * cNeg + moonLocalZ * sNeg;
  const moonZ = -moonLocalX * sNeg + moonLocalZ * cNeg;
  scene.drawSphere(moonX, moonLocalY, moonZ, 0.34, 'y', {
    uSteps: 14,
    vSteps: 10,
    emissive: 0.35,
    ramp: '.:+*#',
  });

  const phase = getPhaseInfo(frameIdx);
  const built = scene.build();
  return {
    label: phase.label,
    labelTh: phase.labelTh,
    durationMs: 135,
    lines: built.lines,
    colors: built.colors,
  };
}

export const christmasTree3DArtwork = {
  id: 'christmas-tree-3d',
  number: '04',
  is3D: true,
  title: 'Winter Pines 3D',
  titleTh: 'ต้นคริสต์มาส 3 มิติ',
  subtitle: 'Volumetric Z-Buffered 3D Holiday Snowglobe',
  category: '3D Seasonal',
  tags: ['3d', 'z-buffer', 'christmas', 'interactive'],
  description:
    'ต้นคริสต์มาส 3 มิติเต็มรูปแบบหมุน 360° พร้อมทรงพุ่มสน 4 ชั้น สายรุ้งเกลียว ลูกบอลไฟกะพริบ กล่องของขวัญ 3 มิติ ดาวบนยอด และหิมะวนรอบ (ลากเมาส์เพื่อหมุนมุมกล้องได้)',
  accentColor: '#34d399',
  secondaryColor: '#facc15',
  canvas: { cols: COLS, rows: ROWS },
  previewFrameIndex: 28,
  renderFrame: renderChristmas3DFrame,
  frames: Array.from({ length: TOTAL_FRAMES }, (_, idx) => renderChristmas3DFrame(idx)),
};
