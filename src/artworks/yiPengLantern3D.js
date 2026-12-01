import {
  clearCinemaGrid,
  createProjector,
  createRng,
  SHADE_CHARS,
} from './cinemaEngine3d.js';

const COLS = 152;
const ROWS = 76;
const TAU = Math.PI * 2;
const FLOOR_Y = -2.35;

function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

/**
 * Thai Khom Loy (sky lantern) radial profile for normalized height h in [-1, +1].
 */
function lanternProfile(h) {
  if (h < -0.5) {
    // Tapered bottom neck to bamboo flame ring
    const u = (h + 1) / 0.5;
    return 0.34 + 0.36 * smoothstep(0, 1, u);
  }
  if (h < 0.55) {
    // Plump rounded paper belly
    const u = (h + 0.5) / 1.05;
    return 0.7 + Math.sin(u * Math.PI) * 0.14;
  }
  // Smooth domed crown
  const u = (h - 0.55) / 0.45;
  return 0.7 * Math.cos(u * Math.PI * 0.44);
}

function buildYiPengData() {
  const rng = createRng(20261115);

  // 1. Detailed Hero 3D Khom Loy Surface Mesh (~3,000 points)
  const heroPts = [];
  const hSteps = 44;
  for (let ih = 0; ih <= hSteps; ih++) {
    const h = -1 + (ih / hSteps) * 2; // -1 (bottom ring) -> +1 (dome top)
    const r = lanternProfile(h);
    const aSteps = Math.max(12, Math.round(74 * r));
    const dh = 0.04;
    const dr = (lanternProfile(Math.min(1, h + dh)) - lanternProfile(Math.max(-1, h - dh))) / (2 * dh);

    for (let ia = 0; ia < aSteps; ia++) {
      const a = (ia / aSteps) * TAU;
      const nx0 = Math.cos(a);
      const nz0 = Math.sin(a);
      const nLen = Math.hypot(nx0, -dr, nz0) || 1;

      // 8 vertical bamboo ribs + subtle top/bottom seam rings
      const ribDist = Math.abs(((a * 8) / TAU) - Math.round((a * 8) / TAU));
      const isRib = ribDist < 0.065 || ih === 0 || ih === 11 || ih === 34;

      heroPts.push({
        lx: nx0 * r,
        ly: h * 0.94,
        lz: nz0 * r,
        nx: nx0 / nLen,
        ny: -dr / nLen,
        nz: nz0 / nLen,
        h, // -1..+1 used for warm bottom-up inner candle gradient
        isRib,
      });
    }
  }

  // 2. Compact 3D Mini-Lantern Template for the Fleet of 24 Sky Lanterns
  const miniTemplate = [];
  for (let ih = 0; ih <= 8; ih++) {
    const h = -1 + (ih / 8) * 2;
    const r = lanternProfile(h);
    const aSteps = ih === 8 ? 6 : 12;
    for (let ia = 0; ia < aSteps; ia++) {
      const a = (ia / aSteps) * TAU;
      miniTemplate.push({
        lx: Math.cos(a) * r,
        ly: h * 0.92,
        lz: Math.sin(a) * r,
        h,
      });
    }
  }

  // 3. Fleet of 24 Ascending Sky Lanterns in 360° 3D Space
  const skyLanterns = Array.from({ length: 24 }, (_, i) => {
    const angle = (i / 24) * TAU + (rng() - 0.5) * 0.25;
    const ring = i % 3;
    return {
      angle,
      radius: 1.55 + ring * 0.92 + rng() * 0.38,
      scale: 0.44 - ring * 0.08 + rng() * 0.06,
      ySeed: rng() * 6.2,
      speed: 0.22 + rng() * 0.14,
      swayPhase: rng() * TAU,
      releaseAt: 0.18 + (i % 6) * 0.065,
      flickerPhase: rng() * TAU,
    };
  });

  // 4. Shimmering Lanna River Surface Points (FLOOR_Y = -2.35)
  const waterPts = [];
  for (let iz = -14; iz <= 14; iz++) {
    const z = iz * 0.26;
    for (let ix = -22; ix <= 22; ix++) {
      const x = ix * 0.19;
      const dist = Math.hypot(x, z);
      if (dist > 4.1) continue;
      waterPts.push({
        x,
        y: FLOOR_Y,
        z,
        fade: Math.max(0.18, 1 - dist / 4.2),
        wavePhase: x * 1.4 + z * 1.9,
      });
    }
  }

  // 5. Five Floating 3D Lotus Krathongs on the River Surface
  const krathongs = Array.from({ length: 5 }, (_, i) => ({
    angle: (i / 5) * TAU + 0.4,
    radius: 1.25 + (i % 2) * 0.85,
    driftSpeed: 0.09 + (i % 3) * 0.02,
    phase: rng() * TAU,
  }));

  // 6. Rising Golden Ember Sparks & Starry Lanna Night Sky
  const embers = Array.from({ length: 48 }, () => ({
    angle: rng() * TAU,
    radius: 0.35 + rng() * 2.8,
    ySeed: rng() * 5.6,
    speed: 0.36 + rng() * 0.34,
    phase: rng() * TAU,
  }));

  const skyStars = Array.from({ length: 74 }, () => ({
    sx: Math.floor(rng() * COLS),
    sy: Math.floor(rng() * (ROWS * 0.72)),
    phase: rng() * TAU,
    bright: rng() > 0.7,
  }));

  // Crescent moon point template
  const moonPts = [];
  for (let iy = -6; iy <= 6; iy++) {
    for (let ix = -6; ix <= 6; ix++) {
      const dMain = Math.hypot(ix, iy);
      const dCut = Math.hypot(ix - 2.6, iy - 1.2);
      if (dMain <= 5.4 && dCut >= 4.4) {
        moonPts.push([ix * 0.075, iy * 0.075]);
      }
    }
  }

  return {
    heroPts,
    miniTemplate,
    skyLanterns,
    waterPts,
    krathongs,
    embers,
    skyStars,
    moonPts,
  };
}

