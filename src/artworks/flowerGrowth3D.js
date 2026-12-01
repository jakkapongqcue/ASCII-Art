import {
  clearCinemaGrid,
  createProjector,
  createRng,
  FOLIAGE_CHARS,
  SHADE_CHARS,
} from './cinemaEngine3d.js';

const COLS = 152;
const ROWS = 76;
const TAU = Math.PI * 2;
const FLOOR_Y = -2.15;

function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

function buildStaticFlowerData() {
  const rng = createRng(20260412);

  // Reflective mossy floor horizon lines
  const floorPts = [];
  for (let iz = -10; iz <= 10; iz++) {
    const z = iz * 0.27;
    for (let ix = -14; ix <= 14; ix++) {
      const x = ix * 0.24;
      const dist = Math.hypot(x, z);
      if (dist > 3.2) continue;
      const fade = Math.max(0.15, 1 - dist / 3.25);
      floorPts.push({ x, y: FLOOR_Y - 0.02, z, fade, grassy: rng() > 0.45 });
    }
  }

  // Meadow companion tiny wildflowers
  const miniFlowers = Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * TAU + 0.3;
    const r = 1.45 + (i % 3) * 0.42;
    const palette = [
      [255, 224, 92],
      [255, 128, 195],
      [110, 225, 255],
      [215, 155, 255],
    ];
    return {
      x: Math.cos(a) * r,
      z: Math.sin(a) * r,
      h: 0.28 + (i % 3) * 0.09,
      col: palette[i % palette.length],
    };
  });

  // Sphere point template (seed, stamen core, sun)
  const sphereTemplate = [];
  for (let iv = 0; iv <= 10; iv++) {
    const phi = (iv / 10) * Math.PI;
    const sp = Math.sin(phi);
    const cp = Math.cos(phi);
    const uSteps = Math.max(6, Math.round(18 * sp));
    for (let iu = 0; iu < uSteps; iu++) {
      const th = (iu / uSteps) * TAU;
      sphereTemplate.push([sp * Math.cos(th), cp, sp * Math.sin(th)]);
    }
  }

  // Raindrops for Phase 1
  const raindrops = Array.from({ length: 64 }, () => ({
    angle: rng() * TAU,
    radius: 0.25 + rng() * 2.35,
    ySeed: rng() * 5.2,
    speed: 2.2 + rng() * 1.1,
  }));

  // Sky stars & floating fireflies
  const skyStars = Array.from({ length: 56 }, () => ({
    sx: Math.floor(rng() * COLS),
    sy: Math.floor(rng() * (ROWS * 0.82)),
    phase: rng() * TAU,
    bright: rng() > 0.65,
  }));

  return { floorPts, miniFlowers, sphereTemplate, raindrops, skyStars };
}

const FLOWER_DATA = buildStaticFlowerData();

function drawLeafCinema(proj, bx, by, bz, { az, elev, len, width, droop }) {
  const cosA = Math.cos(az);
  const sinA = Math.sin(az);
  const uSteps = 22;
  const vSteps = 13;

  for (let iu = 0; iu <= uSteps; iu++) {
    const u = iu / uSteps;
    const profile = Math.sin(Math.pow(u, 0.72) * Math.PI);
    const halfW = width * 0.5 * profile;
    const localR = len * u * Math.cos(elev * 0.6);
    const localH = len * u * Math.sin(elev) - droop * u * u * len * 0.5;

    for (let iv = 0; iv <= vSteps; iv++) {
      const v = (iv / vSteps) * 2 - 1;
      const side = v * halfW;
      const vCup = Math.abs(v) * 0.08 * profile;

      const x = bx + localR * cosA - side * sinA;
      const z = bz + localR * sinA + side * cosA;
      const y = by + localH + vCup;

      const isVein = Math.abs(v) < 0.14;
      const r = isVein ? 128 : Math.round(28 + u * 45);
      const g = isVein ? 245 : Math.round(135 + u * 75);
      const b = isVein ? 115 : Math.round(52 + u * 35);

      proj.plotLit(
        x,
        y,
        z,
        cosA * 0.22 - sinA * v * 0.3,
        0.92,
        sinA * 0.22 + cosA * v * 0.3,
        r,
        g,
        b,
        {
          ramp: FOLIAGE_CHARS,
          ambient: 0.3,
          specStrength: isVein ? 0.35 : 0.15,
          bloom: isVein ? 70 : 0,
        }
      );
    }
  }
}

