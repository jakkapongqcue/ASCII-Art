import { createScene3D } from './engine3d.js';

const COLS = 68;
const ROWS = 30;
const TOTAL_FRAMES = 36;

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function getPhaseInfo(frameIdx) {
  if (frameIdx <= 5) {
    return {
      label: 'Phase 01 · 3D Seed & Spring Rain',
      labelTh: 'ระยะที่ 1 · เมล็ดพันธุ์ 3 มิติและหยาดฝนโปรยปราย',
    };
  }
  if (frameIdx <= 12) {
    return {
      label: 'Phase 02 · Rising Stem & Roots',
      labelTh: 'ระยะที่ 2 · ลำต้นโค้งงอกขึ้นและรากแผ่ใต้ฐานดิน',
    };
  }
  if (frameIdx <= 18) {
    return {
      label: 'Phase 03 · 3D Leaves & Swelling Bud',
      labelTh: 'ระยะที่ 3 · ใบสามมิติแผ่กางและก่อตัวเป็นดอกตูม',
    };
  }
  if (frameIdx <= 25) {
    return {
      label: 'Phase 04 · Volumetric Petals Unfurling',
      labelTh: 'ระยะที่ 4 · กลีบดอกไม้ 3 มิติค่อยๆ คลี่บานรอบทิศ',
    };
  }
  return {
    label: 'Phase 05 · Full 3D Bloom & Orbiting Butterfly',
    labelTh: 'ระยะที่ 5 · ดอกไม้ 3 มิติผลิบานเต็มที่พร้อมผีเสื้อบินวนรอบ',
  };
}

function drawButterfly3D(scene, angle, time, yCenter) {
  const orbitR = 2.75;
  const bx = Math.cos(angle) * orbitR;
  const bz = Math.sin(angle) * orbitR;
  const by = yCenter + Math.sin(time * 2.2) * 0.36;

  const heading = angle + Math.PI / 2;
  const cH = Math.cos(heading);
  const sH = Math.sin(heading);
  const flap = Math.sin(time * 7.2) * 0.72;

  // Golden thorax body
  scene.plotRaw(bx, by, bz, '@', 'Y', 0.006);
  scene.plotRaw(bx + cH * 0.14, by + 0.02, bz + sH * 0.14, 'o', 'Y', 0.006);

  // Left & Right 3D flapping wings
  for (const side of [-1, 1]) {
    for (let u = 1; u <= 4; u++) {
      const span = (u / 4) * 0.56;
      for (let v = -2; v <= 2; v++) {
        const chord = (v / 2) * 0.3 * (1 - u * 0.1);
        const wingY = Math.sin(flap) * span;
        const wingOut = Math.cos(flap) * span * side;

        const wx = bx + chord * cH - wingOut * sH;
        const wz = bz + chord * sH + wingOut * cH;
        const wy = by + wingY;

        const col = u >= 3 ? 'm' : 'P';
        const glyph = u === 4 ? '*' : v === 0 ? '#' : '+';
        scene.plotRaw(wx, wy, wz, glyph, col, 0.005);
      }
    }
  }
}

