/**
 * Engine3D — Lightweight Z-Buffered 3D Software Renderer for Monospace ASCII Art.
 *
 * Projects parametric 3D geometry (petals, leaves, stems, cones, spheres,
 * gift boxes, 3D stars, floating diorama pedestals, and orbital particles)
 * with analytical normals, Lambertian + rim lighting, aspect-ratio correction,
 * and per-character semantic color output.
 */

const DEFAULT_RAMP = '.,-~:;=!*#$@';
const LIGHT_DIR = normalize3(0.52, 0.72, -0.46); // Upper-front-right directional light (toward viewer is -z)
const RIM_DIR = normalize3(-0.65, 0.35, 0.68);

export function normalize3(x, y, z) {
  const len = Math.hypot(x, y, z) || 1;
  return [x / len, y / len, z / len];
}

export function cross3(ax, ay, az, bx, by, bz) {
  return [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
}

export function createScene3D(
  cols = 68,
  rows = 30,
  {
    yaw = 0,
    pitch = 0.24,
    cameraDist = 11.2,
    fov = 44,
    charAspect = 0.52,
    offsetY = 0,
  } = {}
) {
  const size = cols * rows;
  const zbuf = new Float32Array(size);
  zbuf.fill(-Infinity);
  const chars = new Array(size).fill(' ');
  const colors = new Array(size).fill('.');

  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);

  const halfW = cols / 2;
  const halfH = rows / 2;

  function transformPoint(x, y, z) {
    // Rotate around Y (orbit yaw)
    const x1 = x * cosY + z * sinY;
    const z1 = -x * sinY + z * cosY;
    const y1 = y + offsetY;

    // Rotate around X (camera tilt pitch: positive pitch looks down from above)
    const y2 = y1 * cosP - z1 * sinP;
    const z2 = y1 * sinP + z1 * cosP;

    return [x1, y2, z2];
  }

  function transformNormal(nx, ny, nz) {
    const x1 = nx * cosY + nz * sinY;
    const z1 = -nx * sinY + nz * cosY;
    const y2 = ny * cosP - z1 * sinP;
    const z2 = ny * sinP + z1 * cosP;
    return [x1, y2, z2];
  }

  function plot(
    x,
    y,
    z,
    nx,
    ny,
    nz,
    color = '.',
    {
      ramp = DEFAULT_RAMP,
      glyph = null,
      ambient = 0.22,
      emissive = 0,
      zBias = 0,
      twoSided = true,
    } = {}
  ) {
    const [tx, ty, tz] = transformPoint(x, y, z);
    const depth = cameraDist + tz; // camera sits at z = -cameraDist looking toward +z
    if (depth <= 0.6) return;

    const invZ = 1 / depth;
    const sx = Math.round(halfW + tx * fov * invZ);
    const sy = Math.round(halfH - ty * fov * charAspect * invZ);

    if (sx < 0 || sx >= cols || sy < 0 || sy >= rows) return;

    const zKey = invZ + zBias;
    const idx = sy * cols + sx;
    if (zKey <= zbuf[idx]) return;

    let ch = glyph;
    if (!ch) {
      const [tnx, tny, tnz] = transformNormal(nx, ny, nz);
      const [unx, uny, unz] = normalize3(tnx, tny, tnz);

      let ndl = unx * LIGHT_DIR[0] + uny * LIGHT_DIR[1] + unz * LIGHT_DIR[2];
      if (twoSided && ndl < 0) {
        ndl = Math.abs(ndl) * 0.55;
      }
      const diffuse = Math.pow(Math.max(0, ndl), 1.15);
      const rim = Math.max(0, unx * RIM_DIR[0] + uny * RIM_DIR[1] + unz * RIM_DIR[2]) * 0.2;
      // Subtle depth cue so front objects pop brighter than far back
      const depthBoost = Math.max(-0.14, Math.min(0.14, (cameraDist - depth) * 0.05));
      const lum = Math.max(0.02, Math.min(0.999, ambient + diffuse * (1 - ambient) + rim + emissive + depthBoost));
      const rampIdx = Math.min(ramp.length - 1, Math.floor(lum * ramp.length));
      ch = ramp[rampIdx];
    }

    zbuf[idx] = zKey;
    chars[idx] = ch;
    colors[idx] = color;
  }

  function plotRaw(x, y, z, glyph, color = '.', zBias = 0.002) {
    plot(x, y, z, 0, 1, 0, color, { glyph, zBias });
  }

  function drawSphere(
    cx,
    cy,
    cz,
    radius,
    color = '.',
    { uSteps = 22, vSteps = 14, ramp = DEFAULT_RAMP, ambient = 0.24, emissive = 0, glyph = null } = {}
  ) {
    if (radius <= 0.01) return;
    for (let iv = 0; iv <= vSteps; iv++) {
      const phi = (iv / vSteps) * Math.PI;
      const sinP2 = Math.sin(phi);
      const cosP2 = Math.cos(phi);
      const ringSteps = Math.max(6, Math.round(uSteps * sinP2));
      for (let iu = 0; iu < ringSteps; iu++) {
        const theta = (iu / ringSteps) * Math.PI * 2;
        const nx = sinP2 * Math.cos(theta);
        const ny = cosP2;
        const nz = sinP2 * Math.sin(theta);
        plot(
          cx + nx * radius,
          cy + ny * radius,
          cz + nz * radius,
          nx,
          ny,
          nz,
          color,
          { ramp, ambient, emissive, glyph, twoSided: false }
        );
      }
    }
  }

  function drawTube(
    p0,
    p1,
    r0,
    r1,
    color = '.',
    { lengthSteps = 16, radialSteps = 12, ramp = DEFAULT_RAMP, ambient = 0.24 } = {}
  ) {
    const dx = p1[0] - p0[0];
    const dy = p1[1] - p0[1];
    const dz = p1[2] - p0[2];
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-4) return;

    const [tx, ty, tz] = [dx / len, dy / len, dz / len];
    // Build orthonormal basis (u, v) perpendicular to tangent t
    const ref = Math.abs(ty) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const u = normalize3(...cross3(tx, ty, tz, ref[0], ref[1], ref[2]));
    const v = normalize3(...cross3(tx, ty, tz, u[0], u[1], u[2]));

    for (let i = 0; i <= lengthSteps; i++) {
      const t = i / lengthSteps;
      const px = p0[0] + dx * t;
      const py = p0[1] + dy * t;
      const pz = p0[2] + dz * t;
      const r = r0 + (r1 - r0) * t;

      for (let j = 0; j < radialSteps; j++) {
        const a = (j / radialSteps) * Math.PI * 2;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const nx = u[0] * ca + v[0] * sa;
        const ny = u[1] * ca + v[1] * sa;
        const nz = u[2] * ca + v[2] * sa;
        plot(px + nx * r, py + ny * r, pz + nz * r, nx, ny, nz, color, {
          ramp,
          ambient,
          twoSided: false,
        });
      }
    }
  }

  function drawDisk(
    cx,
    cy,
    cz,
    radius,
    color = '.',
    {
      thickness = 0.22,
      rimColor = null,
      radialSteps = 10,
      angleSteps = 44,
      ramp = '.,:;+*#',
      ambient = 0.22,
    } = {}
  ) {
    // Top face
    for (let ir = 1; ir <= radialSteps; ir++) {
      const r = (ir / radialSteps) * radius;
      const steps = Math.max(10, Math.round(angleSteps * (ir / radialSteps)));
      for (let ia = 0; ia < steps; ia++) {
        const a = (ia / steps) * Math.PI * 2;
        const x = cx + Math.cos(a) * r;
        const z = cz + Math.sin(a) * r;
        const isEdge = ir === radialSteps;
        plot(x, cy, z, Math.cos(a) * 0.12, 1, Math.sin(a) * 0.12, isEdge && rimColor ? rimColor : color, {
          ramp,
          ambient,
          twoSided: false,
        });
      }
    }

    // Side bevel rim for visible 3D slab thickness
    if (thickness > 0) {
      const hSteps = Math.max(3, Math.round(thickness * 14));
      const rimAngleSteps = Math.max(angleSteps, 128);
      for (let ih = 1; ih <= hSteps; ih++) {
        const y = cy - (ih / hSteps) * thickness;
        for (let ia = 0; ia < rimAngleSteps; ia++) {
          const a = (ia / rimAngleSteps) * Math.PI * 2;
          const nx = Math.cos(a);
          const nz = Math.sin(a);
          plot(cx + nx * radius, y, cz + nz * radius, nx, -0.1, nz, rimColor || color, {
            ramp: '.:-=+*',
            ambient: 0.18,
            twoSided: false,
          });
        }
      }
    }
  }

  function drawConeTier(
    cx,
    yBottom,
    yTop,
    cz,
    rBottom,
    rTop,
    color = 'g',
    {
      tipColor = 'G',
      scallops = 7,
      scallopAmp = 0.12,
      heightSteps = 18,
      angleSteps = 46,
      ramp = '.,:;~=+*#%@',
    } = {}
  ) {
    const height = yTop - yBottom;
    if (height <= 0.01) return;
    const slope = (rBottom - rTop) / height;

    for (let ih = 0; ih <= heightSteps; ih++) {
      const t = ih / heightSteps; // 0 = bottom, 1 = top
      const y = yBottom + height * t;
      const baseR = rBottom + (rTop - rBottom) * t;
      const steps = Math.max(12, Math.round(angleSteps * Math.max(0.25, baseR / Math.max(0.5, rBottom))));

      for (let ia = 0; ia < steps; ia++) {
        const a = (ia / steps) * Math.PI * 2;
        const wave = scallops > 0 ? Math.sin(a * scallops) * scallopAmp * (1 - t * 0.85) : 0;
        const r = Math.max(0.02, baseR * (1 + wave));
        const droop = scallops > 0 ? Math.sin(a * scallops) * 0.08 * (1 - t) : 0;
        const x = cx + Math.cos(a) * r;
        const z = cz + Math.sin(a) * r;
        const [nx, ny, nz] = normalize3(Math.cos(a), slope, Math.sin(a));
        const useTip = t < 0.16 && wave > 0.02;
        plot(x, y - droop, z, nx, ny, nz, useTip ? tipColor : color, {
          ramp,
          ambient: 0.24,
          twoSided: false,
        });
      }
    }
  }

  function drawPetal3D(
    baseX,
    baseY,
    baseZ,
    {
      azimuth = 0,
      openAngle = 0.9, // 0 = straight up (closed bud), 1.45 = wide open bloom
      length = 1.6,
      width = 0.72,
      cup = 0.28,
      curl = 0.35,
      colorOuter = 'P',
      colorInner = 'p',
      colorBase = 'y',
      uSteps = 15,
      vSteps = 11,
    } = {}
  ) {
    const cosA = Math.cos(azimuth);
    const sinA = Math.sin(azimuth);

    for (let iu = 0; iu <= uSteps; iu++) {
      const u = iu / uSteps; // 0 at receptacle -> 1 at tip
      const profile = Math.sin(Math.pow(u, 0.75) * Math.PI);
      const halfSpan = width * 0.5 * profile;

      // Petal arch curve in local (radial r, vertical h) plane
      const theta = openAngle * (0.45 + 0.55 * u) + curl * u * u;
      const localR = length * u * Math.sin(theta * 0.88);
      const localH = length * u * Math.cos(theta * 0.88) - curl * 0.32 * u * u * u;

      // Tangent along u for analytical surface normal
      const dr = Math.sin(theta * 0.88);
      const dh = Math.cos(theta * 0.88) - curl * 0.65 * u;

      for (let iv = 0; iv <= vSteps; iv++) {
        const v = (iv / vSteps) * 2 - 1; // -1..1 across petal width
        const side = v * halfSpan;
        const cupLift = (1 - v * v) * cup * profile * (1 - openAngle * 0.22);

        // Local coordinates rotated by azimuth
        const rTotal = localR + cupLift * 0.35;
        const yTotal = baseY + localH + cupLift * 0.65;
        const x = baseX + rTotal * cosA - side * sinA;
        const z = baseZ + rTotal * sinA + side * cosA;

        // Analytical outward-facing normal
        const nr = -dh;
        const nh = dr;
        const ns = v * 0.55;
        const nx = nr * cosA - ns * sinA;
        const nz = nr * sinA + ns * cosA;

        let col = colorOuter;
        if (u < 0.22) col = colorBase;
        else if (Math.abs(v) < 0.45 && u < 0.76) col = colorInner;

        plot(x, yTotal, z, nx, nh, nz, col, {
          ramp: '.,-~:;=+*#%@',
          ambient: 0.28,
          twoSided: true,
        });
      }
    }
  }

  function drawLeaf3D(
    baseX,
    baseY,
    baseZ,
    {
      azimuth = 0,
      elevation = 0.55,
      length = 1.65,
      width = 0.68,
      droop = 0.52,
      color = 'g',
      veinColor = 'G',
      uSteps = 16,
      vSteps = 9,
    } = {}
  ) {
    const cosA = Math.cos(azimuth);
    const sinA = Math.sin(azimuth);

    for (let iu = 0; iu <= uSteps; iu++) {
      const u = iu / uSteps;
      const profile = Math.sin(Math.pow(u, 0.72) * Math.PI);
      const halfSpan = width * 0.5 * profile;

      const localR = length * u * Math.cos(elevation * 0.65);
      const localH = length * u * Math.sin(elevation) - droop * u * u * length * 0.48;

      for (let iv = 0; iv <= vSteps; iv++) {
        const v = (iv / vSteps) * 2 - 1;
        const side = v * halfSpan;
        const vFold = Math.abs(v) * 0.1 * profile;

        const x = baseX + localR * cosA - side * sinA;
        const z = baseZ + localR * sinA + side * cosA;
        const y = baseY + localH + vFold;

        const [nx, ny, nz] = normalize3(
          cosA * 0.2 - sinA * v * 0.35,
          0.92,
          sinA * 0.2 + cosA * v * 0.35
        );
        const isVein = Math.abs(v) < 0.16;
        plot(x, y, z, nx, ny, nz, isVein ? veinColor : color, {
          ramp: '.,:;~=+*#%@',
          ambient: 0.26,
          twoSided: true,
        });
      }
    }
  }

  function drawBox3D(
    cx,
    cy,
    cz,
    sx,
    sy,
    sz,
    { rotY = 0, boxColor = 'r', ribbonColor = 'Y', steps = 8 } = {}
  ) {
    const cR = Math.cos(rotY);
    const sR = Math.sin(rotY);
    const hx = sx / 2;
    const hy = sy / 2;
    const hz = sz / 2;

    const rotLocal = (lx, ly, lz) => [cx + lx * cR + lz * sR, cy + ly, cz - lx * sR + lz * cR];
    const rotNorm = (nx, ny, nz) => [nx * cR + nz * sR, ny, -nx * sR + nz * cR];

    const faces = [
      // +Y top
      { n: [0, 1, 0], map: (u, v) => [u * hx, hy, v * hz], ribbon: (u, v) => Math.abs(u) < 0.24 || Math.abs(v) < 0.24 },
      // +Z front
      { n: [0, 0, 1], map: (u, v) => [u * hx, v * hy, hz], ribbon: (u) => Math.abs(u) < 0.24 },
      // -Z back
      { n: [0, 0, -1], map: (u, v) => [u * hx, v * hy, -hz], ribbon: (u) => Math.abs(u) < 0.24 },
      // +X right
      { n: [1, 0, 0], map: (u, v) => [hx, v * hy, u * hz], ribbon: (u) => Math.abs(u) < 0.24 },
      // -X left
      { n: [-1, 0, 0], map: (u, v) => [-hx, v * hy, u * hz], ribbon: (u) => Math.abs(u) < 0.24 },
    ];

    for (const face of faces) {
      const [fnx, fny, fnz] = rotNorm(...face.n);
      for (let iu = 0; iu <= steps; iu++) {
        const u = (iu / steps) * 2 - 1;
        for (let iv = 0; iv <= steps; iv++) {
          const v = (iv / steps) * 2 - 1;
          const [px, py, pz] = rotLocal(...face.map(u, v));
          const isRibbon = face.ribbon(u, v);
          plot(px, py, pz, fnx, fny, fnz, isRibbon ? ribbonColor : boxColor, {
            ramp: '.:-=+*#%@',
            ambient: 0.28,
            emissive: isRibbon ? 0.18 : 0,
            twoSided: false,
          });
        }
      }
    }

    // Little 3D ribbon bow loops on top
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const bx = Math.cos(a) * hx * 0.42;
      const by = hy + 0.12 + Math.abs(Math.sin(a)) * 0.1;
      const bz = Math.sin(a) * hz * 0.18;
      const [px, py, pz] = rotLocal(bx, by, bz);
      plotRaw(px, py, pz, '*', ribbonColor, 0.003);
    }
  }

  function drawStar3D(
    cx,
    cy,
    cz,
    { outerR = 0.65, innerR = 0.28, depth = 0.22, spin = 0, color = 'Y', coreColor = 'w' } = {}
  ) {
    const spikes = 5;
    const pts = [];
    for (let i = 0; i < spikes * 2; i++) {
      const a = (i / (spikes * 2)) * Math.PI * 2 + Math.PI / 2;
      const r = i % 2 === 0 ? outerR : innerR;
      pts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }

    const cS = Math.cos(spin);
    const sS = Math.sin(spin);
    const toWorld = (lx, ly, lz) => [cx + lx * cS + lz * sS, cy + ly, cz - lx * sS + lz * cS];

    // Fill 10 front + 10 back faceted triangles of the 3D star
    for (let side of [1, -1]) {
      const apex = [0, 0, side * depth];
      for (let i = 0; i < pts.length; i++) {
        const pA = [pts[i][0], pts[i][1], 0];
        const pB = [pts[(i + 1) % pts.length][0], pts[(i + 1) % pts.length][1], 0];
        const e1 = [pA[0] - apex[0], pA[1] - apex[1], pA[2] - apex[2]];
        const e2 = [pB[0] - apex[0], pB[1] - apex[1], pB[2] - apex[2]];
        const n = normalize3(...cross3(e1[0], e1[1], e1[2], e2[0], e2[1], e2[2]));
        const nx = n[0] * cS + n[2] * sS;
        const ny = n[1];
        const nz = -n[0] * sS + n[2] * cS;

        const triSteps = 6;
        for (let u = 0; u <= triSteps; u++) {
          for (let v = 0; v <= triSteps - u; v++) {
            const fu = u / triSteps;
            const fv = v / triSteps;
            const fw = 1 - fu - fv;
            const lx = apex[0] * fw + pA[0] * fu + pB[0] * fv;
            const ly = apex[1] * fw + pA[1] * fu + pB[1] * fv;
            const lz = apex[2] * fw + pA[2] * fu + pB[2] * fv;
            const [wx, wy, wz] = toWorld(lx, ly, lz);
            const isCore = fw > 0.58;
            plot(wx, wy, wz, nx, ny, nz, isCore ? coreColor : color, {
              ramp: '.+*#%@',
              ambient: 0.45,
              emissive: 0.35,
              twoSided: true,
              zBias: 0.004,
            });
          }
        }
      }
    }
  }

  function build() {
    const lines = [];
    const colorLines = [];
    for (let r = 0; r < rows; r++) {
      const start = r * cols;
      lines.push(chars.slice(start, start + cols).join(''));
      colorLines.push(colors.slice(start, start + cols).join(''));
    }
    return { lines, colors: colorLines };
  }

  return {
    cols,
    rows,
    plot,
    plotRaw,
    drawSphere,
    drawTube,
    drawDisk,
    drawConeTier,
    drawPetal3D,
    drawLeaf3D,
    drawBox3D,
    drawStar3D,
    build,
  };
}
