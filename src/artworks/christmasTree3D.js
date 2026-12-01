import {
  clearCinemaGrid,
  createProjector,
  createRng,
  FOLIAGE_CHARS,
  GIFT_CHARS,
  SHADE_CHARS,
} from './cinemaEngine3d.js';

const COLS = 152;
const ROWS = 76;
const TAU = Math.PI * 2;

const TREE_Y0 = -1.55; // base of lowest boughs
const TREE_Y1 = 2.28;  // apex beneath star
const FLOOR_Y = -2.28;

function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

/**
 * Natural scalloped spruce envelope radius at height y.
 */
function treeEnvelope(y) {
  const h = (TREE_Y1 - y) / (TREE_Y1 - TREE_Y0); // 0 at top -> 1 at bottom
  if (h <= 0) return 0.04;
  if (h > 1.05) return 0;
  // Slight organic tier undulations like real spruce whorls
  const tierWave = 1 + 0.095 * Math.sin(h * Math.PI * 11);
  return (0.08 + Math.pow(h, 0.92) * 2.08) * tierWave;
}

/**
 * Pre-generate all static 3D point clouds once at module load for locked 60fps playback.
 */
function buildStaticSceneData() {
  const rng = createRng(20251225);

  // 1. Fluffy 3D Layered Pine Foliage (~10,500 points along organic drooping boughs)
  const foliagePts = [];
  const whorls = 12;
  for (let w = 0; w < whorls; w++) {
    const wh = (w + 0.35) / whorls; // 0 = top -> 1 = bottom
    const yBase = TREE_Y1 - wh * (TREE_Y1 - TREE_Y0);
    const maxR = treeEnvelope(yBase);
    const branchesInWhorl = Math.max(5, Math.round(5 + wh * 11));
    const whorlPhase = w * 1.17;

    for (let b = 0; b < branchesInWhorl; b++) {
      const bAngle = whorlPhase + (b / branchesInWhorl) * TAU + (rng() - 0.5) * 0.22;
      const bLen = maxR * (0.86 + rng() * 0.24);
      const droop = 0.14 + wh * 0.26;
      const steps = Math.max(8, Math.round(bLen * 11));

      for (let s = 0; s <= steps; s++) {
        const u = s / steps; // 0 at trunk -> 1 at tip
        const r = u * bLen;
        const yCenter = yBase - droop * u * u;
        const puff = (0.14 + 0.18 * (1 - u * 0.35)) * (0.55 + wh * 0.55);

        // Cluster needles around this branch spine point
        const cluster = s === steps ? 5 : 4;
        for (let k = 0; k < cluster; k++) {
          const da = (rng() - 0.5) * 0.32;
          const dr = (rng() - 0.5) * puff;
          const dy = (rng() - 0.5) * puff * 0.85;
          const a = bAngle + da;
          const rr = Math.max(0.03, r + dr);
          const px = Math.cos(a) * rr;
          const pz = Math.sin(a) * rr;
          const py = yCenter + dy;

          // Outward + upward normal for crisp 3D branch shading
          const nLen = Math.hypot(px, pz) || 1;
          const nx = (px / nLen) * 0.82;
          const nz = (pz / nLen) * 0.82;
          const ny = 0.48 + (dy / (puff + 0.01)) * 0.3;

          // Subtle natural spruce color variation (deeper inside, brighter emerald at tips)
          const tipBoost = u * 0.55 + (rng() - 0.5) * 0.22;
          const colR = Math.round(16 + tipBoost * 36);
          const colG = Math.round(74 + tipBoost * 112);
          const colB = Math.round(28 + tipBoost * 38);

          foliagePts.push({
            x: px,
            y: py,
            z: pz,
            nx,
            ny,
            nz,
            r: colR,
            g: colG,
            b: colB,
            hNorm: 1 - wh, // 0 = bottom, 1 = top (for growth reveal)
          });
        }
      }
    }
  }

  // 2. Tree Trunk cylinder (visible subtly beneath lowest boughs)
  const trunkPts = [];
  for (let iy = 0; iy <= 14; iy++) {
    const y = FLOOR_Y + (iy / 14) * (TREE_Y0 + 0.35 - FLOOR_Y);
    for (let ia = 0; ia < 24; ia++) {
      const a = (ia / 24) * TAU;
      const rad = 0.26;
      trunkPts.push({
        x: Math.cos(a) * rad,
        y,
        z: Math.sin(a) * rad,
        nx: Math.cos(a),
        ny: 0.1,
        nz: Math.sin(a),
      });
    }
  }

  // 3. Large Glossy 3D Baubles (Ruby Red + Warm Gold spheres) & Fairy Light Bulbs
  const baubles = [];
  const baubleCount = 26;
  for (let i = 0; i < baubleCount; i++) {
    const frac = (i + 0.45) / baubleCount; // 0 = bottom, 1 = upper
    const y = TREE_Y0 + 0.18 + frac * (TREE_Y1 - TREE_Y0 - 0.55);
    const angle = i * 2.3999632 + 0.45;
    const r = treeEnvelope(y) * 0.96 + 0.06;
    const isRed = i % 3 !== 0; // Majority rich crimson red like the reference, accented with luminous gold
    baubles.push({
      cx: Math.cos(angle) * r,
      cy: y,
      cz: Math.sin(angle) * r,
      radius: isRed ? 0.21 + (1 - frac) * 0.05 : 0.17 + (1 - frac) * 0.04,
      isRed,
      phase: i * 0.85,
      revealAt: 0.16 + (1 - frac) * 0.16,
    });
  }

  // Precompute sphere point template for glossy baubles
  const sphereTemplate = [];
  const vSteps = 9;
  for (let iv = 0; iv <= vSteps; iv++) {
    const phi = (iv / vSteps) * Math.PI;
    const sp = Math.sin(phi);
    const cp = Math.cos(phi);
    const uSteps = Math.max(6, Math.round(16 * sp));
    for (let iu = 0; iu < uSteps; iu++) {
      const th = (iu / uSteps) * TAU;
      sphereTemplate.push([sp * Math.cos(th), cp, sp * Math.sin(th)]);
    }
  }

  // 4. Embedded Twinkling Warm Golden Fairy Light Clusters nestled across the boughs
  const fairyLights = [];
  for (let i = 0; i < 68; i++) {
    const frac = rng();
    const y = TREE_Y0 + 0.1 + frac * (TREE_Y1 - TREE_Y0 - 0.18);
    const a = rng() * TAU;
    const r = treeEnvelope(y) * (0.85 + rng() * 0.18);
    fairyLights.push({
      x: Math.cos(a) * r,
      y,
      z: Math.sin(a) * r,
      phase: rng() * TAU,
      speed: 2.2 + rng() * 2.6,
      warm: rng() > 0.25,
    });
  }

  // 5. Detailed 3D Gift Boxes with Ribbon & Bows surrounding the tree base
  const giftSpecs = [
    // Front-center emerald green box with crimson red ribbon
    { a: 0.05, dist: 1.55, sx: 0.82, sy: 0.72, sz: 0.78, rot: 0.15, box: [28, 178, 72], rib: [245, 38, 46] },
    // Front-right large royal blue box with crisp silver-white ribbon
    { a: 1.25, dist: 1.72, sx: 0.88, sy: 0.86, sz: 0.84, rot: 0.42, box: [38, 112, 255], rib: [238, 245, 255] },
    // Front-left warm golden box with crimson red ribbon
    { a: -1.15, dist: 1.66, sx: 0.78, sy: 0.76, sz: 0.76, rot: -0.3, box: [252, 192, 42], rib: [242, 36, 44] },
    // Back-left silver-white box with ruby red ribbon
    { a: -2.35, dist: 1.7, sx: 0.84, sy: 0.7, sz: 0.8, rot: 0.65, box: [220, 228, 242], rib: [236, 38, 46] },
    // Back-right crimson box with golden ribbon
    { a: 2.42, dist: 1.68, sx: 0.82, sy: 0.74, sz: 0.78, rot: -0.5, box: [224, 34, 42], rib: [255, 212, 64] },
  ];

  const giftPts = [];
  for (let gIdx = 0; gIdx < giftSpecs.length; gIdx++) {
    const g = giftSpecs[gIdx];
    const cx = Math.cos(g.a) * g.dist;
    const cz = Math.sin(g.a) * g.dist;
    const cy = FLOOR_Y + g.sy * 0.5;
    const cR = Math.cos(g.rot);
    const sR = Math.sin(g.rot);
    const hx = g.sx * 0.5;
    const hy = g.sy * 0.5;
    const hz = g.sz * 0.5;

    const toWorld = (lx, ly, lz) => [cx + lx * cR + lz * sR, cy + ly, cz - lx * sR + lz * cR];
    const toNorm = (nx, ny, nz) => [nx * cR + nz * sR, ny, -nx * sR + nz * cR];

    const faces = [
      { n: [0, 1, 0], map: (u, v) => [u * hx, hy, v * hz], rib: (u, v) => Math.abs(u) < 0.2 || Math.abs(v) < 0.2 },
      { n: [0, 0, 1], map: (u, v) => [u * hx, v * hy, hz], rib: (u) => Math.abs(u) < 0.2 },
      { n: [0, 0, -1], map: (u, v) => [u * hx, v * hy, -hz], rib: (u) => Math.abs(u) < 0.2 },
      { n: [1, 0, 0], map: (u, v) => [hx, v * hy, u * hz], rib: (u) => Math.abs(u) < 0.2 },
      { n: [-1, 0, 0], map: (u, v) => [-hx, v * hy, u * hz], rib: (u) => Math.abs(u) < 0.2 },
    ];

    const steps = 11;
    for (const face of faces) {
      const [fnx, fny, fnz] = toNorm(...face.n);
      for (let iu = 0; iu <= steps; iu++) {
        const u = (iu / steps) * 2 - 1;
        for (let iv = 0; iv <= steps; iv++) {
          const v = (iv / steps) * 2 - 1;
          const [px, py, pz] = toWorld(...face.map(u, v));
          const isRib = face.rib(u, v);
          const col = isRib ? g.rib : g.box;
          giftPts.push({
            x: px,
            y: py,
            z: pz,
            nx: fnx,
            ny: fny,
            nz: fnz,
            r: col[0],
            g: col[1],
            b: col[2],
            isRib,
            giftIdx: gIdx,
          });
        }
      }
    }

    // Sculpted Ribbon Bow Loops on top of each gift
    for (let k = 0; k < 22; k++) {
      const th = (k / 22) * TAU;
      const bowX = Math.cos(th) * hx * 0.52;
      const bowY = hy + 0.06 + Math.abs(Math.sin(th * 2)) * 0.14;
      const bowZ = Math.sin(th) * hz * 0.22;
      const [px, py, pz] = toWorld(bowX, bowY, bowZ);
      giftPts.push({
        x: px,
        y: py,
        z: pz,
        nx: 0,
        ny: 1,
        nz: 0,
        r: g.rib[0],
        g: g.rib[1],
        b: g.rib[2],
        isRib: true,
        giftIdx: gIdx,
      });
    }
  }

  // 6. 5-Pointed Volumetric Faceted 3D Star Template
  const starPts = [];
  const spikes = 5;
  const starRing = [];
  for (let i = 0; i < spikes * 2; i++) {
    const a = (i / (spikes * 2)) * TAU + Math.PI / 2;
    const r = i % 2 === 0 ? 0.56 : 0.23;
    starRing.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  for (const side of [1, -1]) {
    const apexZ = side * 0.18;
    for (let i = 0; i < starRing.length; i++) {
      const a = starRing[i];
      const b = starRing[(i + 1) % starRing.length];
      const triSteps = 7;
      for (let u = 0; u <= triSteps; u++) {
        for (let v = 0; v <= triSteps - u; v++) {
          const fu = u / triSteps;
          const fv = v / triSteps;
          const fw = 1 - fu - fv;
          starPts.push({
            lx: a[0] * fu + b[0] * fv,
            ly: a[1] * fu + b[1] * fv,
            lz: apexZ * fw,
            core: fw,
          });
        }
      }
    }
  }

  // 7. Subtle Reflective Ground Grid Lines (warm horizontal reflection scanlines beneath gifts)
  const floorPts = [];
  for (let iz = -12; iz <= 12; iz++) {
    const z = iz * 0.25;
    for (let ix = -20; ix <= 20; ix++) {
      const x = ix * 0.18;
      const dist = Math.hypot(x, z);
      if (dist > 3.55) continue;
      const fade = Math.max(0.18, 1 - dist / 3.6);
      floorPts.push({ x, y: FLOOR_Y - 0.02, z, fade });
    }
  }

  // 8. Starry Midnight Sky & 3D Drifting Snowflakes
  const skyStars = Array.from({ length: 68 }, () => ({
    sx: Math.floor(rng() * COLS),
    sy: Math.floor(rng() * (ROWS * 0.85)),
    phase: rng() * TAU,
    bright: rng() > 0.6,
  }));

  const snowFlakes = Array.from({ length: 75 }, () => ({
    angle: rng() * TAU,
    radius: 1.6 + rng() * 2.8,
    ySeed: rng() * 5.6,
    speed: 0.45 + rng() * 0.55,
    swirl: (rng() - 0.5) * 0.35,
    big: rng() > 0.65,
  }));

  return {
    foliagePts,
    trunkPts,
    baubles,
    sphereTemplate,
    fairyLights,
    giftPts,
    starPts,
    floorPts,
    skyStars,
    snowFlakes,
  };
}

const SCENE_DATA = buildStaticSceneData();

/**
 * Draw Flying Santa's Sleigh & Two Glowing Golden Reindeer in 3D orbit around the upper tree!
 */
function drawSantaSleigh3D(proj, orbitAngle, timeSec) {
  const orbitR = 2.58;
  const baseY = 1.15 + Math.sin(timeSec * 2.0) * 0.16;

  // Tangent direction along circular orbit
  const cx = Math.cos(orbitAngle) * orbitR;
  const cz = Math.sin(orbitAngle) * orbitR;
  const tx = -Math.sin(orbitAngle); // forward tangent
  const tz = Math.cos(orbitAngle);
  const rx = Math.cos(orbitAngle);  // outward radial
  const rz = Math.sin(orbitAngle);

  const place = (fwd, up, side, ch, r, g, b, bloom = 225) => {
    const wx = cx + tx * fwd * 1.28 + rx * side * 1.25;
    const wy = baseY + up * 1.25;
    const wz = cz + tz * fwd * 1.28 + rz * side * 1.25;
    proj.plotEmissive(wx, wy, wz, ch, r, g, b, bloom, 0.006);
  };

  // Golden curved sleigh runners
  for (let i = -5; i <= 5; i++) {
    const f = i * 0.065;
    const curl = i >= 4 ? (i - 3) * 0.045 : 0;
    place(f, -0.14 + curl, -0.11, '=', 255, 208, 70, 220);
    place(f, -0.14 + curl, 0.11, '=', 255, 208, 70, 220);
  }

  // Crimson sleigh body + white fur rim + Santa silhouette
  for (let i = -4; i <= 3; i++) {
    const f = i * 0.065;
    for (const side of [-0.1, 0, 0.1]) {
      place(f, -0.05, side, '#', 235, 38, 44, 170);
      if (i <= 2) {
        place(f, 0.03, side, 'W', 250, 48, 52, 185);
      }
    }
    place(f, 0.1, 0, '=', 255, 244, 225, 210);
  }
  // Santa hat & sack
  place(-0.08, 0.18, 0, '@', 255, 65, 65, 220);
  place(-0.18, 0.14, 0, '*', 255, 220, 120, 190);

  // Glowing golden harness reins connecting sleigh to reindeer team
  for (let r = 1; r <= 7; r++) {
    const f = 0.25 + r * 0.11;
    const sag = -Math.sin((r / 8) * Math.PI) * 0.05;
    place(f, 0.02 + sag, 0, '-', 255, 212, 92, 165);
  }

  // Two glowing golden Reindeer pulling the sleigh!
  const deerOffsets = [0.68, 1.18];
  deerOffsets.forEach((df, idx) => {
    const gallop = Math.sin(timeSec * 9.0 + idx * 1.8) * 0.05;
    const dy = 0.02 + gallop;
    // Reindeer torso
    for (let b = -2; b <= 2; b++) {
      place(df + b * 0.055, dy, 0, '=', 255, 188, 66, 225);
    }
    // Neck & head
    place(df + 0.14, dy + 0.08, 0, '/', 255, 200, 78, 225);
    place(df + 0.19, dy + 0.13, 0, idx === 1 ? '*' : 'o', idx === 1 ? 255 : 255, idx === 1 ? 75 : 210, idx === 1 ? 75 : 90, 250); // Rudolph red nose on lead reindeer!
    // Antlers
    place(df + 0.14, dy + 0.2, -0.05, 'v', 255, 224, 120, 210);
    place(df + 0.14, dy + 0.2, 0.05, 'v', 255, 224, 120, 210);
    // Galloping legs
    place(df - 0.08, dy - 0.09 - gallop, 0, '/', 255, 175, 58, 180);
    place(df + 0.09, dy - 0.09 + gallop, 0, '\\', 255, 175, 58, 180);
  });

  // Trailing golden magic stardust behind the sleigh
  for (let s = 1; s <= 12; s++) {
    const trailAngle = orbitAngle - s * 0.095;
    const tr = orbitR + Math.sin(timeSec * 4 + s) * 0.1;
    const ty = baseY - 0.05 + Math.cos(timeSec * 3.5 + s * 1.3) * 0.14;
    const fade = 1 - s / 13;
    const ch = s % 3 === 0 ? '*' : s % 2 === 0 ? '+' : '.';
    proj.plotEmissive(
      Math.cos(trailAngle) * tr,
      ty,
      Math.sin(trailAngle) * tr,
      ch,
      Math.round(255 * fade),
      Math.round(215 * fade),
      Math.round(95 * fade),
      Math.round(210 * fade),
      0.005
    );
  }
}

export function getChristmas3DPhase(timeNorm) {
  if (timeNorm < 0.2) {
    return {
      label: 'Phase 01 · Sculpting 3D Evergreen Boughs',
      labelTh: 'ระยะที่ 1 · ก่อพุ่มสน 3 มิติความละเอียดสูงบนพื้นสะท้อนแสง',
    };
  }
  if (timeNorm < 0.36) {
    return {
      label: 'Phase 02 · Baubles, Gifts & Golden Star',
      labelTh: 'ระยะที่ 2 · ประดับลูกบอลสีแดง กล่องของขวัญ 3 มิติ และดาวบนยอด',
    };
  }
  if (timeNorm < 0.6) {
    return {
      label: 'Phase 03 · Wrapping the Golden Light Helix',
      labelTh: 'ระยะที่ 3 · ร้อยสายไฟเกลียวสีทองเรืองแสงพันรอบกิ่งสน',
    };
  }
  return {
    label: 'Phase 04 · 360° Cinema Wonderland & Santa Sleigh',
    labelTh: 'ระยะที่ 4 · ต้นคริสต์มาส 3 มิติพร้อมรถเลื่อนซานต้าบินวน 360°',
  };
}

export function renderChristmas3DCinema(
  grid,
  timeNorm,
  { yawOffset = 0, pitchOffset = 0 } = {}
) {
  clearCinemaGrid(grid);

  const timeSec = timeNorm * 16;
  const yaw = timeNorm * TAU * 1.25 + 0.4 + yawOffset;
  const pitch = Math.max(-0.38, Math.min(0.75, 0.14 + pitchOffset));

  const proj = createProjector(grid, {
    yaw,
    pitch,
    camDist: 7.75,
    camY: 0.06,
    fov: 86,
    aspect: 0.55,
  });

  // 1. Starry Midnight Sky Backdrop
  for (const st of SCENE_DATA.skyStars) {
    const twinkle = 0.45 + 0.55 * Math.sin(timeSec * 2.8 + st.phase);
    const val = Math.round((st.bright ? 215 : 135) * twinkle);
    const ch = twinkle > 0.85 && st.bright ? '+' : '.';
    proj.plotScreen(st.sx, st.sy, ch, val, Math.min(255, val + 12), Math.min(255, val + 28), twinkle > 0.85 ? 110 : 0);
  }

  // Growth progress curves
  const treeReveal = smoothstep(0.0, 0.22, timeNorm);
  const ornamentReveal = smoothstep(0.18, 0.34, timeNorm);
  const giftReveal = smoothstep(0.22, 0.36, timeNorm);
  const starReveal = smoothstep(0.26, 0.38, timeNorm);
  const ribbonDraw = smoothstep(0.34, 0.58, timeNorm);
  const sleighReveal = smoothstep(0.56, 0.66, timeNorm);

  // 2. Reflective Floor Horizontal Scanlines
  for (const fp of SCENE_DATA.floorPts) {
    const r = Math.round(135 * fp.fade);
    const g = Math.round(98 * fp.fade);
    const b = Math.round(62 * fp.fade);
    proj.plotLit(fp.x, fp.y, fp.z, 0, 1, 0, r, g, b, {
      charCode: fp.fade > 0.62 ? 61 : 45, // '=' or '-'
      ambient: 0.72,
      brightness: 0.78,
    });
  }

  // 3. Tree Trunk
  if (treeReveal > 0.02) {
    for (const tp of SCENE_DATA.trunkPts) {
      proj.plotLit(tp.x, tp.y, tp.z, tp.nx, tp.ny, tp.nz, 128, 74, 34, {
        ramp: SHADE_CHARS,
        ambient: 0.22,
      });
    }
  }

  // 4. High-Density Fluffy 3D Pine Boughs (delicate deep emerald shading so lights pop!)
  if (treeReveal > 0.01) {
    for (const p of SCENE_DATA.foliagePts) {
      if (p.hNorm > treeReveal) continue;
      proj.plotLit(p.x, p.y, p.z, p.nx, p.ny, p.nz, p.r, p.g, p.b, {
        ramp: FOLIAGE_CHARS,
        ambient: 0.16,
        brightness: 0.86,
      });
    }
  }

  // 5. Large Glossy 3D Baubles (Crimson Ruby & Golden Spheres)
  if (ornamentReveal > 0.01) {
    for (const b of SCENE_DATA.baubles) {
      const localScale = smoothstep(b.revealAt - 0.04, b.revealAt + 0.06, timeNorm);
      if (localScale <= 0.05) continue;
      const rad = b.radius * localScale;
      const baseR = b.isRed ? 228 : 255;
      const baseG = b.isRed ? 30 : 210;
      const baseB = b.isRed ? 36 : 72;
      const glowPulse = b.isRed ? 115 : Math.round(175 + 65 * Math.sin(timeSec * 3.5 + b.phase));

      for (const n of SCENE_DATA.sphereTemplate) {
        proj.plotLit(
          b.cx + n[0] * rad,
          b.cy + n[1] * rad,
          b.cz + n[2] * rad,
          n[0],
          n[1],
          n[2],
          baseR,
          baseG,
          baseB,
          {
            ramp: SHADE_CHARS,
            ambient: 0.28,
            specStrength: 0.95,
            bloom: glowPulse,
            zBias: 0.002,
          }
        );
      }
      if (!b.isRed) {
        proj.addLightSpill(b.cx, b.cy, b.cz, 255, 200, 65, 2, 0.26);
      }
    }
  }

  // 6. Detailed 3D Gift Boxes with Ribbon Bows
  if (giftReveal > 0.02) {
    for (const gp of SCENE_DATA.giftPts) {
      const threshold = gp.giftIdx * 0.16;
      if (giftReveal < threshold) continue;
      proj.plotLit(gp.x, gp.y, gp.z, gp.nx, gp.ny, gp.nz, gp.r, gp.g, gp.b, {
        ramp: GIFT_CHARS,
        ambient: 0.34,
        specStrength: gp.isRib ? 0.55 : 0.15,
        bloom: gp.isRib ? 125 : 40,
      });
    }
  }

  // 7. Embedded Warm Twinkling Fairy Light Clusters
  if (ornamentReveal > 0.35) {
    const lightStrength = smoothstep(0.3, 0.5, timeNorm);
    for (const fl of SCENE_DATA.fairyLights) {
      const tw = 0.5 + 0.5 * Math.sin(timeSec * fl.speed + fl.phase);
      if (tw < 0.22) continue;
      const intensity = tw * lightStrength;
      const r = Math.round(255 * intensity);
      const g = Math.round((fl.warm ? 225 : 248) * intensity);
      const b = Math.round((fl.warm ? 105 : 210) * intensity);
      const ch = tw > 0.78 ? '*' : '+';
      proj.plotEmissive(fl.x, fl.y, fl.z, ch, r, g, b, Math.round(230 * intensity), 0.004);
      if (tw > 0.75) {
        proj.addLightSpill(fl.x, fl.y, fl.z, 255, 205, 75, 2, 0.24 * intensity);
      }
    }
  }

  // 8. Sweeping Helical Golden Light Ribbon (helix(u, phase) from reference!)
  if (ribbonDraw > 0.01) {
    const samples = 280;
    const maxSamples = Math.floor(samples * ribbonDraw);
    const ribbonPhase = timeSec * 0.45;
    for (let i = 0; i < maxSamples; i++) {
      const u = i / (samples - 1); // 0 = top -> 1 = bottom
      const y = TREE_Y1 - 0.06 - 3.68 * u;
      const angle = TAU * 3.15 * u + 0.68 + ribbonPhase;
      const radius = (treeEnvelope(y) + 0.14) * smoothstep(0, 0.08, u);
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;

      const shimmer = 0.72 + 0.28 * Math.sin(u * 38 - timeSec * 7.0);
      const isSpark = (i + Math.floor(timeSec * 8)) % 9 === 0;
      const ch = isSpark ? '*' : shimmer > 0.88 ? '#' : '=';
      const rr = Math.round(255 * shimmer);
      const gg = Math.round((isSpark ? 248 : 212) * shimmer);
      const bb = Math.round((isSpark ? 185 : 78) * shimmer);

      proj.plotEmissive(x, y, z, ch, rr, gg, bb, isSpark ? 255 : 225, 0.005);

      // Warm golden light spill illuminating adjacent pine needles
      if (i % 4 === 0) {
        proj.addLightSpill(x, y, z, 255, 195, 62, 2, 0.34);
      }

      // Delicate fairy dust sparkles floating beside the golden ribbon
      if (i % 6 === 0) {
        const dustAngle = angle + Math.sin(i * 1.7 + timeSec * 2) * 0.15;
        const dustR = radius + 0.14 + Math.sin(i * 2.3 + timeSec * 3) * 0.08;
        const dustY = y + Math.cos(i * 1.9 + timeSec * 2.5) * 0.1;
        proj.plotEmissive(
          Math.cos(dustAngle) * dustR,
          dustY,
          Math.sin(dustAngle) * dustR,
          '+',
          255,
          228,
          120,
          195,
          0.004
        );
      }
    }
  }

  // 9. Radiant 5-Pointed 3D Golden Star Topper (gently shimmers facing viewer so all 5 points stay iconic!)
  if (starReveal > 0.01) {
    const starY = TREE_Y1 + 0.34;
    const starFaceYaw = -yaw + Math.sin(timeSec * 1.6) * 0.28;
    const cS = Math.cos(starFaceYaw);
    const sS = Math.sin(starFaceYaw);

    for (const sp of SCENE_DATA.starPts) {
      const sx = (sp.lx * cS + sp.lz * sS) * starReveal;
      const sy = starY + sp.ly * starReveal;
      const sz = (-sp.lx * sS + sp.lz * cS) * starReveal;
      const isCore = sp.core > 0.42;
      proj.plotEmissive(
        sx,
        sy,
        sz,
        isCore ? '*' : '+',
        255,
        isCore ? 250 : 216,
        isCore ? 205 : 75,
        255,
        0.008
      );
    }

    // Starlight halo sparks
    for (let r = 0; r < 10; r++) {
      const ra = (r / 10) * TAU + timeSec * 0.6;
      const pulse = 0.68 + 0.16 * Math.sin(timeSec * 5 + r);
      const lx = Math.cos(ra) * pulse * starReveal;
      const ly = Math.sin(ra) * pulse * starReveal;
      proj.plotEmissive(
        lx * cS,
        starY + ly,
        -lx * sS,
        r % 2 === 0 ? '+' : '.',
        255,
        236,
        140,
        225,
        0.007
      );
    }
  }

  // 10. Orbiting Flying Santa's Sleigh & Golden Reindeer Team!
  if (sleighReveal > 0.05) {
    const sleighAngle = -timeSec * 0.58 + 1.05;
    drawSantaSleigh3D(proj, sleighAngle, timeSec);
  }

  // 11. 3D Falling Winter Snowflakes
  for (const sf of SCENE_DATA.snowFlakes) {
    const y = 3.05 - ((sf.ySeed + timeSec * sf.speed) % 5.5);
    const a = sf.angle + timeSec * sf.swirl;
    const x = Math.cos(a) * sf.radius;
    const z = Math.sin(a) * sf.radius;
    proj.plotEmissive(
      x,
      y,
      z,
      sf.big ? '*' : '.',
      sf.big ? 235 : 175,
      sf.big ? 245 : 205,
      255,
      sf.big ? 135 : 40,
      0.002
    );
  }
}

export const christmasTree3DArtwork = {
  id: 'christmas-tree-3d',
  number: '04',
  is3D: true,
  isCinema3D: true,
  title: 'Winter Pines 3D',
  titleTh: 'ต้นคริสต์มาส 3 มิติ (Cinema HD)',
  subtitle: 'High-Density 3D Point-Cloud · Optical Bloom · Santa Sleigh',
  category: '3D Cinema',
  tags: ['3d-hd', 'bloom', 'christmas', 'interactive'],
  description:
    'ต้นคริสต์มาส 3 มิติความละเอียดสูง 152×76 พร้อมพุ่มสนฟูแบบ Point-Cloud แสงไฟ Optical Bloom สายไฟเกลียวสีทองพันรอบต้น ลูกบอลแดงเงา กล่องของขวัญ 3 มิติ และรถเลื่อนซานต้ากับกวางเรนเดียร์บินวน 360° (ลากเมาส์หมุนมุมกล้องได้)',
  accentColor: '#34d399',
  secondaryColor: '#facc15',
  canvas: { cols: COLS, rows: ROWS },
  durationSec: 16,
  previewTimeNorm: 0.78,
  getPhaseInfo: getChristmas3DPhase,
  renderToGrid: renderChristmas3DCinema,
  // Metadata summary for Gallery stats
  frames: Array.from({ length: 60 }, (_, idx) => getChristmas3DPhase(idx / 59)),
};
