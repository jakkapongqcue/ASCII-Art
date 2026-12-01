import {
  clearCinemaGrid,
  createProjector,
  createRng,
  SHADE_CHARS,
} from './cinemaEngine3d.js';

const COLS = 152;
const ROWS = 76;
const TAU = Math.PI * 2;
const AXIAL_TILT = 0.466; // Saturn's iconic ~26.7° axial tilt

function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

/**
 * Gas giant atmospheric latitude color palette (equatorial cream, gold belts, amber bands, polar teal).
 */
function sampleSaturnBandColor(latNorm, lon, rng) {
  const absLat = Math.abs(latNorm); // 0 = equator, 1 = pole
  const stormRipple = Math.sin(lon * 3 + latNorm * 8) * 0.035;
  const l = Math.max(0, Math.min(1, absLat + stormRipple));

  let r;
  let g;
  let b;
  if (l < 0.16) {
    // Bright creamy-ivory equatorial zone
    r = 250;
    g = 228;
    b = 176;
  } else if (l < 0.34) {
    // Warm golden-ochre belt
    r = 232;
    g = 192;
    b = 122;
  } else if (l < 0.54) {
    // Rich caramel-amber band
    r = 206;
    g = 156;
    b = 96;
  } else if (l < 0.76) {
    // Pale butterscotch temperate zone
    r = 218;
    g = 186;
    b = 138;
  } else if (l < 0.89) {
    // Muted dusky bronze sub-polar belt
    r = 165;
    g = 152;
    b = 136;
  } else {
    // Cool steel-teal hexagonal polar cap
    r = 122;
    g = 158;
    b = 168;
  }

  const jitter = (rng() - 0.5) * 14;
  return [
    Math.max(0, Math.min(255, Math.round(r + jitter))),
    Math.max(0, Math.min(255, Math.round(g + jitter))),
    Math.max(0, Math.min(255, Math.round(b + jitter))),
  ];
}

function buildSaturnData() {
  const rng = createRng(20260601);

  // 1. Oblate Saturn Sphere (~3,200 points, equatorial R = 1.26, polar R = 1.13)
  const planetPts = [];
  const latSteps = 44;
  for (let iLat = 0; iLat <= latSteps; iLat++) {
    const phi = (iLat / latSteps) * Math.PI;
    const sp = Math.sin(phi);
    const cp = Math.cos(phi);
    const lonSteps = Math.max(10, Math.round(108 * sp));
    for (let iLon = 0; iLon < lonSteps; iLon++) {
      const th = (iLon / lonSteps) * TAU;
      const x = sp * Math.cos(th) * 1.26;
      const y = cp * 1.13;
      const z = sp * Math.sin(th) * 1.26;

      // Analytical normal for oblate spheroid
      const nx0 = (sp * Math.cos(th)) / 1.26;
      const ny0 = cp / 1.13;
      const nz0 = (sp * Math.sin(th)) / 1.26;
      const nLen = Math.hypot(nx0, ny0, nz0) || 1;
      const [r, g, b] = sampleSaturnBandColor(cp, th, rng);

      planetPts.push({
        x,
        y,
        z,
        nx: nx0 / nLen,
        ny: ny0 / nLen,
        nz: nz0 / nLen,
        r,
        g,
        b,
        isEq: Math.abs(cp) < 0.14,
      });
    }
  }

  // 2. Multi-Band Particle Ring System (~4,200 particles with Cassini Division gap 2.50..2.68)
  const ringPts = [];
  const totalRingParticles = 4200;
  for (let i = 0; i < totalRingParticles; i++) {
    // Pick ring zone: C (inner faint), B (dense bright gold), A (outer icy silver-cream)
    const pick = rng();
    let rad;
    let r;
    let g;
    let b;
    let isBright = false;

    if (pick < 0.14) {
      // Ring C: translucent dusty inner ring (1.56..1.88)
      rad = 1.56 + rng() * 0.32;
      r = 152;
      g = 142;
      b = 136;
    } else if (pick < 0.66) {
      // Ring B: dense, luminous golden-ivory main ring (1.88..2.50)
      rad = 1.88 + rng() * 0.62;
      const band = Math.sin((rad - 1.88) * 34) * 0.5 + 0.5;
      r = Math.round(228 + band * 24);
      g = Math.round(198 + band * 26);
      b = Math.round(145 + band * 34);
      isBright = band > 0.78;
    } else {
      // Ring A beyond Cassini Division (2.68..3.16)
      rad = 2.68 + rng() * 0.48;
      // Narrow Encke gap around 3.04
      if (Math.abs(rad - 3.04) < 0.018) rad += 0.036;
      const icy = (rad - 2.68) / 0.48;
      r = Math.round(196 + icy * 32);
      g = Math.round(205 + icy * 28);
      b = Math.round(222 + icy * 28);
      isBright = rng() > 0.88;
    }

    const angle0 = rng() * TAU;
    ringPts.push({
      rad,
      x0: Math.cos(angle0) * rad,
      z0: Math.sin(angle0) * rad,
      yJitter: (rng() - 0.5) * 0.035,
      r,
      g,
      b,
      isBright,
      ch: isBright ? '*' : rng() > 0.55 ? ':' : '.',
    });
  }

  // 3. Shared Sphere Point Template for Moons
  const moonTemplate = [];
  for (let iv = 0; iv <= 8; iv++) {
    const phi = (iv / 8) * Math.PI;
    const sp = Math.sin(phi);
    const cp = Math.cos(phi);
    const uSteps = Math.max(6, Math.round(16 * sp));
    for (let iu = 0; iu < uSteps; iu++) {
      const th = (iu / uSteps) * TAU;
      moonTemplate.push([sp * Math.cos(th), cp, sp * Math.sin(th)]);
    }
  }

  // 4. Deep-Space Starfield & Subtle Cosmic Nebula Dust
  const stars = Array.from({ length: 92 }, () => ({
    sx: Math.floor(rng() * COLS),
    sy: Math.floor(rng() * ROWS),
    phase: rng() * TAU,
    bright: rng() > 0.68,
    tint: rng(),
  }));

  const nebulaPts = Array.from({ length: 165 }, () => {
    const t = rng() * 2 - 1;
    return {
      sx: Math.round(COLS * (0.5 + t * 0.48) + (rng() - 0.5) * 28),
      sy: Math.round(ROWS * (0.5 - t * 0.32) + (rng() - 0.5) * 18),
      r: Math.round(58 + rng() * 48),
      g: Math.round(64 + rng() * 44),
      b: Math.round(135 + rng() * 75),
    };
  });

  return { planetPts, ringPts, moonTemplate, stars, nebulaPts };
}

