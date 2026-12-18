import type { Point2D, SymmetryMode } from '@/types/project';

export const ARTBOARD_SIZE = 1000;
export const ARTBOARD_CENTER = 500;
export const TAU = Math.PI * 2;
export const EPS = 1e-6;

export interface SegmentCurve {
  kind: 'segment';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface ArcCurve {
  kind: 'arc';
  cx: number;
  cy: number;
  r: number;
  /** Start angle in radians [0, 2pi) */
  startAngle: number;
  /** Positive sweep angle in radians (0, 2pi] (CCW in standard math / clockwise visually in SVG Y-down) */
  sweepAngle: number;
}

export type ConstructionCurve = SegmentCurve | ArcCurve;

export function normAngle(a: number): number {
  let r = a % TAU;
  if (r < 0) r += TAU;
  return r;
}

export function dist(a: Point2D, b: Point2D): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function pointOnArc(cx: number, cy: number, r: number, angle: number): Point2D {
  return {
    x: cx + Math.cos(angle) * r,
    y: cy + Math.sin(angle) * r,
  };
}

export function isAngleOnArc(angle: number, startAngle: number, sweepAngle: number, tol = 1e-4): boolean {
  if (sweepAngle >= TAU - 1e-4) return true;
  const rel = normAngle(angle - startAngle);
  return rel <= sweepAngle + tol || rel >= TAU - tol;
}

export function angleParamOnArc(angle: number, startAngle: number, sweepAngle: number): number {
  if (sweepAngle >= TAU - 1e-4) return normAngle(angle - startAngle);
  let rel = normAngle(angle - startAngle);
  if (rel > TAU - 1e-3) rel = 0;
  return Math.max(0, Math.min(sweepAngle, rel));
}

export function intersectSegmentSegment(a: SegmentCurve, b: SegmentCurve): Array<{ t: number; u: number; p: Point2D }> {
  const dx1 = a.x2 - a.x1;
  const dy1 = a.y2 - a.y1;
  const dx2 = b.x2 - b.x1;
  const dy2 = b.y2 - b.y1;
  const denom = dx1 * dy2 - dy1 * dx2;
  if (Math.abs(denom) < 1e-9) {
    return [];
  }
  const rx = b.x1 - a.x1;
  const ry = b.y1 - a.y1;
  const t = (rx * dy2 - ry * dx2) / denom;
  const u = (rx * dy1 - ry * dx1) / denom;
  if (t >= -1e-4 && t <= 1 + 1e-4 && u >= -1e-4 && u <= 1 + 1e-4) {
    const ct = Math.max(0, Math.min(1, t));
    const cu = Math.max(0, Math.min(1, u));
    return [
      {
        t: ct,
        u: cu,
        p: { x: a.x1 + dx1 * ct, y: a.y1 + dy1 * ct },
      },
    ];
  }
  return [];
}

export function intersectSegmentArc(seg: SegmentCurve, arc: ArcCurve): Array<{ t: number; angle: number; p: Point2D }> {
  const dx = seg.x2 - seg.x1;
  const dy = seg.y2 - seg.y1;
  const fx = seg.x1 - arc.cx;
  const fy = seg.y1 - arc.cy;
  const A = dx * dx + dy * dy;
  if (A < 1e-9) return [];
  const B = 2 * (fx * dx + fy * dy);
  const C = fx * fx + fy * fy - arc.r * arc.r;
  let disc = B * B - 4 * A * C;
  if (disc < -1e-3) return [];
  if (disc < 0) disc = 0;
  const sqrtD = Math.sqrt(disc);
  const roots = sqrtD < 1e-6 ? [-B / (2 * A)] : [(-B - sqrtD) / (2 * A), (-B + sqrtD) / (2 * A)];
  const hits: Array<{ t: number; angle: number; p: Point2D }> = [];
  for (const rawT of roots) {
    if (rawT >= -1e-4 && rawT <= 1 + 1e-4) {
      const t = Math.max(0, Math.min(1, rawT));
      const px = seg.x1 + dx * t;
      const py = seg.y1 + dy * t;
      const angle = normAngle(Math.atan2(py - arc.cy, px - arc.cx));
      if (isAngleOnArc(angle, arc.startAngle, arc.sweepAngle, 2e-3)) {
        hits.push({ t, angle, p: { x: px, y: py } });
      }
    }
  }
  return hits;
}

export function intersectArcArc(a: ArcCurve, b: ArcCurve): Array<{ angleA: number; angleB: number; p: Point2D }> {
  const dx = b.cx - a.cx;
  const dy = b.cy - a.cy;
  const d = Math.hypot(dx, dy);
  if (d < 1e-4) return []; // concentric
  if (d > a.r + b.r + 1e-3) return [];
  if (d < Math.abs(a.r - b.r) - 1e-3) return [];

  const aLen = (a.r * a.r - b.r * b.r + d * d) / (2 * d);
  let hSq = a.r * a.r - aLen * aLen;
  if (hSq < -1e-2) return [];
  if (hSq < 0) hSq = 0;
  const h = Math.sqrt(hSq);

  const xm = a.cx + (aLen * dx) / d;
  const ym = a.cy + (aLen * dy) / d;
  const rx = (-dy * h) / d;
  const ry = (dx * h) / d;

  const candidates: Point2D[] =
    h < 1e-4
      ? [{ x: xm, y: ym }]
      : [
          { x: xm + rx, y: ym + ry },
          { x: xm - rx, y: ym - ry },
        ];

  const hits: Array<{ angleA: number; angleB: number; p: Point2D }> = [];
  for (const p of candidates) {
    const angleA = normAngle(Math.atan2(p.y - a.cy, p.x - a.cx));
    const angleB = normAngle(Math.atan2(p.y - b.cy, p.x - b.cx));
    if (
      isAngleOnArc(angleA, a.startAngle, a.sweepAngle, 2e-3) &&
      isAngleOnArc(angleB, b.startAngle, b.sweepAngle, 2e-3)
    ) {
      hits.push({ angleA, angleB, p });
    }
  }
  return hits;
}

export function rotatePoint(p: Point2D, angleRad: number, cx = ARTBOARD_CENTER, cy = ARTBOARD_CENTER): Point2D {
  if (Math.abs(angleRad) < 1e-9) return p;
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  const dx = p.x - cx;
  const dy = p.y - cy;
  return {
    x: cx + dx * cos - dy * sin,
    y: cy + dx * sin + dy * cos,
  };
}

export function rotateCurve(curve: ConstructionCurve, angleRad: number, cx = ARTBOARD_CENTER, cy = ARTBOARD_CENTER): ConstructionCurve {
  if (Math.abs(angleRad) < 1e-9) return curve;
  if (curve.kind === 'segment') {
    const p1 = rotatePoint({ x: curve.x1, y: curve.y1 }, angleRad, cx, cy);
    const p2 = rotatePoint({ x: curve.x2, y: curve.y2 }, angleRad, cx, cy);
    return { kind: 'segment', x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y };
  }
  const c = rotatePoint({ x: curve.cx, y: curve.cy }, angleRad, cx, cy);
  return {
    kind: 'arc',
    cx: c.x,
    cy: c.y,
    r: curve.r,
    startAngle: normAngle(curve.startAngle + angleRad),
    sweepAngle: curve.sweepAngle,
  };
}

/** Generate symmetric transforms of a point around ARTBOARD_CENTER */
export function getSymmetricPoints(p: Point2D, symmetry: SymmetryMode, cx = ARTBOARD_CENTER, cy = ARTBOARD_CENTER): Point2D[] {
  const dx = p.x - cx;
  const dy = p.y - cy;
  switch (symmetry) {
    case 'none':
      return [p];
    case 'mirrorX':
      return [p, { x: cx - dx, y: p.y }];
    case 'mirrorY':
      return [p, { x: p.x, y: cy - dy }];
    case 'quad':
      return [
        p,
        { x: cx - dx, y: p.y },
        { x: p.x, y: cy - dy },
        { x: cx - dx, y: cy - dy },
      ];
    case 'radial4':
    case 'radial6':
    case 'radial8': {
      const count = symmetry === 'radial4' ? 4 : symmetry === 'radial6' ? 6 : 8;
      const out: Point2D[] = [];
      for (let i = 0; i < count; i++) {
        out.push(rotatePoint(p, (TAU * i) / count, cx, cy));
      }
      return out;
    }
  }
}

/** Mirror or rotate a construction curve under live symmetry */
export function getSymmetricCurves(curve: ConstructionCurve, symmetry: SymmetryMode): ConstructionCurve[] {
  if (symmetry === 'none') return [curve];
  const mirrorXCurve = (c: ConstructionCurve): ConstructionCurve => {
    if (c.kind === 'segment') {
      return {
        kind: 'segment',
        x1: ARTBOARD_SIZE - c.x1,
        y1: c.y1,
        x2: ARTBOARD_SIZE - c.x2,
        y2: c.y2,
      };
    }
    if (c.sweepAngle >= TAU - 1e-4) {
      return { ...c, cx: ARTBOARD_SIZE - c.cx };
    }
    const endA = normAngle(Math.PI - c.startAngle);
    const startA = normAngle(Math.PI - (c.startAngle + c.sweepAngle));
    return {
      kind: 'arc',
      cx: ARTBOARD_SIZE - c.cx,
      cy: c.cy,
      r: c.r,
      startAngle: startA,
      sweepAngle: normAngle(endA - startA),
    };
  };
  const mirrorYCurve = (c: ConstructionCurve): ConstructionCurve => {
    if (c.kind === 'segment') {
      return {
        kind: 'segment',
        x1: c.x1,
        y1: ARTBOARD_SIZE - c.y1,
        x2: c.x2,
        y2: ARTBOARD_SIZE - c.y2,
      };
    }
    if (c.sweepAngle >= TAU - 1e-4) {
      return { ...c, cy: ARTBOARD_SIZE - c.cy };
    }
    const endA = normAngle(-c.startAngle);
    const startA = normAngle(-(c.startAngle + c.sweepAngle));
    return {
      kind: 'arc',
      cx: c.cx,
      cy: ARTBOARD_SIZE - c.cy,
      r: c.r,
      startAngle: startA,
      sweepAngle: normAngle(endA - startA),
    };
  };

  if (symmetry === 'mirrorX') return [curve, mirrorXCurve(curve)];
  if (symmetry === 'mirrorY') return [curve, mirrorYCurve(curve)];
  if (symmetry === 'quad') {
    const mx = mirrorXCurve(curve);
    return [curve, mx, mirrorYCurve(curve), mirrorYCurve(mx)];
  }
  const count = symmetry === 'radial4' ? 4 : symmetry === 'radial6' ? 6 : 8;
  const out: ConstructionCurve[] = [];
  for (let i = 0; i < count; i++) {
    out.push(rotateCurve(curve, (TAU * i) / count));
  }
  return out;
}

export function roundN(n: number, digits = 2): number {
  const f = 10 ** digits;
  const v = Math.round(n * f) / f;
  return Object.is(v, -0) ? 0 : v;
}

export function pointInPolygon(p: Point2D, poly: Point2D[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect = yi > p.y !== yj > p.y && p.x < ((xj - xi) * (p.y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}