function drawPetalCinema(
  proj,
  bx,
  by,
  bz,
  { az, openAngle, len, width, cup, curl, layer }
) {
  const cosA = Math.cos(az);
  const sinA = Math.sin(az);
  const uSteps = 22;
  const vSteps = 15;

  for (let iu = 0; iu <= uSteps; iu++) {
    const u = iu / uSteps;
    const profile = Math.sin(Math.pow(u, 0.72) * Math.PI);
    const halfW = width * 0.5 * profile;

    const theta = openAngle * (0.42 + 0.58 * u) + curl * u * u;
    const localR = len * u * Math.sin(theta * 0.9);
    const localH = len * u * Math.cos(theta * 0.9) - curl * 0.3 * u * u * u;

    const dr = Math.sin(theta * 0.9);
    const dh = Math.cos(theta * 0.9) - curl * 0.6 * u;

    for (let iv = 0; iv <= vSteps; iv++) {
      const v = (iv / vSteps) * 2 - 1;
      const side = v * halfW;
      const cupLift = (1 - v * v) * cup * profile * (1 - openAngle * 0.2);

      const rTot = localR + cupLift * 0.35;
      const yTot = by + localH + cupLift * 0.65;
      const x = bx + rTot * cosA - side * sinA;
      const z = bz + rTot * sinA + side * cosA;

      const nr = -dh;
      const nh = dr;
      const ns = v * 0.55;
      const nx = nr * cosA - ns * sinA;
      const nz = nr * sinA + ns * cosA;

      // Rich velvet botanical petal gradient: warm golden throat -> deep magenta/rose -> glowing coral-pink rim
      let pr;
      let pg;
      let pb;
      let bloom = 0;
      if (u < 0.22) {
        const k = u / 0.22;
        pr = Math.round(255);
        pg = Math.round(215 - k * 125);
        pb = Math.round(85 + k * 55);
        bloom = 140;
      } else {
        const edgeGlow = Math.pow(u, 1.4) * 0.65 + Math.abs(v) * 0.25;
        const layerTint = layer === 2 ? 22 : layer === 1 ? 8 : -10;
        pr = Math.min(255, Math.round(212 + edgeGlow * 48 + layerTint));
        pg = Math.min(255, Math.round(44 + edgeGlow * 115 + layerTint));
        pb = Math.min(255, Math.round(118 + edgeGlow * 95 + layerTint));
        bloom = u > 0.72 ? Math.round(95 + (u - 0.72) * 320) : 35;
      }

      proj.plotLit(x, yTot, z, nx, nh, nz, pr, pg, pb, {
        ramp: SHADE_CHARS,
        ambient: 0.32,
        specStrength: 0.38,
        bloom,
      });
    }
  }
}

function drawButterflyCinema(proj, angle, timeSec, yCenter) {
  const orbitR = 2.45;
  const bx = Math.cos(angle) * orbitR;
  const bz = Math.sin(angle) * orbitR;
  const by = yCenter + Math.sin(timeSec * 2.4) * 0.32;

  const heading = angle + Math.PI * 0.5;
  const cH = Math.cos(heading);
  const sH = Math.sin(heading);
  const flap = Math.sin(timeSec * 9.5) * 0.76;

  // Golden glowing body
  proj.plotEmissive(bx, by, bz, '@', 255, 224, 92, 235, 0.007);
  proj.plotEmissive(bx + cH * 0.12, by + 0.02, bz + sH * 0.12, 'o', 255, 235, 130, 220, 0.007);

  // Detailed iridescent Morpho / Magenta-Gold 3D flapping wings
  for (const side of [-1, 1]) {
    for (let u = 1; u <= 7; u++) {
      const fu = u / 7;
      const span = fu * 0.62;
      for (let v = -4; v <= 4; v++) {
        const fv = v / 4;
        // Forewing + hindwing silhouette modulation
        const wingProfile = 1 - Math.abs(fv) * 0.45 + (fv > 0 ? 0.18 : -0.05);
        const chord = fv * 0.38 * wingProfile * (1 - fu * 0.15);
        const wingY = Math.sin(flap) * span;
        const wingOut = Math.cos(flap) * span * side;

        const wx = bx + chord * cH - wingOut * sH;
        const wz = bz + chord * sH + wingOut * cH;
        const wy = by + wingY;

        const isBorder = u === 7 || Math.abs(v) === 4;
        const r = isBorder ? 255 : Math.round(165 + fu * 85);
        const g = isBorder ? 210 : Math.round(75 + (1 - fu) * 95);
        const b = isBorder ? 95 : 255;
        const ch = isBorder ? '*' : Math.abs(v) <= 1 ? '#' : '+';
        proj.plotEmissive(wx, wy, wz, ch, r, g, b, isBorder ? 245 : 185, 0.006);
      }
    }
  }
}