const SATURN_DATA = buildSaturnData();

export function getSaturn3DPhase(timeNorm) {
  if (timeNorm < 0.22) {
    return {
      label: 'Phase 01 · Igniting the Gas Giant',
      labelTh: 'ระยะที่ 1 · ก่อตัวดาวเสาร์และแถบชั้นบรรยากาศ 3 มิติ',
    };
  }
  if (timeNorm < 0.5) {
    return {
      label: 'Phase 02 · Unfurling the Ring System',
      labelTh: 'ระยะที่ 2 · กางวงแหวนน้ำแข็งและช่องว่างแคสสินีรอบดาว',
    };
  }
  if (timeNorm < 0.72) {
    return {
      label: 'Phase 03 · Moons in Keplerian Orbit',
      labelTh: 'ระยะที่ 3 · ดวงจันทร์ไททันและเอนเซลาดัสโคจรรอบวงแหวน',
    };
  }
  return {
    label: 'Phase 04 · Deep Space Flyby & Passing Comet',
    labelTh: 'ระยะที่ 4 · ท่องอวกาศรอบดาวเสาร์พร้อมดาวหางพาดผ่าน',
  };
}

export function renderSaturn3DCinema(
  grid,
  timeNorm,
  { yawOffset = 0, pitchOffset = 0 } = {}
) {
  clearCinemaGrid(grid);

  const timeSec = timeNorm * 16;
  const yaw = timeNorm * TAU * 0.65 + 0.35 + yawOffset;
  const pitch = Math.max(
    -0.55,
    Math.min(0.85, 0.28 + Math.sin(timeNorm * TAU) * 0.1 + pitchOffset)
  );

  const proj = createProjector(grid, {
    yaw,
    pitch,
    camDist: 8.1,
    camY: 0.0,
    fov: 82,
    aspect: 0.55,
  });

  // 1. Deep-Space Nebula Dust & Twinkling Stars
  for (const nb of SATURN_DATA.nebulaPts) {
    proj.plotScreen(nb.sx, nb.sy, '.', nb.r, nb.g, nb.b, 0);
  }
  for (const st of SATURN_DATA.stars) {
    const tw = 0.45 + 0.55 * Math.sin(timeSec * 2.4 + st.phase);
    const val = Math.round((st.bright ? 220 : 140) * tw);
    const r = st.tint > 0.7 ? Math.min(255, val + 25) : val;
    const g = val;
    const b = st.tint < 0.35 ? Math.min(255, val + 35) : val;
    proj.plotScreen(st.sx, st.sy, tw > 0.86 && st.bright ? '+' : '.', r, g, b, tw > 0.86 ? 120 : 0);
  }

  // Growth reveals
  const planetReveal = smoothstep(0.0, 0.2, timeNorm);
  const ringReveal = smoothstep(0.2, 0.5, timeNorm);
  const moonReveal = smoothstep(0.46, 0.66, timeNorm);

  // Tilt rotation constants (around Z-axis)
  const cosT = Math.cos(AXIAL_TILT);
  const sinT = Math.sin(AXIAL_TILT);

  // Transform camera-space light direction (0.48, 0.68, -0.55) into world space for ring eclipse shadow
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);
  const lxC = 0.48;
  const lyC = 0.68;
  const lzC = -0.55;
  const lLen = Math.hypot(lxC, lyC, lzC) || 1;
  const uLx = lxC / lLen;
  const uLy = lyC / lLen;
  const uLz = lzC / lLen;
  const ly1 = uLy * cosP + uLz * sinP;
  const lz1 = -uLy * sinP + uLz * cosP;
  const lxW = uLx * cosY - lz1 * sinY;
  const lyW = ly1;
  const lzW = uLx * sinY + lz1 * cosY;

  // 2. Oblate Banded Saturn Sphere
  if (planetReveal > 0.02) {
    const spin = timeSec * 0.35;
    const cS = Math.cos(spin);
    const sS = Math.sin(spin);
    const scale = 0.28 + 0.72 * planetReveal;

    for (const p of SATURN_DATA.planetPts) {
      // Spin around planet local Y axis
      const sx = (p.x * cS + p.z * sS) * scale;
      const sy = p.y * scale;
      const sz = (-p.x * sS + p.z * cS) * scale;

      const snx = p.nx * cS + p.nz * sS;
      const sny = p.ny;
      const snz = -p.nx * sS + p.nz * cS;

      // Apply Saturn's axial tilt around Z
      const wx = sx * cosT - sy * sinT;
      const wy = sx * sinT + sy * cosT;
      const wz = sz;

      const wnx = snx * cosT - sny * sinT;
      const wny = snx * sinT + sny * cosT;
      const wnz = snz;

      proj.plotLit(wx, wy, wz, wnx, wny, wnz, p.r, p.g, p.b, {
        ramp: SHADE_CHARS,
        ambient: 0.2,
        specStrength: p.isEq ? 0.22 : 0.08,
        bloom: p.isEq ? 65 : 0,
      });
    }
  }

  // 3. Multi-Band Particle Ring System with Cassini Gap & Planetary Eclipse Shadow
  if (ringReveal > 0.01) {
    const maxRingR = 1.56 + ringReveal * (3.16 - 1.56);
    // Precompute ring zone rotation steps (3 Keplerian bands) to avoid 4,200 trig calls per frame
    const bandRot = [timeSec * 0.42, timeSec * 0.27, timeSec * 0.18];
    const bandCos = bandRot.map((a) => Math.cos(a));
    const bandSin = bandRot.map((a) => Math.sin(a));

    for (const rp of SATURN_DATA.ringPts) {
      if (rp.rad > maxRingR) continue;
      const bIdx = rp.rad < 1.88 ? 0 : rp.rad < 2.55 ? 1 : 2;
      const cB = bandCos[bIdx];
      const sB = bandSin[bIdx];
      const lx = rp.x0 * cB - rp.z0 * sB;
      const ly = rp.yJitter;
      const lz = rp.z0 * cB + rp.x0 * sB;

      // Apply Saturn's axial tilt
      const wx = lx * cosT - ly * sinT;
      const wy = lx * sinT + ly * cosT;
      const wz = lz;

      // Planetary shadow check: is ring point behind Saturn relative to key light?
      const dotL = wx * lxW + wy * lyW + wz * lzW;
      let shadowFactor = 1.0;
      if (dotL < 0) {
        const d2 = wx * wx + wy * wy + wz * wz - dotL * dotL;
        if (d2 < 1.24 * 1.24) {
          shadowFactor = 0.24;
        } else if (d2 < 1.32 * 1.32) {
          shadowFactor = 0.58; // soft penumbra edge
        }
      }

      const rr = Math.round(rp.r * shadowFactor);
      const rg = Math.round(rp.g * shadowFactor);
      const rb = Math.round(rp.b * shadowFactor);
      const bloom = shadowFactor > 0.8 && rp.isBright ? 155 : shadowFactor > 0.8 ? 45 : 0;

      proj.plotEmissive(wx, wy, wz, rp.ch, rr, rg, rb, bloom, 0.001);
    }
  }

  // 4. Three Orbiting Moons (Enceladus, Tethys, Titan)
  if (moonReveal > 0.02) {
    const moons = [
      { rad: 2.15, size: 0.11, speed: 0.95, phase: 0.6, col: [215, 245, 255], bloom: 175 }, // Icy Enceladus
      { rad: 3.35, size: 0.13, speed: 0.62, phase: 2.8, col: [210, 218, 228], bloom: 80 },  // Silver Tethys
      { rad: 3.76, size: 0.22, speed: 0.44, phase: 4.5, col: [252, 182, 76], bloom: 145 },  // Golden Titan
    ];

    for (const m of moons) {
      const a = m.phase + timeSec * m.speed;
      const lx = Math.cos(a) * m.rad;
      const lz = Math.sin(a) * m.rad;
      const wx = lx * cosT;
      const wy = lx * sinT;
      const wz = lz;
      const s = m.size * moonReveal;

      for (const n of SATURN_DATA.moonTemplate) {
        proj.plotLit(
          wx + n[0] * s,
          wy + n[1] * s,
          wz + n[2] * s,
          n[0],
          n[1],
          n[2],
          m.col[0],
          m.col[1],
          m.col[2],
          {
            ramp: SHADE_CHARS,
            ambient: 0.24,
            specStrength: 0.45,
            bloom: m.bloom,
          }
        );
      }
    }
  }

  // 5. Glowing Icy Shooting Comet streaking across deep background space (Phase 04)
  if (timeNorm >= 0.64 && timeNorm <= 0.92) {
    const cu = (timeNorm - 0.64) / 0.28;
    const cx = -4.2 + cu * 8.4;
    const cy = 2.45 - cu * 1.35;
    const cz = 3.2;

    // Luminous comet nucleus
    proj.plotEmissive(cx, cy, cz, '@', 235, 252, 255, 255, 0.006);
    proj.plotEmissive(cx + 0.08, cy, cz, '*', 165, 240, 255, 240, 0.006);

    // Tapered cyan-white stardust tail
    for (let t = 1; t <= 22; t++) {
      const fade = 1 - t / 23;
      const tx = cx - t * 0.14;
      const ty = cy + t * 0.022 + Math.sin(timeSec * 5 + t) * 0.025;
      const ch = t < 5 ? '=' : t < 12 ? '-' : '.';
      proj.plotEmissive(
        tx,
        ty,
        cz,
        ch,
        Math.round(150 * fade),
        Math.round(235 * fade),
        Math.round(255 * fade),
        Math.round(215 * fade),
        0.005
      );
    }
  }
}