const YIPENG_DATA = buildYiPengData();

export function getYiPeng3DPhase(timeNorm) {
  if (timeNorm < 0.24) {
    return {
      label: 'Phase 01 · Igniting the Khom Loy & Floating Krathongs',
      labelTh: 'ระยะที่ 1 · จุดไฟโคมลอยเอกและลอยกระทงบนผิวน้ำ',
    };
  }
  if (timeNorm < 0.52) {
    return {
      label: 'Phase 02 · Releasing Into the Night Breeze',
      labelTh: 'ระยะที่ 2 · ปล่อยโคมลอยเอกลอยทะยานขึ้นสู่ฟากฟ้า',
    };
  }
  if (timeNorm < 0.78) {
    return {
      label: 'Phase 03 · Sea of Golden Lanterns Ascending',
      labelTh: 'ระยะที่ 3 · ทะเลโคมลอยนับสิบดวงลอยสว่างทั่วท้องฟ้า',
    };
  }
  return {
    label: 'Phase 04 · 360° Lanna Starlight Panorama',
    labelTh: 'ระยะที่ 4 · ชมวิวยี่เป็ง 3 มิติหมุนรอบทิศใต้แสงจันทร์',
  };
}

export function renderYiPeng3DCinema(
  grid,
  timeNorm,
  { yawOffset = 0, pitchOffset = 0 } = {}
) {
  clearCinemaGrid(grid);

  const timeSec = timeNorm * 16;
  const baseYaw = timeNorm * TAU * 0.55;
  const yaw = baseYaw + yawOffset;
  const pitch = Math.max(-0.35, Math.min(0.7, 0.08 + pitchOffset));

  const proj = createProjector(grid, {
    yaw,
    pitch,
    camDist: 8.2,
    camY: 0.12,
    fov: 84,
    aspect: 0.55,
  });

  // 1. Starry Lanna Night Sky Backdrop
  for (const st of YIPENG_DATA.skyStars) {
    const tw = 0.45 + 0.55 * Math.sin(timeSec * 2.5 + st.phase);
    const val = Math.round((st.bright ? 205 : 130) * tw);
    proj.plotScreen(st.sx, st.sy, tw > 0.86 && st.bright ? '+' : '.', val, val + 10, Math.min(255, val + 25), tw > 0.86 ? 95 : 0);
  }

  // Hero Khom Loy altitude & ignition glow
  const igniteGlow = 0.45 + 0.55 * smoothstep(0.0, 0.22, timeNorm);
  const heroLift = smoothstep(0.18, 0.58, timeNorm);
  const heroX = Math.sin(timeSec * 0.85) * 0.16 * heroLift;
  const heroY = -1.1 + heroLift * 1.55 + Math.sin(timeSec * 1.4) * 0.08;
  const heroZ = Math.cos(timeSec * 0.7) * 0.12 * heroLift;
  const flicker = 0.88 + 0.12 * Math.sin(timeSec * 9.5);

  // 2. Shimmering Midnight River Plane with Dynamic Golden Reflections
  for (const wp of YIPENG_DATA.waterPts) {
    const ripple = Math.sin(wp.wavePhase - timeSec * 2.6);
    const distToHero = Math.hypot(wp.x - heroX, wp.z - heroZ);
    const heroReflect = Math.max(0, 1 - distToHero / 2.2) * (0.65 - heroLift * 0.35) * igniteGlow;

    const r = Math.min(255, Math.round((26 + ripple * 8) * wp.fade + heroReflect * 225));
    const g = Math.min(255, Math.round((56 + ripple * 12) * wp.fade + heroReflect * 145));
    const b = Math.min(255, Math.round((98 + ripple * 18) * wp.fade + heroReflect * 30));
    const ch = ripple > 0.35 ? 126 : ripple > -0.2 ? 45 : 61; // '~', '-', '='

    proj.plotLit(wp.x, wp.y, wp.z, 0, 1, 0, r, g, b, {
      charCode: ch,
      ambient: 0.75,
      bloom: heroReflect > 0.2 ? Math.round(heroReflect * 160) : 0,
    });
  }

  // 3. Five Floating 3D Lotus Krathongs on the River Surface
  for (const kr of YIPENG_DATA.krathongs) {
    const a = kr.angle + timeSec * kr.driftSpeed;
    const kx = Math.cos(a) * kr.radius;
    const kz = Math.sin(a) * kr.radius;
    const ky = FLOOR_Y + 0.06 + Math.sin(timeSec * 2.2 + kr.phase) * 0.025;

    // Green banana-leaf base ring + pink lotus petals
    for (let p = 0; p < 8; p++) {
      const pa = (p / 8) * TAU + kr.phase;
      proj.plotEmissive(kx + Math.cos(pa) * 0.16, ky, kz + Math.sin(pa) * 0.16, '=', 38, 178, 82, 30, 0.002);
      proj.plotEmissive(kx + Math.cos(pa + 0.2) * 0.1, ky + 0.05, kz + Math.sin(pa + 0.2) * 0.1, '*', 248, 128, 188, 125, 0.003);
    }

    // Flickering golden candle flame at Krathong center + warm water spill
    const cPulse = 0.85 + 0.15 * Math.sin(timeSec * 11 + kr.phase);
    proj.plotEmissive(kx, ky + 0.11, kz, '*', 255, Math.round(235 * cPulse), 120, 245, 0.005);
    proj.addLightSpill(kx, ky, kz, 255, 195, 75, 2, 0.32 * cPulse);
  }

  // 4. Hero 3D Khom Loy (Warm Translucent Paper Lantern + Bamboo Ribs + Inner Flame)
  const heroSpin = timeSec * 0.22;
  const cH = Math.cos(heroSpin);
  const sH = Math.sin(heroSpin);
  const heroScale = 0.92;

  for (const pt of YIPENG_DATA.heroPts) {
    const rx = pt.lx * cH + pt.lz * sH;
    const rz = -pt.lx * sH + pt.lz * cH;
    const rnx = pt.nx * cH + pt.nz * sH;
    const rnz = -pt.nx * sH + pt.nz * cH;

    const wx = heroX + rx * heroScale;
    const wy = heroY + pt.ly * heroScale;
    const wz = heroZ + rz * heroScale;

    if (pt.isRib) {
      proj.plotLit(wx, wy, wz, rnx, pt.ny, rnz, 125, 58, 22, {
        ramp: SHADE_CHARS,
        ambient: 0.35,
      });
    } else {
      // Warm incandescent inner-glow gradient: blazing white-gold near flame -> rich saffron-amber -> deep tangerine crown
      const heat = smoothstep(1.0, -0.85, pt.h) * igniteGlow * flicker;
      const r = Math.min(255, Math.round(215 + heat * 40));
      const g = Math.min(255, Math.round(88 + heat * 145));
      const b = Math.min(255, Math.round(22 + Math.pow(heat, 1.8) * 115));
      const bloom = Math.round(85 + heat * 165);

      proj.plotLit(wx, wy, wz, rnx, pt.ny, rnz, r, g, b, {
        ramp: SHADE_CHARS,
        ambient: 0.45 + heat * 0.45,
        bloom,
      });
    }
  }

  // Blazing inner candle flame at bottom opening of Hero Khom Loy
  const flameY = heroY - 0.72 * heroScale;
  proj.plotEmissive(heroX, flameY, heroZ, '@', 255, 252, 210, 255, 0.006);
  proj.plotEmissive(heroX, flameY + 0.09, heroZ, '*', 255, 232, 128, 255, 0.006);
  proj.plotEmissive(heroX - 0.06, flameY + 0.03, heroZ, '+', 255, 205, 85, 230, 0.005);
  proj.plotEmissive(heroX + 0.06, flameY + 0.03, heroZ, '+', 255, 205, 85, 230, 0.005);

  // 5. Sea of 24 Ascending 3D Sky Lanterns across Full 360° Space
  for (const sl of YIPENG_DATA.skyLanterns) {
    const release = smoothstep(sl.releaseAt, sl.releaseAt + 0.18, timeNorm);
    if (release <= 0.02) continue;

    const riseY = -1.6 + ((sl.ySeed + timeSec * sl.speed * 1.45) % 5.4);
    const swayA = sl.angle + Math.sin(timeSec * 0.9 + sl.swayPhase) * 0.08;
    const lx = Math.cos(swayA) * sl.radius;
    const lz = Math.sin(swayA) * sl.radius;
    const flick = 0.85 + 0.15 * Math.sin(timeSec * 7 + sl.flickerPhase);
    const sc = sl.scale * release;

    // Subtle fade out near very top edge
    const edgeFade = riseY > 3.1 ? Math.max(0, 1 - (riseY - 3.1) / 0.7) : 1;
    if (edgeFade <= 0.05) continue;

    for (const mp of YIPENG_DATA.miniTemplate) {
      const heat = smoothstep(1.0, -0.9, mp.h) * flick * edgeFade;
      const r = Math.round((210 + heat * 45) * edgeFade);
      const g = Math.round((95 + heat * 135) * edgeFade);
      const b = Math.round((24 + heat * 90) * edgeFade);
      const ch = mp.h < -0.35 ? '@' : mp.h < 0.35 ? '#' : '+';
      proj.plotEmissive(
        lx + mp.lx * sc,
        riseY + mp.ly * sc,
        lz + mp.lz * sc,
        ch,
        r,
        g,
        b,
        Math.round((130 + heat * 120) * edgeFade),
        0.002
      );
    }
  }

  // 6. Rising Golden Ember Sparks drifting upward
  for (const em of YIPENG_DATA.embers) {
    const y = FLOOR_Y + 0.2 + ((em.ySeed + timeSec * em.speed) % 5.2);
    const a = em.angle + Math.sin(timeSec * 1.4 + em.phase) * 0.14;
    const r = em.radius + Math.cos(timeSec * 1.1 + em.phase) * 0.12;
    const flick = 0.55 + 0.45 * Math.sin(timeSec * 8 + em.phase);
    proj.plotEmissive(
      Math.cos(a) * r,
      y,
      Math.sin(a) * r,
      flick > 0.82 ? '*' : '.',
      Math.round(255 * flick),
      Math.round(205 * flick),
      Math.round(85 * flick),
      Math.round(215 * flick),
      0.003
    );
  }

  // 7. Crescent Moon framed in upper-left sky (counter-rotated by -baseYaw)
  const moonLocalX = -3.45;
  const moonLocalY = 2.65;
  const moonLocalZ = 1.6;
  const cNeg = Math.cos(baseYaw);
  const sNeg = Math.sin(baseYaw);
  const moonX = moonLocalX * cNeg - moonLocalZ * sNeg;
  const moonZ = moonLocalX * sNeg + moonLocalZ * cNeg;

  for (const [mx, my] of YIPENG_DATA.moonPts) {
    // Orient crescent tangentially in screen plane
    const wx = moonX + mx * cNeg;
    const wz = moonZ + mx * sNeg;
    proj.plotEmissive(wx, moonLocalY + my, wz, '*', 255, 244, 178, 225, 0.003);
  }
}

