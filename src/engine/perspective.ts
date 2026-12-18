import type { PerspectiveConfig, PerspectivePresetId, Point2D } from '@/types/project';
import { roundN } from './geometry';

export interface BBox2D {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

export interface PerspectivePresetMeta {
  id: PerspectivePresetId;
  nameFr: string;
  nameEn: string;
  config: Omit<PerspectiveConfig, 'enabled' | 'preset'>;
}

const ZERO_CORNERS: [Point2D, Point2D, Point2D, Point2D] = [
  { x: 0, y: 0 },
  { x: 0, y: 0 },
  { x: 0, y: 0 },
  { x: 0, y: 0 },
];

export function createDefaultPerspective(): PerspectiveConfig {
  return {
    enabled: false,
    preset: 'flat',
    tiltX: 0,
    tiltY: 0,
    skewX: 0,
    rotateZ: 0,
    depth: 55,
    corners: [
      { x: 0, y: 0 },
      { x: 0, y: 0 },
      { x: 0, y: 0 },
      { x: 0, y: 0 },
    ],
  };
}

export const PERSPECTIVE_PRESETS: PerspectivePresetMeta[] = [
  {
    id: 'flat',
    nameFr: 'Plat',
    nameEn: 'Flat',
    config: { tiltX: 0, tiltY: 0, skewX: 0, rotateZ: 0, depth: 55, corners: ZERO_CORNERS },
  },
  {
    id: 'isoLeft',
    nameFr: 'Iso Gauche',
    nameEn: 'Iso Left',
    config: { tiltX: 0, tiltY: 32, skewX: 0, rotateZ: -18, depth: 0, corners: ZERO_CORNERS },
  },
  {
    id: 'isoRight',
    nameFr: 'Iso Droite',
    nameEn: 'Iso Right',
    config: { tiltX: 0, tiltY: -32, skewX: 0, rotateZ: 18, depth: 0, corners: ZERO_CORNERS },
  },
  {
    id: 'isoTop',
    nameFr: 'Iso Dessus',
    nameEn: 'Iso Top',
    config: { tiltX: 46, tiltY: 0, skewX: 0, rotateZ: -35, depth: 0, corners: ZERO_CORNERS },
  },
  {
    id: 'wallLeft',
    nameFr: 'Mur Gauche',
    nameEn: 'Left Wall',
    config: { tiltX: 0, tiltY: 34, skewX: 0, rotateZ: 0, depth: 70, corners: ZERO_CORNERS },
  },
  {
    id: 'wallRight',
    nameFr: 'Mur Droit',
    nameEn: 'Right Wall',
    config: { tiltX: 0, tiltY: -34, skewX: 0, rotateZ: 0, depth: 70, corners: ZERO_CORNERS },
  },
  {
    id: 'floor',
    nameFr: 'Sol / Horizon',
    nameEn: 'Horizon Tilt',
    config: { tiltX: 42, tiltY: 0, skewX: 0, rotateZ: 0, depth: 78, corners: ZERO_CORNERS },
  },
  {
    id: 'italic',
    nameFr: 'Vitesse / Slant',
    nameEn: 'Speed Slant',
    config: { tiltX: 0, tiltY: 0, skewX: 20, rotateZ: 0, depth: 0, corners: ZERO_CORNERS },
  },
];

export function applyPerspectivePreset(presetId: PerspectivePresetId): PerspectiveConfig {
  const found = PERSPECTIVE_PRESETS.find((p) => p.id === presetId);
  if (!found || presetId === 'flat') {
    return createDefaultPerspective();
  }
  return {
    enabled: true,
    preset: presetId,
    tiltX: found.config.tiltX,
    tiltY: found.config.tiltY,
    skewX: found.config.skewX,
    rotateZ: found.config.rotateZ,
    depth: found.config.depth,
    corners: [
      { x: 0, y: 0 },
      { x: 0, y: 0 },
      { x: 0, y: 0 },
      { x: 0, y: 0 },
    ],
  };
}

export function isPerspectiveActive(p: PerspectiveConfig | undefined | null): boolean {
  if (!p || !p.enabled) return false;
  if (
    Math.abs(p.tiltX) > 0.1 ||
    Math.abs(p.tiltY) > 0.1 ||
    Math.abs(p.skewX) > 0.1 ||
    Math.abs(p.rotateZ) > 0.1
  ) {
    return true;
  }
  return p.corners.some((c) => Math.abs(c.x) > 0.001 || Math.abs(c.y) > 0.001);
}

/** Compute source quad [TL, TR, BR, BL] from a bounding box */
export function getSourceQuad(bbox: BBox2D): [Point2D, Point2D, Point2D, Point2D] {
  return [
    { x: bbox.minX, y: bbox.minY },
    { x: bbox.maxX, y: bbox.minY },
    { x: bbox.maxX, y: bbox.maxY },
    { x: bbox.minX, y: bbox.maxY },
  ];
}

/**
 * Compute destination quad [TL, TR, BR, BL] in artboard space from PerspectiveConfig.
 * Combines parametric 3D tilt/yaw/skew/rotation + manual corner-pin deltas cleanly.
 */
export function computeDestinationQuad(
  bbox: BBox2D,
  config: PerspectiveConfig,
): [Point2D, Point2D, Point2D, Point2D] {
  const cx = (bbox.minX + bbox.maxX) * 0.5;
  const cy = (bbox.minY + bbox.maxY) * 0.5;
  const hw = Math.max(20, bbox.width * 0.5);
  const hh = Math.max(20, bbox.height * 0.5);

  const rx = (config.tiltX * Math.PI) / 180;
  const ry = (config.tiltY * Math.PI) / 180;
  const rz = (config.rotateZ * Math.PI) / 180;
  const skewTan = Math.tan((Math.max(-42, Math.min(42, config.skewX)) * Math.PI) / 180);
  const perspK = (Math.max(0, Math.min(100, config.depth)) / 100) * 0.5;

  const cosX = Math.cos(rx);
  const sinX = Math.sin(rx);
  const cosY = Math.cos(ry);
  const sinY = Math.sin(ry);
  const cosZ = Math.cos(rz);
  const sinZ = Math.sin(rz);

  const canonical: [Point2D, Point2D, Point2D, Point2D] = [
    { x: -1, y: -1 }, // TL
    { x: 1, y: -1 },  // TR
    { x: 1, y: 1 },   // BR
    { x: -1, y: 1 },  // BL
  ];

  const out = canonical.map((pt, i) => {
    // 1. Horizontal italic shear (top leans right for positive skewX)
    const u1 = pt.x - skewTan * pt.y * 0.55;
    const v1 = pt.y;

    // 2. 2D rotation around center (in aspect-corrected space)
    const sx = u1 * hw;
    const sy = v1 * hh;
    const rx2 = sx * cosZ - sy * sinZ;
    const ry2 = sx * sinZ + sy * cosZ;
    const u2 = rx2 / hw;
    const v2 = ry2 / hh;

    // 3. 3D yaw (around Y) then pitch (around X)
    const x3 = u2 * cosY;
    const z1 = u2 * sinY;
    const y3 = v2 * cosX - z1 * sinX;
    const z3 = v2 * sinX + z1 * cosX;

    // 4. Projective camera divide
    const denom = Math.max(0.38, 1 - z3 * perspK);
    const px = x3 / denom;
    const py = y3 / denom;

    // 5. Add manual corner-pin delta (stored in normalized units)
    const delta = config.corners[i] ?? { x: 0, y: 0 };
    return {
      x: cx + (px + delta.x * 2) * hw,
      y: cy + (py + delta.y * 2) * hh,
    };
  });

  return out as [Point2D, Point2D, Point2D, Point2D];
}

export type HomographyMatrix = [
  number, number, number,
  number, number, number,
  number, number, number,
];

/** Solve 8x8 linear system Ax = b with partial pivoting */
function solveLinear8(A: number[][], b: number[]): number[] | null {
  const n = 8;
  const M = A.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxAbs = Math.abs(M[col][col]);
    for (let r = col + 1; r < n; r++) {
      const val = Math.abs(M[r][col]);
      if (val > maxAbs) {
        maxAbs = val;
        pivotRow = r;
      }
    }
    if (maxAbs < 1e-10) return null;
    if (pivotRow !== col) {
      const tmp = M[col];
      M[col] = M[pivotRow];
      M[pivotRow] = tmp;
    }

    const pivot = M[col][col];
    for (let c = col; c <= n; c++) {
      M[col][c] /= pivot;
    }
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = M[r][col];
      if (Math.abs(factor) < 1e-12) continue;
      for (let c = col; c <= n; c++) {
        M[r][c] -= factor * M[col][c];
      }
    }
  }

  return M.map((row) => row[n]);
}