export const saturn3DArtwork = {
  id: 'saturn-3d',
  number: '05',
  is3D: true,
  isCinema3D: true,
  title: 'Saturn & Rings 3D',
  titleTh: 'ดาวเสาร์และวงแหวน 3 มิติ (Cinema HD)',
  subtitle: 'Oblate Gas Giant · Cassini Rings · Eclipse Shadow & Moons',
  category: '3D Space',
  tags: ['3d-hd', 'bloom', 'space', 'interactive'],
  description:
    'ดาวเสาร์ 3 มิติความละเอียดสูง 152×76 พร้อมแถบชั้นบรรยากาศ วงแหวนน้ำแข็งนับพันอนุภาคและช่องว่างแคสสินี เงาดาวพาดบนวงแหวน ดวงจันทร์ไททัน-เอนเซลาดัสโคจรรอบ และดาวหางพาดผ่าน (ลากเมาส์หมุนมุมกล้องได้)',
  accentColor: '#fbbf24',
  secondaryColor: '#38bdf8',
  canvas: { cols: COLS, rows: ROWS },
  durationSec: 16,
  previewTimeNorm: 0.72,
  getPhaseInfo: getSaturn3DPhase,
  renderToGrid: renderSaturn3DCinema,
  frames: Array.from({ length: 60 }, (_, idx) => getSaturn3DPhase(idx / 59)),
};