export const yiPengLantern3DArtwork = {
  id: 'yi-peng-3d',
  number: '06',
  is3D: true,
  isCinema3D: true,
  title: 'Yi Peng Lantern Night 3D',
  titleTh: 'โคมลอยยี่เป็ง 3 มิติ (Cinema HD)',
  subtitle: 'Glowing Khom Loy · Floating Krathongs · River Reflections',
  category: '3D Festival',
  tags: ['3d-hd', 'bloom', 'lanterns', 'interactive'],
  description:
    'คืนวันยี่เป็ง 3 มิติความละเอียดสูง 152×76 พร้อมโคมลอยเอกเรืองแสงโครงไม้ไผ่ ทะเลโคมลอย 24 ดวงลอยขึ้นสู่ฟ้า กระทงดอกบัวจุดเทียนบนผิวน้ำสะท้อนแสง และพระจันทร์เสี้ยว (ลากเมาส์หมุนมุมกล้องได้)',
  accentColor: '#fb923c',
  secondaryColor: '#fde047',
  canvas: { cols: COLS, rows: ROWS },
  durationSec: 16,
  previewTimeNorm: 0.74,
  getPhaseInfo: getYiPeng3DPhase,
  renderToGrid: renderYiPeng3DCinema,
  frames: Array.from({ length: 60 }, (_, idx) => getYiPeng3DPhase(idx / 59)),
};