export function renderFlower3DFrame(
  frameIdx,
  { yawOffset = 0, pitchOffset = 0 } = {}
) {
  const progress = frameIdx / (TOTAL_FRAMES - 1);
  const baseYaw = progress * Math.PI * 2 + 0.3;
  const yaw = baseYaw + yawOffset;
  const pitch = Math.max(-0.5, Math.min(0.95, 0.42 + pitchOffset));

  const scene = createScene3D(COLS, ROWS, {
    yaw,
    pitch,
    cameraDist: 9.1,
    fov: 62,
    charAspect: 0.52,
    offsetY: -0.05,
  });

  const groundY = -2.2;

  const rainAmt = frameIdx <= 6 ? 1 - smoothstep(4, 6.5, frameIdx) : 0;
  const rootGrow = smoothstep(2, 14, frameIdx);
  const stemGrow = smoothstep(5, 16, frameIdx);
  const leafGrow = smoothstep(10, 19, frameIdx);
  const budGrow = smoothstep(14, 21, frameIdx);
  const bloomOpen = smoothstep(18, 28, frameIdx);
  const celebration = smoothstep(24, 30, frameIdx);

  // 1. Solid Floating 3D Botanical Diorama Pedestal
  const grassReady = frameIdx >= 9;
  scene.drawDisk(0, groundY, 0, 2.55, grassReady ? 'g' : 'B', {
    thickness: 0.38,
    rimColor: 'b',
    radialSteps: 18,
    angleSteps: 76,
    ramp: '.,-~:;=+*#',
    ambient: 0.16,
  });

  // Central soil mound
  scene.drawSphere(0, groundY - 0.1, 0, 0.56, 'b', {
    uSteps: 20,
    vSteps: 12,
    ramp: '.,:-=+*',
    ambient: 0.18,
  });

  // 2. Exposed 3D Subterranean Roots beneath the diorama base
  if (rootGrow > 0.05) {
    const rootCount = 6;
    for (let r = 0; r < rootCount; r++) {
      const a = (r / rootCount) * Math.PI * 2 + 0.4;
      const len = 0.72 * rootGrow;
      const p0 = [Math.cos(a) * 0.16, groundY - 0.36, Math.sin(a) * 0.16];
      const p1 = [
        Math.cos(a) * (0.52 + len * 0.65),
        groundY - 0.38 - len * 0.65,
        Math.sin(a) * (0.52 + len * 0.65),
      ];
      scene.drawTube(p0, p1, 0.085, 0.025, 'b', {
        lengthSteps: 12,
        radialSteps: 8,
        ambient: 0.2,
      });
    }
  }

  // 3. Dormant Seed (before stem rises)
  if (stemGrow < 0.25) {
    const seedScale = 0.3 + (1 - stemGrow) * 0.08;
    scene.drawSphere(0, groundY + 0.25, 0, seedScale, frameIdx >= 3 ? 'G' : 'Y', {
      uSteps: 18,
      vSteps: 12,
      emissive: 0.22,
    });
  }

  // 4. 3D Falling Spring Rain & Moisture Ripples
  if (rainAmt > 0.05) {
    for (let d = 0; d < 24; d++) {
      const a = (d * 2.39996) % (Math.PI * 2);
      const r = 0.3 + ((d * 0.37) % 1.95);
      const y = 2.9 - ((d * 0.85 + frameIdx * 0.9) % 5.0);
      if (y > groundY + 0.12) {
        scene.plotRaw(Math.cos(a) * r, y, Math.sin(a) * r, '|', 'c', 0.002);
        scene.plotRaw(Math.cos(a) * r, y + 0.2, Math.sin(a) * r, ':', 'C', 0.001);
      }
    }
    const rippleR = 0.45 + ((frameIdx * 0.38) % 1.8);
    for (let k = 0; k < 28; k++) {
      const a = (k / 28) * Math.PI * 2;
      scene.plotRaw(Math.cos(a) * rippleR, groundY + 0.05, Math.sin(a) * rippleR, '.', 'c', 0.003);
    }
  }

  // 5. Curved 3D Botanical Stem
  const maxStemHeight = 3.25;
  const stemHeight = maxStemHeight * stemGrow;
  const swayPhase = progress * Math.PI * 4;
  const swayAmp = 0.14 * celebration;

  const stemPointAt = (t) => {
    const y = groundY + 0.08 + t * stemHeight;
    const curveX = Math.sin(t * Math.PI * 0.95) * 0.22 * stemGrow + Math.sin(swayPhase) * swayAmp * t * t;
    const curveZ = Math.cos(t * Math.PI * 0.7) * 0.12 * stemGrow * t + Math.cos(swayPhase) * swayAmp * 0.5 * t * t;
    return [curveX, y, curveZ];
  };

  if (stemGrow > 0.02) {
    const segs = 8;
    for (let s = 0; s < segs; s++) {
      const t0 = s / segs;
      const t1 = (s + 1) / segs;
      const p0 = stemPointAt(t0);
      const p1 = stemPointAt(t1);
      const r0 = 0.18 - t0 * 0.055;
      const r1 = 0.18 - t1 * 0.055;
      scene.drawTube(p0, p1, r0, r1, 'g', {
        lengthSteps: 12,
        radialSteps: 14,
        ambient: 0.16,
      });
    }
  }

  // 6. Three Lush 3D Sculpted Leaves around the stem
  if (leafGrow > 0.02) {
    const leafConfigs = [
      { t: 0.28, az: 0.35, len: 1.95, wid: 0.95, elev: 0.38 },
      { t: 0.48, az: 2.45, len: 2.05, wid: 0.98, elev: 0.44 },
      { t: 0.64, az: 4.5, len: 1.75, wid: 0.86, elev: 0.5 },
    ];
    for (const lf of leafConfigs) {
      const [lx, ly, lz] = stemPointAt(lf.t);
      scene.drawLeaf3D(lx, ly, lz, {
        azimuth: lf.az,
        elevation: lf.elev,
        length: lf.len * leafGrow,
        width: lf.wid * leafGrow,
        droop: 0.54,
        color: 'g',
        veinColor: 'G',
        uSteps: 22,
        vSteps: 14,
      });
    }
  } else if (stemGrow > 0.18) {
    const [sx, sy, sz] = stemPointAt(0.84);
    const babyScale = smoothstep(0.18, 0.5, stemGrow);
    for (const az of [0.4, 0.4 + Math.PI]) {
      scene.drawLeaf3D(sx, sy, sz, {
        azimuth: az,
        elevation: 0.65,
        length: 0.82 * babyScale,
        width: 0.42 * babyScale,
        droop: 0.25,
        color: 'G',
        veinColor: 'G',
        uSteps: 14,
        vSteps: 9,
      });
    }
  }

  // 7. 3D Volumetric Flower Head (Two Lush Rings of Cupped Petals + Glowing Golden Core)
  if (budGrow > 0.02) {
    const [topX, topY, topZ] = stemPointAt(1);

    // Receptacle & 5 green sepals
    scene.drawSphere(topX, topY - 0.06, topZ, 0.3 * budGrow, 'g', {
      uSteps: 16,
      vSteps: 10,
      ambient: 0.18,
    });
    for (let s = 0; s < 5; s++) {
      const az = (s / 5) * Math.PI * 2 + 0.3;
      scene.drawLeaf3D(topX, topY - 0.08, topZ, {
        azimuth: az,
        elevation: 0.18 - bloomOpen * 0.48,
        length: 0.86 * budGrow,
        width: 0.34 * budGrow,
        droop: 0.34,
        color: 'G',
        veinColor: 'g',
        uSteps: 12,
        vSteps: 7,
      });
    }

    // Golden 3D Stamen Dome
    const coreRadius = (0.38 + 0.26 * bloomOpen) * budGrow;
    scene.drawSphere(topX, topY + 0.26 * budGrow, topZ, coreRadius, 'Y', {
      uSteps: 24,
      vSteps: 16,
      ramp: '.:-=+*#%@',
      ambient: 0.24,
      emissive: 0.22 + 0.14 * bloomOpen,
    });

    // Golden pollen tips ring
    if (bloomOpen > 0.35) {
      for (let st = 0; st < 12; st++) {
        const a = (st / 12) * Math.PI * 2;
        const sr = 0.66 * bloomOpen;
        scene.plotRaw(
          topX + Math.cos(a) * sr,
          topY + 0.56 + Math.sin(st * 1.7 + frameIdx) * 0.06,
          topZ + Math.sin(a) * sr,
          '*',
          'y',
          0.006
        );
      }
    }

    // Outer Ring — 6 Sculptural 3D Cupped Petals
    const outerCount = 6;
    const outerOpenAngle = 0.24 + bloomOpen * 1.15;
    const outerLength = (0.95 + bloomOpen * 1.32) * budGrow;
    const outerWidth = (0.58 + bloomOpen * 0.54) * budGrow;
    for (let p = 0; p < outerCount; p++) {
      const az = (p / outerCount) * Math.PI * 2;
      scene.drawPetal3D(topX, topY + 0.06, topZ, {
        azimuth: az,
        openAngle: outerOpenAngle,
        length: outerLength,
        width: outerWidth,
        cup: 0.36,
        curl: 0.26 + bloomOpen * 0.24,
        colorOuter: 'P',
        colorInner: 'p',
        colorBase: 'y',
        uSteps: 22,
        vSteps: 15,
      });
    }

    // Inner Ring — 6 Offset Elevated 3D Petals
    const innerOpenAngle = 0.16 + bloomOpen * 0.78;
    const innerLength = (0.72 + bloomOpen * 0.92) * budGrow;
    const innerWidth = (0.48 + bloomOpen * 0.38) * budGrow;
    for (let p = 0; p < outerCount; p++) {
      const az = ((p + 0.5) / outerCount) * Math.PI * 2;
      scene.drawPetal3D(topX, topY + 0.14, topZ, {
        azimuth: az,
        openAngle: innerOpenAngle,
        length: innerLength,
        width: innerWidth,
        cup: 0.3,
        curl: 0.14 + bloomOpen * 0.18,
        colorOuter: 'p',
        colorInner: 'P',
        colorBase: 'Y',
        uSteps: 18,
        vSteps: 13,
      });
    }
  }

  // 8. Companion Meadow Mini-Blooms on the 3D Diorama Pedestal
  if (leafGrow > 0.5) {
    const miniSpots = [
      { a: 0.85, r: 1.85, col: 'y' },
      { a: 2.25, r: 2.0, col: 'c' },
      { a: 3.85, r: 1.9, col: 'p' },
      { a: 5.25, r: 1.95, col: 'Y' },
    ];
    for (const ms of miniSpots) {
      const mx = Math.cos(ms.a) * ms.r;
      const mz = Math.sin(ms.a) * ms.r;
      scene.plotRaw(mx, groundY + 0.16, mz, '|', 'g', 0.002);
      scene.plotRaw(mx, groundY + 0.34, mz, celebration > 0.2 ? '*' : '.', ms.col, 0.003);
    }
  }

  // 9. Rising Golden Pollen Sparkles & 3D Orbiting Butterfly
  if (celebration > 0.05) {
    for (let sp = 0; sp < 14; sp++) {
      const a = sp * 1.15 + progress * Math.PI * 3;
      const r = 1.85 + (sp % 3) * 0.45;
      const y = -0.8 + ((sp * 0.45 + progress * 4.2) % 3.8);
      const ch = (sp + frameIdx) % 3 === 0 ? '*' : (sp + frameIdx) % 2 === 0 ? '+' : '.';
      const col = sp % 2 === 0 ? 'y' : 'p';
      scene.plotRaw(Math.cos(a) * r, y, Math.sin(a) * r, ch, col, 0.002);
    }

    drawButterfly3D(scene, -progress * Math.PI * 3.5 + 1.1, progress * 14, 1.55);
  }

  // 10. Fixed Upper-Right Sky Sun Orb (counter-rotated by -yaw so it stays gracefully in upper-right sky!)
  const sunLocalX = 3.5;
  const sunLocalY = 3.15;
  const sunLocalZ = -0.5;
  const cNeg = Math.cos(-yaw);
  const sNeg = Math.sin(-yaw);
  const sunX = sunLocalX * cNeg + sunLocalZ * sNeg;
  const sunZ = -sunLocalX * sNeg + sunLocalZ * cNeg;
  scene.drawSphere(sunX, sunLocalY, sunZ, 0.34, 'Y', {
    uSteps: 14,
    vSteps: 10,
    emissive: 0.42,
    ramp: '.+*#%@',
  });
  for (let ray = 0; ray < 8; ray++) {
    const ra = (ray / 8) * Math.PI * 2 + frameIdx * 0.14;
    const dist = 0.56 + (frameIdx % 2) * 0.08;
    const rx = sunLocalX + Math.cos(ra) * dist;
    const ry = sunLocalY + Math.sin(ra) * dist;
    const wx = rx * cNeg + sunLocalZ * sNeg;
    const wz = -rx * sNeg + sunLocalZ * cNeg;
    scene.plotRaw(wx, ry, wz, (ray + frameIdx) % 2 === 0 ? '+' : '.', 'y', 0.002);
  }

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

export const flowerGrowth3DArtwork = {
  id: 'flower-growth-3d',
  number: '03',
  is3D: true,
  title: 'Bloom Sequence 3D',
  titleTh: 'การเติบโตของดอกไม้ 3 มิติ',
  subtitle: 'Volumetric Z-Buffered 3D Botanical Diorama',
  category: '3D Nature',
  tags: ['3d', 'z-buffer', 'botanical', 'interactive'],
  description:
    'เวอร์ชัน 3 มิติเต็มรูปแบบพร้อมแสงเงา Z-buffer — ชมลำต้น ใบ และกลีบดอกไม้ 2 ชั้นคลี่บานรอบทิศ 360° บนฐานดินลอยฟ้า พร้อมผีเสื้อ 3 มิติบินวนรอบ (ลากเมาส์เพื่อหมุนมุมกล้องได้)',
  accentColor: '#f472b6',
  secondaryColor: '#38bdf8',
  canvas: { cols: COLS, rows: ROWS },
  previewFrameIndex: 29,
  renderFrame: renderFlower3DFrame,
  frames: Array.from({ length: TOTAL_FRAMES }, (_, idx) => renderFlower3DFrame(idx)),
};