export function getFlower3DPhase(timeNorm) {
  if (timeNorm < 0.22) {
    return {
      label: 'Phase 01 · Glowing Seed & 3D Spring Rain',
      labelTh: 'ระยะที่ 1 · เมล็ดพันธุ์เรืองแสงและสายฝน 3 มิติโปรยปราย',
    };
  }
  if (timeNorm < 0.46) {
    return {
      label: 'Phase 02 · Curved 3D Stem & Veined Foliage',
      labelTh: 'ระยะที่ 2 · ลำต้นโค้งงอกขึ้นพร้อมใบ 3 มิติมีเส้นใบชัดเจน',
    };
  }
  if (timeNorm < 0.72) {
    return {
      label: 'Phase 03 · 18 Velvet 3D Petals Unfurling',
      labelTh: 'ระยะที่ 3 · กลีบดอกไม้ 3 ชั้น (18 กลีบ) คลี่บานรอบทิศ',
    };
  }
  return {
    label: 'Phase 04 · Full 3D Bloom, Pollen Helix & Butterfly',
    labelTh: 'ระยะที่ 4 · ผลิบานเต็มที่พร้อมเกลียวละอองเกสรทองและผีเสื้อ 3 มิติ',
  };
}

export function renderFlower3DCinema(
  grid,
  timeNorm,
  { yawOffset = 0, pitchOffset = 0 } = {}
) {
  clearCinemaGrid(grid);

  const timeSec = timeNorm * 16;
  const yaw = timeNorm * TAU * 1.2 + 0.35 + yawOffset;
  const pitch = Math.max(-0.42, Math.min(0.85, 0.32 + pitchOffset));

  const proj = createProjector(grid, {
    yaw,
    pitch,
    camDist: 7.85,
    camY: 0.1,
    fov: 86,
    aspect: 0.55,
  });

  // 1. Twinkling Sky Backdrop
  for (const st of FLOWER_DATA.skyStars) {
    const tw = 0.45 + 0.55 * Math.sin(timeSec * 2.5 + st.phase);
    const v = Math.round((st.bright ? 195 : 115) * tw);
    proj.plotScreen(st.sx, st.sy, tw > 0.86 && st.bright ? '+' : '.', v, v + 8, Math.min(255, v + 24), tw > 0.88 ? 95 : 0);
  }

  // Growth curves
  const rainAmt = timeNorm < 0.25 ? 1 - smoothstep(0.17, 0.25, timeNorm) : 0;
  const rootGrow = smoothstep(0.06, 0.32, timeNorm);
  const stemGrow = smoothstep(0.16, 0.42, timeNorm);
  const leafGrow = smoothstep(0.28, 0.52, timeNorm);
  const budGrow = smoothstep(0.38, 0.56, timeNorm);
  const bloomOpen = smoothstep(0.48, 0.74, timeNorm);
  const celebration = smoothstep(0.68, 0.82, timeNorm);

  // 2. Reflective Mossy Botanical Floor
  const meadowGreen = smoothstep(0.22, 0.45, timeNorm);
  for (const fp of FLOWER_DATA.floorPts) {
    const r = Math.round((68 - meadowGreen * 36) * fp.fade);
    const g = Math.round((56 + meadowGreen * (fp.grassy ? 82 : 42)) * fp.fade);
    const b = Math.round((44 + meadowGreen * 12) * fp.fade);
    proj.plotLit(fp.x, fp.y, fp.z, 0, 1, 0, r, g, b, {
      charCode: fp.fade > 0.55 ? 61 : 45,
      ambient: 0.65,
      brightness: 0.8,
    });
  }

  // Central rich soil mound
  for (const n of FLOWER_DATA.sphereTemplate) {
    if (n[1] < -0.1) continue;
    proj.plotLit(n[0] * 0.62, FLOOR_Y + n[1] * 0.24, n[2] * 0.62, n[0], n[1], n[2], 125, 76, 42, {
      ramp: SHADE_CHARS,
      ambient: 0.26,
    });
  }

  // 3. Subterranean Roots radiating softly along base
  if (rootGrow > 0.04) {
    for (let r = 0; r < 6; r++) {
      const a = (r / 6) * TAU + 0.35;
      for (let s = 1; s <= 12; s++) {
        const u = (s / 12) * rootGrow;
        const rad = 0.2 + u * 0.85;
        const ry = FLOOR_Y - 0.04 - u * 0.24;
        proj.plotLit(Math.cos(a) * rad, ry, Math.sin(a) * rad, 0, 1, 0, 148, 92, 48, {
          charCode: 126, // '~'
          ambient: 0.4,
        });
      }
    }
  }

  // 4. Glowing Golden Seed (before stem rises)
  if (stemGrow < 0.25) {
    const sr = 0.28 * (1 - stemGrow * 1.4);
    for (const n of FLOWER_DATA.sphereTemplate) {
      proj.plotLit(n[0] * sr, FLOOR_Y + 0.26 + n[1] * sr * 1.25, n[2] * sr, n[0], n[1], n[2], 255, 206, 72, {
        ramp: SHADE_CHARS,
        ambient: 0.4,
        specStrength: 0.65,
        bloom: 205,
      });
    }
  }

  // 5. Shimmering 3D Spring Rain & Glowing Cyan Ripples
  if (rainAmt > 0.02) {
    for (const rd of FLOWER_DATA.raindrops) {
      const y = 2.8 - ((rd.ySeed + timeSec * rd.speed) % 4.9);
      if (y > FLOOR_Y + 0.08) {
        const rx = Math.cos(rd.angle) * rd.radius;
        const rz = Math.sin(rd.angle) * rd.radius;
        proj.plotEmissive(rx, y, rz, '|', Math.round(90 * rainAmt), Math.round(220 * rainAmt), Math.round(255 * rainAmt), Math.round(185 * rainAmt), 0.003);
        proj.plotEmissive(rx, y + 0.18, rz, ':', Math.round(60 * rainAmt), Math.round(170 * rainAmt), Math.round(230 * rainAmt), Math.round(90 * rainAmt), 0.002);
      }
    }
    // Glowing water ripple ring on ground
    const ripR = 0.35 + ((timeSec * 0.9) % 2.1);
    const ripFade = (1 - ripR / 2.5) * rainAmt;
    for (let k = 0; k < 36; k++) {
      const a = (k / 36) * TAU;
      proj.plotEmissive(
        Math.cos(a) * ripR,
        FLOOR_Y + 0.05,
        Math.sin(a) * ripR,
        '.',
        Math.round(95 * ripFade),
        Math.round(225 * ripFade),
        Math.round(255 * ripFade),
        Math.round(160 * ripFade),
        0.003
      );
    }
  }

  // 6. Sculpted Curved 3D Botanical Stem
  const maxStemH = 3.15;
  const stemH = maxStemH * stemGrow;
  const swayAmp = 0.12 * celebration;

  const stemAt = (t) => {
    const y = FLOOR_Y + 0.1 + t * stemH;
    const x = Math.sin(t * Math.PI * 0.92) * 0.24 * stemGrow + Math.sin(timeSec * 1.4) * swayAmp * t * t;
    const z = Math.cos(t * Math.PI * 0.68) * 0.12 * stemGrow * t + Math.cos(timeSec * 1.2) * swayAmp * 0.5 * t * t;
    return [x, y, z];
  };

  if (stemGrow > 0.02) {
    const hSteps = 44;
    const rSteps = 14;
    for (let ih = 0; ih <= hSteps; ih++) {
      const t = ih / hSteps;
      const [sx, sy, sz] = stemAt(t);
      const rad = 0.155 - t * 0.05;
      for (let ir = 0; ir < rSteps; ir++) {
        const a = (ir / rSteps) * TAU;
        const nx = Math.cos(a);
        const nz = Math.sin(a);
        proj.plotLit(sx + nx * rad, sy, sz + nz * rad, nx, 0.1, nz, 34, 158, 62, {
          ramp: FOLIAGE_CHARS,
          ambient: 0.26,
          specStrength: 0.18,
        });
      }
    }
  }

  // 7. Four Lush Veined 3D Leaves radiating around the stem
  if (leafGrow > 0.02) {
    const leaves = [
      { t: 0.25, az: 0.3, len: 1.85, width: 0.88, elev: 0.35 },
      { t: 0.42, az: 1.95, len: 1.95, width: 0.92, elev: 0.42 },
      { t: 0.58, az: 3.55, len: 1.75, width: 0.84, elev: 0.48 },
      { t: 0.72, az: 5.15, len: 1.45, width: 0.72, elev: 0.54 },
    ];
    for (const lf of leaves) {
      const [lx, ly, lz] = stemAt(lf.t);
      drawLeafCinema(proj, lx, ly, lz, {
        az: lf.az,
        elev: lf.elev,
        len: lf.len * leafGrow,
        width: lf.width * leafGrow,
        droop: 0.52,
      });
    }
  }

  // 8. High-Density 3-Ring Volumetric 3D Rose/Lotus Blossom (18 Curved Cupped Petals!)
  if (budGrow > 0.02) {
    const [tx, ty, tz] = stemAt(1);

    // Green calyx sepals underneath petals
    for (let s = 0; s < 5; s++) {
      const az = (s / 5) * TAU + 0.25;
      drawLeafCinema(proj, tx, ty - 0.06, tz, {
        az,
        elev: 0.15 - bloomOpen * 0.45,
        len: 0.85 * budGrow,
        width: 0.32 * budGrow,
        droop: 0.35,
      });
    }

    // Incandescent Golden 3D Stamen Dome
    const coreR = (0.34 + 0.26 * bloomOpen) * budGrow;
    for (const n of FLOWER_DATA.sphereTemplate) {
      proj.plotLit(tx + n[0] * coreR, ty + 0.24 * budGrow + n[1] * coreR, tz + n[2] * coreR, n[0], n[1], n[2], 255, 212, 62, {
        ramp: SHADE_CHARS,
        ambient: 0.45,
        specStrength: 0.75,
        bloom: 245,
        zBias: 0.002,
      });
    }

    // Shimmering Golden Pollen Filaments crowning the heart
    if (bloomOpen > 0.3) {
      for (let st = 0; st < 16; st++) {
        const a = (st / 16) * TAU + timeSec * 0.3;
        const sr = 0.55 * bloomOpen;
        const px = tx + Math.cos(a) * sr;
        const py = ty + 0.52 + Math.sin(st * 1.9 + timeSec * 4) * 0.07;
        const pz = tz + Math.sin(a) * sr;
        proj.plotEmissive(px, py, pz, '*', 255, 242, 130, 245, 0.005);
      }
      proj.addLightSpill(tx, ty + 0.35, tz, 255, 210, 75, 3, 0.32 * bloomOpen);
    }

    // Outer Ring: 7 Wide Velvet Petals
    for (let p = 0; p < 7; p++) {
      const az = (p / 7) * TAU;
      drawPetalCinema(proj, tx, ty + 0.04, tz, {
        az,
        openAngle: 0.24 + bloomOpen * 1.18,
        len: (0.95 + bloomOpen * 1.38) * budGrow,
        width: (0.58 + bloomOpen * 0.52) * budGrow,
        cup: 0.36,
        curl: 0.26 + bloomOpen * 0.28,
        layer: 0,
      });
    }

    // Middle Ring: 6 Offset Cupped Petals
    for (let p = 0; p < 6; p++) {
      const az = ((p + 0.45) / 6) * TAU;
      drawPetalCinema(proj, tx, ty + 0.1, tz, {
        az,
        openAngle: 0.18 + bloomOpen * 0.86,
        len: (0.78 + bloomOpen * 1.04) * budGrow,
        width: (0.5 + bloomOpen * 0.42) * budGrow,
        cup: 0.32,
        curl: 0.18 + bloomOpen * 0.22,
        layer: 1,
      });
    }

    // Inner Crown: 5 Luminous Curled Inner Petals
    for (let p = 0; p < 5; p++) {
      const az = ((p + 0.25) / 5) * TAU;
      drawPetalCinema(proj, tx, ty + 0.16, tz, {
        az,
        openAngle: 0.12 + bloomOpen * 0.54,
        len: (0.56 + bloomOpen * 0.68) * budGrow,
        width: (0.4 + bloomOpen * 0.28) * budGrow,
        cup: 0.28,
        curl: 0.12 + bloomOpen * 0.14,
        layer: 2,
      });
    }
  }

  // 9. Companion Meadow Mini-Flowers
  if (leafGrow > 0.35) {
    const mfScale = smoothstep(0.35, 0.65, timeNorm);
    for (const mf of FLOWER_DATA.miniFlowers) {
      proj.plotLit(mf.x, FLOOR_Y + mf.h * 0.5 * mfScale, mf.z, 0, 1, 0, 45, 175, 72, {
        charCode: 124, // '|'
        ambient: 0.5,
      });
      proj.plotEmissive(mf.x, FLOOR_Y + mf.h * mfScale, mf.z, '*', mf.col[0], mf.col[1], mf.col[2], 170, 0.003);
    }
  }

  // 10. Rising Helical Golden Pollen Ribbon & Glowing 3D Butterfly
  if (celebration > 0.02) {
    const helixCount = 120;
    const maxHelix = Math.floor(helixCount * celebration);
    for (let i = 0; i < maxHelix; i++) {
      const u = i / (helixCount - 1);
      const y = FLOOR_Y + 0.35 + u * 3.85;
      const a = TAU * 2.4 * u - timeSec * 0.9;
      const r = 1.15 + Math.sin(u * Math.PI) * 1.15;
      const shimmer = 0.6 + 0.4 * Math.sin(u * 26 - timeSec * 6.5);
      if (i % 2 === 0) {
        proj.plotEmissive(
          Math.cos(a) * r,
          y,
          Math.sin(a) * r,
          i % 6 === 0 ? '*' : '+',
          Math.round(255 * shimmer),
          Math.round(220 * shimmer),
          Math.round(105 * shimmer),
          Math.round(225 * shimmer),
          0.004
        );
      }
    }

    drawButterflyCinema(proj, -timeSec * 0.85 + 1.1, timeSec, 1.35);
  }

  // 11. Warm Sun Orb in Upper-Right Sky (counter-rotated by -yaw so it stays framed cleanly)
  const sunLocalX = 3.35;
  const sunLocalY = 2.65;
  const sunLocalZ = -0.35;
  const cNeg = Math.cos(-yaw);
  const sNeg = Math.sin(-yaw);
  const sunX = sunLocalX * cNeg + sunLocalZ * sNeg;
  const sunZ = -sunLocalX * sNeg + sunLocalZ * cNeg;
  for (const n of FLOWER_DATA.sphereTemplate) {
    proj.plotEmissive(sunX + n[0] * 0.28, sunLocalY + n[1] * 0.28, sunZ + n[2] * 0.28, '@', 255, 224, 96, 245, 0.004);
  }
}