/** Solve exact 3x3 2D projective homography mapping 4 source points to 4 destination points */
export function solveHomography(
  src: [Point2D, Point2D, Point2D, Point2D],
  dst: [Point2D, Point2D, Point2D, Point2D],
): HomographyMatrix | null {
  const A: number[][] = [];
  const b: number[] = [];

  for (let i = 0; i < 4; i++) {
    const x = src[i].x;
    const y = src[i].y;
    const u = dst[i].x;
    const v = dst[i].y;
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  }

  const h = solveLinear8(A, b);
  if (!h) return null;
  return [h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], 1];
}

export function projectPoint(H: HomographyMatrix, p: Point2D): Point2D {
  const w = H[6] * p.x + H[7] * p.y + H[8];
  const safeW = Math.abs(w) < 1e-6 ? 1e-6 : w;
  return {
    x: (H[0] * p.x + H[1] * p.y + H[2]) / safeW,
    y: (H[3] * p.x + H[4] * p.y + H[5]) / safeW,
  };
}

/** Convert an SVG elliptical arc command (endpoint parameterization) into sampled points */
function sampleSvgArc(
  x1: number,
  y1: number,
  rxIn: number,
  ryIn: number,
  phiDeg: number,
  largeArcFlag: number,
  sweepFlag: number,
  x2: number,
  y2: number,
): Point2D[] {
  let rx = Math.abs(rxIn);
  let ry = Math.abs(ryIn);
  if (rx < 1e-6 || ry < 1e-6 || Math.hypot(x2 - x1, y2 - y1) < 1e-6) {
    return [{ x: x2, y: y2 }];
  }

  const phi = (phiDeg * Math.PI) / 180;
  const cosPhi = Math.cos(phi);
  const sinPhi = Math.sin(phi);

  const dx2 = (x1 - x2) * 0.5;
  const dy2 = (y1 - y2) * 0.5;
  const x1p = cosPhi * dx2 + sinPhi * dy2;
  const y1p = -sinPhi * dx2 + cosPhi * dy2;

  // Ensure radii are large enough
  const lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (lambda > 1) {
    const s = Math.sqrt(lambda);
    rx *= s;
    ry *= s;
  }

  const rx2 = rx * rx;
  const ry2 = ry * ry;
  const x1p2 = x1p * x1p;
  const y1p2 = y1p * y1p;

  const num = Math.max(0, rx2 * ry2 - rx2 * y1p2 - ry2 * x1p2);
  const den = rx2 * y1p2 + ry2 * x1p2;
  const coef = (largeArcFlag === sweepFlag ? -1 : 1) * Math.sqrt(den > 1e-12 ? num / den : 0);
  const cxp = (coef * rx * y1p) / ry;
  const cyp = (-coef * ry * x1p) / rx;

  const cx = cosPhi * cxp - sinPhi * cyp + (x1 + x2) * 0.5;
  const cy = sinPhi * cxp + cosPhi * cyp + (y1 + y2) * 0.5;

  const vecAngle = (ux: number, uy: number, vx: number, vy: number): number => {
    const dot = ux * vx + uy * vy;
    const len = Math.hypot(ux, uy) * Math.hypot(vx, vy);
    const ratio = Math.max(-1, Math.min(1, len > 1e-12 ? dot / len : 1));
    const sign = ux * vy - uy * vx < 0 ? -1 : 1;
    return sign * Math.acos(ratio);
  };

  const ux = (x1p - cxp) / rx;
  const uy = (y1p - cyp) / ry;
  const vx = (-x1p - cxp) / rx;
  const vy = (-y1p - cyp) / ry;

  const theta1 = vecAngle(1, 0, ux, uy);
  let dTheta = vecAngle(ux, uy, vx, vy);
  if (sweepFlag === 0 && dTheta > 0) dTheta -= Math.PI * 2;
  if (sweepFlag === 1 && dTheta < 0) dTheta += Math.PI * 2;

  const approxLen = Math.abs(dTheta) * Math.max(rx, ry);
  const steps = Math.max(6, Math.min(48, Math.ceil(approxLen / 10)));
  const pts: Point2D[] = [];
  for (let i = 1; i <= steps; i++) {
    const t = theta1 + (dTheta * i) / steps;
    const cosT = Math.cos(t);
    const sinT = Math.sin(t);
    pts.push({
      x: cx + cosPhi * rx * cosT - sinPhi * ry * sinT,
      y: cy + sinPhi * rx * cosT + cosPhi * ry * sinT,
    });
  }
  return pts;
}