export const flowerGrowth3DArtwork = {
  id: 'flower-growth-3d',
  number: '03',
  is3D: true,
  isCinema3D: true,
  title: 'Bloom Sequence 3D',
  titleTh: 'การเติบโตของดอกไม้ 3 มิติ (Cinema HD)',
  subtitle: 'High-Density 3D Rose · Optical Bloom · Orbiting Butterfly',
  category: '3D Cinema',
  tags: ['3d-hd', 'bloom', 'botanical', 'interactive'],
  description:
    'การเติบโตของดอกไม้ 3 มิติความละเอียดสูง 152×76 พร้อมแสง Optical Bloom กลีบดอกไม้กำมะหยี่ 3 ชั้น (18 กลีบ) ใบไม้มีเส้นใบชัดเจน เกลียวละอองเกสรทอง และผีเสื้อ 3 มิติบินวน 360° (ลากเมาส์หมุนมุมกล้องได้)',
  accentColor: '#f472b6',
  secondaryColor: '#38bdf8',
  canvas: { cols: COLS, rows: ROWS },
  durationSec: 16,
  previewTimeNorm: 0.82,
  getPhaseInfo: getFlower3DPhase,
  renderToGrid: renderFlower3DCinema,
  frames: Array.from({ length: 60 }, (_, idx) => getFlower3DPhase(idx / 59)),
};