/**
 * Project an SVG path string (supporting M, L, Q, C, A, Z commands emitted by planarBuilder)
 * through an exact 3x3 2D projective homography matrix H, returning a clean Illustrator-ready SVG path
 * AND its exact warped bounding box.
 */
export function warpSvgPathWithHomography(
  d: string,
  H: HomographyMatrix,
): { d: string; bbox: BBox2D } {
  const tokens = d.match(/[MLQCAZmlqcaz]|[-+]?(?:\d*\.\d+|\d+)(?:[eE][-+]?\d+)?/g);
  if (!tokens || tokens.length === 0) {
    return {
      d: '',
      bbox: { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 },
    };
  }

  let idx = 0;
  let cmd = '';
  let curX = 0;
  let curY = 0;
  let startX = 0;
  let startY = 0;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const track = (p: Point2D): Point2D => {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
    return p;
  };

  const parts: string[] = [];
  const nextNum = (): number => Number(tokens[idx++] ?? 0);

  while (idx < tokens.length) {
    const tk = tokens[idx];
    if (/^[MLQCAZmlqcaz]$/.test(tk)) {
      cmd = tk;
      idx++;
    }

    if (cmd === 'M') {
      const x = nextNum();
      const y = nextNum();
      curX = x;
      curY = y;
      startX = x;
      startY = y;
      const wp = track(projectPoint(H, { x, y }));
      parts.push(`M ${roundN(wp.x)} ${roundN(wp.y)}`);
      cmd = 'L';
    } else if (cmd === 'L') {
      const x = nextNum();
      const y = nextNum();
      curX = x;
      curY = y;
      const wp = track(projectPoint(H, { x, y }));
      parts.push(`L ${roundN(wp.x)} ${roundN(wp.y)}`);
    } else if (cmd === 'Q') {
      const cx = nextNum();
      const cy = nextNum();
      const x = nextNum();
      const y = nextNum();
      const steps = 8;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const mt = 1 - t;
        const sx = mt * mt * curX + 2 * mt * t * cx + t * t * x;
        const sy = mt * mt * curY + 2 * mt * t * cy + t * t * y;
        const wp = track(projectPoint(H, { x: sx, y: sy }));
        parts.push(`L ${roundN(wp.x)} ${roundN(wp.y)}`);
      }
      curX = x;
      curY = y;
    } else if (cmd === 'C') {
      const c1x = nextNum();
      const c1y = nextNum();
      const c2x = nextNum();
      const c2y = nextNum();
      const x = nextNum();
      const y = nextNum();
      const steps = 10;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const mt = 1 - t;
        const sx =
          mt * mt * mt * curX +
          3 * mt * mt * t * c1x +
          3 * mt * t * t * c2x +
          t * t * t * x;
        const sy =
          mt * mt * mt * curY +
          3 * mt * mt * t * c1y +
          3 * mt * t * t * c2y +
          t * t * t * y;
        const wp = track(projectPoint(H, { x: sx, y: sy }));
        parts.push(`L ${roundN(wp.x)} ${roundN(wp.y)}`);
      }
      curX = x;
      curY = y;
    } else if (cmd === 'A') {
      const rx = nextNum();
      const ry = nextNum();
      const rot = nextNum();
      const large = nextNum();
      const sweep = nextNum();
      const x = nextNum();
      const y = nextNum();
      const pts = sampleSvgArc(curX, curY, rx, ry, rot, large, sweep, x, y);
      for (const pt of pts) {
        const wp = track(projectPoint(H, pt));
        parts.push(`L ${roundN(wp.x)} ${roundN(wp.y)}`);
      }
      curX = x;
      curY = y;
    } else if (cmd === 'Z' || cmd === 'z') {
      parts.push('Z');
      curX = startX;
      curY = startY;
      cmd = '';
    } else {
      // Unknown command safety guard
      idx++;
    }
  }

  if (!Number.isFinite(minX)) {
    return {
      d: parts.join(' '),
      bbox: { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 },
    };
  }

  return {
    d: parts.join(' '),
    bbox: {
      minX,
      minY,
      maxX,
      maxY,
      width: Math.max(1, maxX - minX),
      height: Math.max(1, maxY - minY),
    },
  };
}

/** Build homography from source bbox and PerspectiveConfig (returns null if flat/invalid) */
export function buildPerspectiveHomography(
  bbox: BBox2D,
  config: PerspectiveConfig | undefined | null,
): HomographyMatrix | null {
  if (!config || !isPerspectiveActive(config)) return null;
  const src = getSourceQuad(bbox);
  const dst = computeDestinationQuad(bbox, config);
  return solveHomography(src, dst);
}
