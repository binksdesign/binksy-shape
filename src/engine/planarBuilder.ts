import type { MergedLogoShape, Point2D, PrimitiveShape, SymmetryMode } from '@/types/project';
import {
  ARTBOARD_SIZE,
  TAU,
  type ConstructionCurve,
  angleParamOnArc,
  dist,
  getSymmetricCurves,
  intersectArcArc,
  intersectSegmentArc,
  intersectSegmentSegment,
  normAngle,
  pointInPolygon,
  pointOnArc,
  roundN,
} from './geometry';

export interface PlanarVertex {
  id: number;
  x: number;
  y: number;
}

export interface PlanarEdge {
  id: number;
  u: number;
  v: number;
  kind: 'segment' | 'arc';
  /** Arc geometry (defined when kind === 'arc') */
  cx?: number;
  cy?: number;
  r?: number;
  /** Angle at u */
  startAngle?: number;
  /** Positive sweep from u -> v in (0, 2pi) */
  sweepAngle?: number;
}

export interface HalfEdge {
  id: number;
  edgeId: number;
  from: number;
  to: number;
  twin: number;
  /** Outgoing tangent angle at `from` */
  outAngle: number;
  /** Signed curvature at `from`: +1/r for positive sweep, -1/r for negative sweep, 0 for segment */
  curvature: number;
  /** Direction along parent PlanarEdge: true = u -> v, false = v -> u */
  forward: boolean;
}

export interface PlanarFace {
  id: number;
  /** Stable spatial key for persisting merged shapes across recomputes */
  key: string;
  outerHalfEdges: number[];
  holeHalfEdges: number[][];
  area: number;
  centroid: Point2D;
  /** Guaranteed point strictly inside the face (even for rings & crescents) */
  interiorPoint: Point2D;
  bbox: { minX: number; minY: number; maxX: number; maxY: number };
  /** Sampled outer polygon for fast hit testing */
  outerSample: Point2D[];
  /** Sampled hole polygons for hit testing */
  holeSamples: Point2D[][];
  /** Clean SVG path (outer + holes, fill-rule="evenodd") */
  svgPath: string;
}

export interface PlanarGraph {
  vertices: PlanarVertex[];
  edges: PlanarEdge[];
  halfEdges: HalfEdge[];
  faces: PlanarFace[];
  faceByKey: Map<string, PlanarFace>;
  /** All unique intersection & endpoint snap nodes */
  snapNodes: Point2D[];
  /** Input curves after symmetry expansion */
  curves: ConstructionCurve[];
}

const VERTEX_SNAP = 0.4;
const MIN_FACE_AREA = 8;

interface CurveBBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

function curveBBox(c: ConstructionCurve): CurveBBox {
  if (c.kind === 'segment') {
    return {
      minX: Math.min(c.x1, c.x2) - 1,
      minY: Math.min(c.y1, c.y2) - 1,
      maxX: Math.max(c.x1, c.x2) + 1,
      maxY: Math.max(c.y1, c.y2) + 1,
    };
  }
  return {
    minX: c.cx - c.r - 1,
    minY: c.cy - c.r - 1,
    maxX: c.cx + c.r + 1,
    maxY: c.cy + c.r + 1,
  };
}

function bboxOverlap(a: CurveBBox, b: CurveBBox): boolean {
  return a.minX <= b.maxX && a.maxX >= b.minX && a.minY <= b.maxY && a.maxY >= b.minY;
}

function sampleHalfEdgePoints(
  he: HalfEdge,
  edges: PlanarEdge[],
  vertices: PlanarVertex[],
  out: Point2D[],
): void {
  const edge = edges[he.edgeId];
  const pFrom = vertices[he.from];
  const pTo = vertices[he.to];
  if (edge.kind === 'segment') {
    out.push({ x: pFrom.x, y: pFrom.y });
    return;
  }
  const cx = edge.cx!;
  const cy = edge.cy!;
  const r = edge.r!;
  const sweep = edge.sweepAngle!;
  const steps = Math.max(4, Math.min(28, Math.ceil((sweep * r) / 14)));
  const startA = he.forward ? edge.startAngle! : normAngle(edge.startAngle! + sweep);
  const signedSweep = he.forward ? sweep : -sweep;
  for (let i = 0; i < steps; i++) {
    const a = startA + (signedSweep * i) / steps;
    out.push(pointOnArc(cx, cy, r, a));
  }
  void pTo;
}

/** Exact signed area of a closed cycle of half-edges using Green's theorem (segments + exact circular arcs) */
function computeCycleSignedArea(
  cycle: number[],
  halfEdges: HalfEdge[],
  edges: PlanarEdge[],
  vertices: PlanarVertex[],
): number {
  let area2 = 0;
  for (const heId of cycle) {
    const he = halfEdges[heId];
    const edge = edges[he.edgeId];
    const p1 = vertices[he.from];
    const p2 = vertices[he.to];
    // Chord contribution
    area2 += p1.x * p2.y - p2.x * p1.y;
    if (edge.kind === 'arc') {
      const r = edge.r!;
      const signedSweep = he.forward ? edge.sweepAngle! : -edge.sweepAngle!;
      // Exact circular segment area * 2 = r^2 * (theta - sin(theta))
      area2 += r * r * (signedSweep - Math.sin(signedSweep));
    }
  }
  return area2 * 0.5;
}

/** Format a closed cycle of half-edges as a clean SVG subpath */
function cycleToSvgPath(
  cycle: number[],
  halfEdges: HalfEdge[],
  edges: PlanarEdge[],
  vertices: PlanarVertex[],
): string {
  if (cycle.length === 0) return '';
  const firstV = vertices[halfEdges[cycle[0]].from];
  const parts: string[] = [`M ${roundN(firstV.x)} ${roundN(firstV.y)}`];
  for (const heId of cycle) {
    const he = halfEdges[heId];
    const edge = edges[he.edgeId];
    const target = vertices[he.to];
    if (edge.kind === 'segment') {
      parts.push(`L ${roundN(target.x)} ${roundN(target.y)}`);
    } else {
      const r = roundN(edge.r!);
      const largeArc = edge.sweepAngle! > Math.PI + 1e-4 ? 1 : 0;
      const sweepFlag = he.forward ? 1 : 0;
      parts.push(`A ${r} ${r} 0 ${largeArc} ${sweepFlag} ${roundN(target.x)} ${roundN(target.y)}`);
    }
  }
  parts.push('Z');
  return parts.join(' ');
}

/** Find a guaranteed point strictly inside a face (even for rings, crescents, concave shapes) */
function findGuaranteedInteriorPoint(
  outer: Point2D[],
  holes: Point2D[][],
  bbox: { minX: number; minY: number; maxX: number; maxY: number },
): Point2D {
  const isInside = (p: Point2D): boolean => {
    if (!pointInPolygon(p, outer)) return false;
    for (const h of holes) {
      if (pointInPolygon(p, h)) return false;
    }
    return true;
  };

  // Try polygon centroid first
  let cx = 0;
  let cy = 0;
  for (const pt of outer) {
    cx += pt.x;
    cy += pt.y;
  }
  if (outer.length > 0) {
    const cand = { x: cx / outer.length, y: cy / outer.length };
    if (isInside(cand)) return cand;
  }

  // Horizontal scanline ray-cast across several Y fractions to find longest strictly-inside span
  const fractions = [0.5, 0.35, 0.65, 0.25, 0.75, 0.15, 0.85, 0.42, 0.58];
  const allPolys = [outer, ...holes];
  let bestPoint: Point2D = {
    x: (bbox.minX + bbox.maxX) * 0.5,
    y: (bbox.minY + bbox.maxY) * 0.5,
  };
  let bestSpan = -1;

  for (const f of fractions) {
    const y = bbox.minY + (bbox.maxY - bbox.minY) * f;
    const xs: number[] = [];
    for (const poly of allPolys) {
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const a = poly[j];
        const b = poly[i];
        if ((a.y <= y && b.y > y) || (b.y <= y && a.y > y)) {
          const x = a.x + ((y - a.y) * (b.x - a.x)) / (b.y - a.y);
          xs.push(x);
        }
      }
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i++) {
      const span = xs[i + 1] - xs[i];
      if (span <= bestSpan) continue;
      const mid = { x: (xs[i] + xs[i + 1]) * 0.5, y };
      if (isInside(mid)) {
        bestSpan = span;
        bestPoint = mid;
      }
    }
  }
  return bestPoint;
}

/**
 * Merge collinear overlapping/touching segments and deduplicate identical/overlapping
 * circular arcs & circles before computing intersections or drawing grid guides.
 * Prevents double strokes, dark overdraws, and micro-slivers when symmetry, center axes,
 * or adjacent faces share lines.
 */
export function deduplicateAndMergeCurves(rawCurves: ConstructionCurve[]): ConstructionCurve[] {
  const segGroups: Array<{
    ang: number;
    ux: number;
    uy: number;
    nx: number;
    ny: number;
    rho: number;
    intervals: Array<[number, number]>;
  }> = [];

  const fullCircles: Array<{ cx: number; cy: number; r: number }> = [];
  const partialArcs: Array<{ cx: number; cy: number; r: number; startAngle: number; sweepAngle: number }> = [];

  const ANG_TOL = (0.18 * Math.PI) / 180;
  const DIST_TOL = 0.65;
  const GAP_TOL = 0.65;

  for (const c of rawCurves) {
    if (c.kind === 'segment') {
      const dx = c.x2 - c.x1;
      const dy = c.y2 - c.y1;
      const len = Math.hypot(dx, dy);
      if (len < 1) continue;
      let ang = Math.atan2(dy, dx) % Math.PI;
      if (ang < 0) ang += Math.PI;
      if (Math.abs(ang - Math.PI) < 1e-6) ang = 0;

      const ux = Math.cos(ang);
      const uy = Math.sin(ang);
      const nx = -uy;
      const ny = ux;
      const rho = nx * (c.x1 + c.x2) * 0.5 + ny * (c.y1 + c.y2) * 0.5;
      let t1 = ux * c.x1 + uy * c.y1;
      let t2 = ux * c.x2 + uy * c.y2;
      if (t1 > t2) [t1, t2] = [t2, t1];

      let matched = false;
      for (const grp of segGroups) {
        let da = Math.abs(ang - grp.ang);
        if (da > Math.PI * 0.5) da = Math.PI - da;
        if (da > ANG_TOL) continue;
        const d1 = Math.abs(grp.nx * c.x1 + grp.ny * c.y1 - grp.rho);
        const d2 = Math.abs(grp.nx * c.x2 + grp.ny * c.y2 - grp.rho);
        if (Math.max(d1, d2) <= DIST_TOL) {
          let gt1 = grp.ux * c.x1 + grp.uy * c.y1;
          let gt2 = grp.ux * c.x2 + grp.uy * c.y2;
          if (gt1 > gt2) [gt1, gt2] = [gt2, gt1];
          grp.intervals.push([gt1, gt2]);
          matched = true;
          break;
        }
      }
      if (!matched) {
        segGroups.push({ ang, ux, uy, nx, ny, rho, intervals: [[t1, t2]] });
      }
    } else {
      if (c.r < 2 || c.sweepAngle < 1e-3) continue;
      if (c.sweepAngle >= TAU - 1e-4) {
        const dup = fullCircles.some(
          (fc) => Math.hypot(fc.cx - c.cx, fc.cy - c.cy) <= DIST_TOL && Math.abs(fc.r - c.r) <= DIST_TOL,
        );
        if (!dup) {
          fullCircles.push({ cx: c.cx, cy: c.cy, r: c.r });
        }
      } else {
        partialArcs.push({
          cx: c.cx,
          cy: c.cy,
          r: c.r,
          startAngle: normAngle(c.startAngle),
          sweepAngle: c.sweepAngle,
        });
      }
    }
  }

  const out: ConstructionCurve[] = [];

  for (const grp of segGroups) {
    grp.intervals.sort((a, b) => a[0] - b[0]);
    const merged: Array<[number, number]> = [[grp.intervals[0][0], grp.intervals[0][1]]];
    for (let i = 1; i < grp.intervals.length; i++) {
      const [a, b] = grp.intervals[i];
      const last = merged[merged.length - 1];
      if (a <= last[1] + GAP_TOL) {
        if (b > last[1]) last[1] = b;
      } else {
        merged.push([a, b]);
      }
    }
    for (const [t0, t1] of merged) {
      if (t1 - t0 < 1) continue;
      out.push({
        kind: 'segment',
        x1: grp.ux * t0 + grp.nx * grp.rho,
        y1: grp.uy * t0 + grp.ny * grp.rho,
        x2: grp.ux * t1 + grp.nx * grp.rho,
        y2: grp.uy * t1 + grp.ny * grp.rho,
      });
    }
  }

  for (const fc of fullCircles) {
    out.push({ kind: 'arc', cx: fc.cx, cy: fc.cy, r: fc.r, startAngle: 0, sweepAngle: TAU });
  }

  for (const pa of partialArcs) {
    const coveredByFull = fullCircles.some(
      (fc) => Math.hypot(fc.cx - pa.cx, fc.cy - pa.cy) <= DIST_TOL && Math.abs(fc.r - pa.r) <= DIST_TOL,
    );
    if (coveredByFull) continue;
    const dupArc = out.some(
      (existing) =>
        existing.kind === 'arc' &&
        existing.sweepAngle < TAU - 1e-4 &&
        Math.hypot(existing.cx - pa.cx, existing.cy - pa.cy) <= DIST_TOL &&
        Math.abs(existing.r - pa.r) <= DIST_TOL &&
        Math.abs(normAngle(existing.startAngle - pa.startAngle)) < 0.01 &&
        Math.abs(existing.sweepAngle - pa.sweepAngle) < 0.01,
    );
    if (!dupArc) {
      out.push({ kind: 'arc', ...pa });
    }
  }

  return out;
}

/**
 * Build a complete planar subdivision graph (DCEL) from analytical construction curves.
 * Supports exact straight segments, circular arcs, full circles, tangent intersections,
 * concentric rings / holes, and real Shape Builder region merging.
 */
export function buildPlanarGraph(
  baseCurves: ConstructionCurve[],
  primitiveCurves: ConstructionCurve[] = [],
  symmetry: SymmetryMode = 'none',
): PlanarGraph {
  const expandedPrimitives: ConstructionCurve[] = [];
  for (const c of primitiveCurves) {
    expandedPrimitives.push(...getSymmetricCurves(c, symmetry));
  }
  const curves: ConstructionCurve[] = deduplicateAndMergeCurves([...baseCurves, ...expandedPrimitives]);
  const bboxes = curves.map(curveBBox);

  // 1. Collect split parameters on every curve
  const splitParams: number[][] = curves.map((c) => {
    if (c.kind === 'segment') return [0, 1];
    if (c.sweepAngle >= TAU - 1e-4) return [];
    return [0, c.sweepAngle];
  });

  for (let i = 0; i < curves.length; i++) {
    const ci = curves[i];
    const bi = bboxes[i];
    for (let j = i + 1; j < curves.length; j++) {
      if (!bboxOverlap(bi, bboxes[j])) continue;
      const cj = curves[j];
      if (ci.kind === 'segment' && cj.kind === 'segment') {
        const hits = intersectSegmentSegment(ci, cj);
        for (const h of hits) {
          splitParams[i].push(h.t);
          splitParams[j].push(h.u);
        }
      } else if (ci.kind === 'segment' && cj.kind === 'arc') {
        const hits = intersectSegmentArc(ci, cj);
        for (const h of hits) {
          splitParams[i].push(h.t);
          splitParams[j].push(angleParamOnArc(h.angle, cj.startAngle, cj.sweepAngle));
        }
      } else if (ci.kind === 'arc' && cj.kind === 'segment') {
        const hits = intersectSegmentArc(cj, ci);
        for (const h of hits) {
          splitParams[j].push(h.t);
          splitParams[i].push(angleParamOnArc(h.angle, ci.startAngle, ci.sweepAngle));
        }
      } else if (ci.kind === 'arc' && cj.kind === 'arc') {
        const hits = intersectArcArc(ci, cj);
        for (const h of hits) {
          splitParams[i].push(angleParamOnArc(h.angleA, ci.startAngle, ci.sweepAngle));
          splitParams[j].push(angleParamOnArc(h.angleB, cj.startAngle, cj.sweepAngle));
        }
      }
    }
  }

  // 2. Vertex spatial clustering
  const vertices: PlanarVertex[] = [];
  const vBuckets = new Map<string, number[]>();
  const getOrCreateVertex = (x: number, y: number): number => {
    const gx = Math.round(x / VERTEX_SNAP);
    const gy = Math.round(y / VERTEX_SNAP);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const list = vBuckets.get(`${gx + dx},${gy + dy}`);
        if (!list) continue;
        for (const vid of list) {
          const v = vertices[vid];
          if (Math.hypot(v.x - x, v.y - y) <= VERTEX_SNAP) {
            return vid;
          }
        }
      }
    }
    const id = vertices.length;
    vertices.push({ id, x, y });
    const key = `${gx},${gy}`;
    const arr = vBuckets.get(key);
    if (arr) arr.push(id);
    else vBuckets.set(key, [id]);
    return id;
  };

  // 3. Split curves into unique elementary edges
  const edges: PlanarEdge[] = [];
  const edgeDedup = new Set<string>();

  const registerEdge = (edge: Omit<PlanarEdge, 'id'>): void => {
    if (edge.u === edge.v) return;
    const a = Math.min(edge.u, edge.v);
    const b = Math.max(edge.u, edge.v);
    let midX: number;
    let midY: number;
    if (edge.kind === 'segment') {
      const pu = vertices[edge.u];
      const pv = vertices[edge.v];
      if (dist(pu, pv) < 0.6) return;
      midX = (pu.x + pv.x) * 0.5;
      midY = (pu.y + pv.y) * 0.5;
    } else {
      const midAngle = edge.startAngle! + edge.sweepAngle! * 0.5;
      const mp = pointOnArc(edge.cx!, edge.cy!, edge.r!, midAngle);
      midX = mp.x;
      midY = mp.y;
      if (edge.sweepAngle! * edge.r! < 0.8) return;
    }
    const sig = `${a}_${b}_${Math.round(midX * 1.5)}_${Math.round(midY * 1.5)}`;
    if (edgeDedup.has(sig)) return;
    edgeDedup.add(sig);
    edges.push({ ...edge, id: edges.length });
  };

  for (let i = 0; i < curves.length; i++) {
    const c = curves[i];
    const rawParams = splitParams[i];
    if (c.kind === 'segment') {
      rawParams.sort((a, b) => a - b);
      const unique: number[] = [];
      for (const t of rawParams) {
        if (unique.length === 0 || t - unique[unique.length - 1] > 1e-4) {
          unique.push(t);
        }
      }
      for (let k = 0; k + 1 < unique.length; k++) {
        const t1 = unique[k];
        const t2 = unique[k + 1];
        const p1 = { x: c.x1 + (c.x2 - c.x1) * t1, y: c.y1 + (c.y2 - c.y1) * t1 };
        const p2 = { x: c.x1 + (c.x2 - c.x1) * t2, y: c.y1 + (c.y2 - c.y1) * t2 };
        const u = getOrCreateVertex(p1.x, p1.y);
        const v = getOrCreateVertex(p2.x, p2.y);
        registerEdge({ u, v, kind: 'segment' });
      }
    } else {
      const isFullCircle = c.sweepAngle >= TAU - 1e-4;
      const minAngleDelta = Math.max(1e-4, 0.35 / Math.max(10, c.r));
      rawParams.sort((a, b) => a - b);
      const unique: number[] = [];
      for (const a of rawParams) {
        const na = isFullCircle ? normAngle(a) : Math.max(0, Math.min(c.sweepAngle, a));
        if (unique.length === 0 || na - unique[unique.length - 1] > minAngleDelta) {
          unique.push(na);
        }
      }
      if (isFullCircle) {
        if (unique.length >= 2 && TAU - unique[unique.length - 1] + unique[0] < minAngleDelta) {
          unique.pop();
        }
        if (unique.length === 0) {
          unique.push(0, Math.PI);
        } else if (unique.length === 1) {
          unique.push(normAngle(unique[0] + Math.PI));
          unique.sort((a, b) => a - b);
        }
        for (let k = 0; k < unique.length; k++) {
          const a1 = unique[k];
          const a2 = k + 1 < unique.length ? unique[k + 1] : unique[0] + TAU;
          const sweep = a2 - a1;
          if (sweep < minAngleDelta) continue;
          // If a single arc covers more than 180 deg, split at midpoint so u !== v and arc stays well-behaved
          if (sweep > Math.PI + 0.15) {
            const am = a1 + sweep * 0.5;
            const p1 = pointOnArc(c.cx, c.cy, c.r, c.startAngle + a1);
            const pm = pointOnArc(c.cx, c.cy, c.r, c.startAngle + am);
            const p2 = pointOnArc(c.cx, c.cy, c.r, c.startAngle + a2);
            const u = getOrCreateVertex(p1.x, p1.y);
            const m = getOrCreateVertex(pm.x, pm.y);
            const v = getOrCreateVertex(p2.x, p2.y);
            registerEdge({ u, v: m, kind: 'arc', cx: c.cx, cy: c.cy, r: c.r, startAngle: normAngle(c.startAngle + a1), sweepAngle: sweep * 0.5 });
            registerEdge({ u: m, v, kind: 'arc', cx: c.cx, cy: c.cy, r: c.r, startAngle: normAngle(c.startAngle + am), sweepAngle: sweep * 0.5 });
          } else {
            const p1 = pointOnArc(c.cx, c.cy, c.r, c.startAngle + a1);
            const p2 = pointOnArc(c.cx, c.cy, c.r, c.startAngle + a2);
            const u = getOrCreateVertex(p1.x, p1.y);
            const v = getOrCreateVertex(p2.x, p2.y);
            registerEdge({
              u,
              v,
              kind: 'arc',
              cx: c.cx,
              cy: c.cy,
              r: c.r,
              startAngle: normAngle(c.startAngle + a1),
              sweepAngle: sweep,
            });
          }
        }
      } else {
        for (let k = 0; k + 1 < unique.length; k++) {
          const a1 = unique[k];
          const a2 = unique[k + 1];
          const sweep = a2 - a1;
          if (sweep < minAngleDelta) continue;
          const p1 = pointOnArc(c.cx, c.cy, c.r, c.startAngle + a1);
          const p2 = pointOnArc(c.cx, c.cy, c.r, c.startAngle + a2);
          const u = getOrCreateVertex(p1.x, p1.y);
          const v = getOrCreateVertex(p2.x, p2.y);
          registerEdge({
            u,
            v,
            kind: 'arc',
            cx: c.cx,
            cy: c.cy,
            r: c.r,
            startAngle: normAngle(c.startAngle + a1),
            sweepAngle: sweep,
          });
        }
      }
    }
  }

  // 4. Iteratively prune dangling degree-1 edges (cannot bound any closed face)
  const edgeAlive = new Uint8Array(edges.length).fill(1);
  const vDeg = new Int32Array(vertices.length);
  const vEdges: number[][] = Array.from({ length: vertices.length }, () => []);
  for (const e of edges) {
    vDeg[e.u]++;
    vDeg[e.v]++;
    vEdges[e.u].push(e.id);
    vEdges[e.v].push(e.id);
  }
  const queue: number[] = [];
  for (let v = 0; v < vertices.length; v++) {
    if (vDeg[v] === 1) queue.push(v);
  }
  while (queue.length > 0) {
    const v = queue.pop()!;
    if (vDeg[v] !== 1) continue;
    for (const eid of vEdges[v]) {
      if (!edgeAlive[eid]) continue;
      edgeAlive[eid] = 0;
      const e = edges[eid];
      const other = e.u === v ? e.v : e.u;
      vDeg[v]--;
      vDeg[other]--;
      if (vDeg[other] === 1) queue.push(other);
    }
  }

  // 5. Build directed half-edges & angular ordering at each vertex
  const halfEdges: HalfEdge[] = [];
  const outgoing: number[][] = Array.from({ length: vertices.length }, () => []);

  for (const e of edges) {
    if (!edgeAlive[e.id]) continue;
    const idFwd = halfEdges.length;
    const idRev = idFwd + 1;
    let angleFwd: number;
    let angleRev: number;
    let curvFwd = 0;
    let curvRev = 0;

    if (e.kind === 'segment') {
      const pu = vertices[e.u];
      const pv = vertices[e.v];
      angleFwd = normAngle(Math.atan2(pv.y - pu.y, pv.x - pu.x));
      angleRev = normAngle(angleFwd + Math.PI);
    } else {
      const startA = e.startAngle!;
      const endA = normAngle(startA + e.sweepAngle!);
      // Forward moves in increasing angle: tangent is angle + pi/2, curves toward +angle (+1/r)
      angleFwd = normAngle(startA + Math.PI / 2);
      // Reverse moves in decreasing angle: tangent is endAngle - pi/2, curves toward -angle (-1/r)
      angleRev = normAngle(endA - Math.PI / 2);
      curvFwd = 1 / e.r!;
      curvRev = -1 / e.r!;
    }

    halfEdges.push({
      id: idFwd,
      edgeId: e.id,
      from: e.u,
      to: e.v,
      twin: idRev,
      outAngle: angleFwd,
      curvature: curvFwd,
      forward: true,
    });
    halfEdges.push({
      id: idRev,
      edgeId: e.id,
      from: e.v,
      to: e.u,
      twin: idFwd,
      outAngle: angleRev,
      curvature: curvRev,
      forward: false,
    });
    outgoing[e.u].push(idFwd);
    outgoing[e.v].push(idRev);
  }

  // Sort outgoing half-edges at each vertex by ascending (outAngle, curvature)
  const outIndex = new Int32Array(halfEdges.length);
  for (let v = 0; v < vertices.length; v++) {
    const list = outgoing[v];
    if (list.length <= 1) {
      if (list.length === 1) outIndex[list[0]] = 0;
      continue;
    }
    list.sort((aId, bId) => {
      const a = halfEdges[aId];
      const b = halfEdges[bId];
      const dAngle = a.outAngle - b.outAngle;
      if (Math.abs(dAngle) > 1e-4) return dAngle;
      return a.curvature - b.curvature;
    });
    for (let i = 0; i < list.length; i++) {
      outIndex[list[i]] = i;
    }
  }

  // 6. Trace all minimal cycles
  const visited = new Uint8Array(halfEdges.length);
  interface RawCycle {
    halfEdges: number[];
    signedArea: number;
    sample: Point2D[];
    bbox: { minX: number; minY: number; maxX: number; maxY: number };
  }

  const positiveCycles: RawCycle[] = [];
  const negativeCycles: RawCycle[] = [];

  for (let startHe = 0; startHe < halfEdges.length; startHe++) {
    if (visited[startHe]) continue;
    const cycle: number[] = [];
    let cur = startHe;
    let safety = 0;
    while (!visited[cur] && safety < halfEdges.length + 5) {
      visited[cur] = 1;
      cycle.push(cur);
      const he = halfEdges[cur];
      const list = outgoing[he.to];
      if (list.length === 0) break;
      const twinPos = outIndex[he.twin];
      const nextPos = (twinPos - 1 + list.length) % list.length;
      cur = list[nextPos];
      safety++;
    }
    if (cur !== startHe || cycle.length < 2) continue;

    const signedArea = computeCycleSignedArea(cycle, halfEdges, edges, vertices);
    if (Math.abs(signedArea) < MIN_FACE_AREA) continue;

    const sample: Point2D[] = [];
    for (const heId of cycle) {
      sampleHalfEdgePoints(halfEdges[heId], edges, vertices, sample);
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const pt of sample) {
      if (pt.x < minX) minX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y > maxY) maxY = pt.y;
    }

    const raw: RawCycle = {
      halfEdges: cycle,
      signedArea,
      sample,
      bbox: { minX, minY, maxX, maxY },
    };

    if (signedArea > 0) {
      positiveCycles.push(raw);
    } else {
      negativeCycles.push(raw);
    }
  }

  // 7. Attach disconnected negative cycles as holes inside their tightest containing positive face
  const holesByFace: number[][][] = positiveCycles.map(() => []);
  const holeSamplesByFace: Point2D[][][] = positiveCycles.map(() => []);

  for (const neg of negativeCycles) {
    if (neg.sample.length === 0) continue;
    const testPt = neg.sample[0];
    let bestParent = -1;
    let bestParentArea = Infinity;
    for (let fIdx = 0; fIdx < positiveCycles.length; fIdx++) {
      const pos = positiveCycles[fIdx];
      if (pos.signedArea <= Math.abs(neg.signedArea) + 1) continue;
      if (
        testPt.x < pos.bbox.minX - 0.5 ||
        testPt.x > pos.bbox.maxX + 0.5 ||
        testPt.y < pos.bbox.minY - 0.5 ||
        testPt.y > pos.bbox.maxY + 0.5
      ) {
        continue;
      }
      if (pointInPolygon(testPt, pos.sample) && pos.signedArea < bestParentArea) {
        bestParentArea = pos.signedArea;
        bestParent = fIdx;
      }
    }
    if (bestParent >= 0) {
      holesByFace[bestParent].push(neg.halfEdges);
      holeSamplesByFace[bestParent].push(neg.sample);
    }
  }

  // 8. Build PlanarFace objects with stable keys & guaranteed interior points
  const faces: PlanarFace[] = [];
  const faceByKey = new Map<string, PlanarFace>();
  const usedKeys = new Map<string, number>();

  for (let i = 0; i < positiveCycles.length; i++) {
    const pos = positiveCycles[i];
    const holes = holesByFace[i];
    const holeSamples = holeSamplesByFace[i];
    let netArea = pos.signedArea;
    for (const h of holes) {
      netArea += computeCycleSignedArea(h, halfEdges, edges, vertices);
    }
    if (netArea < MIN_FACE_AREA) continue;

    const interiorPoint = findGuaranteedInteriorPoint(pos.sample, holeSamples, pos.bbox);
    let cx = 0;
    let cy = 0;
    for (const pt of pos.sample) {
      cx += pt.x;
      cy += pt.y;
    }
    const centroid = {
      x: cx / Math.max(1, pos.sample.length),
      y: cy / Math.max(1, pos.sample.length),
    };

    const baseKey = `${Math.round(interiorPoint.x * 2)}:${Math.round(interiorPoint.y * 2)}:${Math.round(netArea)}`;
    const dupCount = usedKeys.get(baseKey) ?? 0;
    usedKeys.set(baseKey, dupCount + 1);
    const key = dupCount === 0 ? baseKey : `${baseKey}#${dupCount}`;

    const pathParts = [cycleToSvgPath(pos.halfEdges, halfEdges, edges, vertices)];
    for (const h of holes) {
      pathParts.push(cycleToSvgPath(h, halfEdges, edges, vertices));
    }

    const face: PlanarFace = {
      id: faces.length,
      key,
      outerHalfEdges: pos.halfEdges,
      holeHalfEdges: holes,
      area: netArea,
      centroid,
      interiorPoint,
      bbox: pos.bbox,
      outerSample: pos.sample,
      holeSamples,
      svgPath: pathParts.join(' '),
    };
    faces.push(face);
    faceByKey.set(key, face);
  }

  // Sort faces from largest to smallest? No: smallest first for hit-test priority on nested zones
  faces.sort((a, b) => a.area - b.area);

  // Snap nodes: vertices inside artboard bounds + artboard center
  const snapNodes: Point2D[] = vertices
    .filter((v) => v.x >= -10 && v.x <= ARTBOARD_SIZE + 10 && v.y >= -10 && v.y <= ARTBOARD_SIZE + 10)
    .map((v) => ({ x: roundN(v.x), y: roundN(v.y) }));

  return {
    vertices,
    edges,
    halfEdges,
    faces,
    faceByKey,
    snapNodes,
    curves,
  };
}

/** Find the planar face containing a point (x, y) in artboard space */
export function hitTestFace(graph: PlanarGraph, p: Point2D): PlanarFace | null {
  for (const face of graph.faces) {
    if (
      p.x < face.bbox.minX - 0.5 ||
      p.x > face.bbox.maxX + 0.5 ||
      p.y < face.bbox.minY - 0.5 ||
      p.y > face.bbox.maxY + 0.5
    ) {
      continue;
    }
    if (!pointInPolygon(p, face.outerSample)) continue;
    let inHole = false;
    for (const h of face.holeSamples) {
      if (pointInPolygon(p, h)) {
        inHole = true;
        break;
      }
    }
    if (!inHole) return face;
  }
  return null;
}

interface UnifiedEdge {
  kind: 'segment' | 'arc';
  from: Point2D;
  to: Point2D;
  cx?: number;
  cy?: number;
  r?: number;
  startAngle?: number;
  signedSweep?: number;
}

function edgeLength(e: UnifiedEdge): number {
  if (e.kind === 'segment') return dist(e.from, e.to);
  return Math.abs(e.signedSweep!) * e.r!;
}

function edgeStartTangent(e: UnifiedEdge): Point2D {
  if (e.kind === 'segment') {
    const l = Math.max(1e-6, dist(e.from, e.to));
    return { x: (e.to.x - e.from.x) / l, y: (e.to.y - e.from.y) / l };
  }
  const dir = e.signedSweep! > 0 ? 1 : -1;
  const a = e.startAngle! + (dir * Math.PI) / 2;
  return { x: Math.cos(a), y: Math.sin(a) };
}

function edgeEndTangent(e: UnifiedEdge): Point2D {
  if (e.kind === 'segment') {
    const l = Math.max(1e-6, dist(e.from, e.to));
    return { x: (e.to.x - e.from.x) / l, y: (e.to.y - e.from.y) / l };
  }
  const dir = e.signedSweep! > 0 ? 1 : -1;
  const a = e.startAngle! + e.signedSweep! + (dir * Math.PI) / 2;
  return { x: Math.cos(a), y: Math.sin(a) };
}

function pointAtDistanceFromStart(e: UnifiedEdge, d: number): Point2D {
  if (e.kind === 'segment') {
    const l = Math.max(1e-6, dist(e.from, e.to));
    const t = Math.min(1, Math.max(0, d / l));
    return { x: e.from.x + (e.to.x - e.from.x) * t, y: e.from.y + (e.to.y - e.from.y) * t };
  }
  const deltaA = (d / e.r!) * (e.signedSweep! > 0 ? 1 : -1);
  return pointOnArc(e.cx!, e.cy!, e.r!, e.startAngle! + deltaA);
}

function pointAtDistanceFromEnd(e: UnifiedEdge, d: number): Point2D {
  if (e.kind === 'segment') {
    const l = Math.max(1e-6, dist(e.from, e.to));
    const t = Math.min(1, Math.max(0, 1 - d / l));
    return { x: e.from.x + (e.to.x - e.from.x) * t, y: e.from.y + (e.to.y - e.from.y) * t };
  }
  const deltaA = (d / e.r!) * (e.signedSweep! > 0 ? 1 : -1);
  return pointOnArc(e.cx!, e.cy!, e.r!, e.startAngle! + e.signedSweep! - deltaA);
}

/** Merge consecutive collinear segments and co-circular arcs on the same circle */
function simplifyBoundaryLoop(loop: UnifiedEdge[]): UnifiedEdge[] {
  if (loop.length <= 1) return loop;
  const merged: UnifiedEdge[] = [];
  for (const e of loop) {
    if (merged.length === 0) {
      merged.push({ ...e });
      continue;
    }
    const prev = merged[merged.length - 1];
    if (prev.kind === 'segment' && e.kind === 'segment') {
      const t1 = edgeEndTangent(prev);
      const t2 = edgeStartTangent(e);
      if (t1.x * t2.x + t1.y * t2.y > 0.9995) {
        prev.to = e.to;
        continue;
      }
    } else if (
      prev.kind === 'arc' &&
      e.kind === 'arc' &&
      Math.hypot(prev.cx! - e.cx!, prev.cy! - e.cy!) < 0.8 &&
      Math.abs(prev.r! - e.r!) < 0.8 &&
      Math.sign(prev.signedSweep!) === Math.sign(e.signedSweep!) &&
      Math.abs(prev.signedSweep! + e.signedSweep!) < TAU - 0.15
    ) {
      prev.signedSweep = prev.signedSweep! + e.signedSweep!;
      prev.to = e.to;
      continue;
    }
    merged.push({ ...e });
  }
  // Wrap-around merge between last and first
  if (merged.length > 1) {
    const first = merged[0];
    const last = merged[merged.length - 1];
    if (last.kind === 'segment' && first.kind === 'segment') {
      const t1 = edgeEndTangent(last);
      const t2 = edgeStartTangent(first);
      if (t1.x * t2.x + t1.y * t2.y > 0.9995) {
        first.from = last.from;
        merged.pop();
      }
    } else if (
      last.kind === 'arc' &&
      first.kind === 'arc' &&
      Math.hypot(last.cx! - first.cx!, last.cy! - first.cy!) < 0.8 &&
      Math.abs(last.r! - first.r!) < 0.8 &&
      Math.sign(last.signedSweep!) === Math.sign(first.signedSweep!) &&
      Math.abs(last.signedSweep! + first.signedSweep!) < TAU - 0.15
    ) {
      first.from = last.from;
      first.startAngle = last.startAngle;
      first.signedSweep = last.signedSweep! + first.signedSweep!;
      merged.pop();
    }
  }
  return merged;
}

/**
 * Compute the EXACT unified SVG path for a set of merged planar faces (Illustrator Shape Builder).
 * Cancels all shared internal half-edges, chains remaining boundaries into clean closed loops,
 * simplifies collinear/co-circular edges, and optionally applies dynamic corner rounding.
 */
export function buildUnifiedShapePath(
  graph: PlanarGraph,
  faceKeys: string[],
  cornerRadius = 0,
): string {
  const activeHalfEdges = new Set<number>();

  for (const key of faceKeys) {
    const face = graph.faceByKey.get(key);
    if (!face) continue;
    for (const heId of face.outerHalfEdges) {
      activeHalfEdges.add(heId);
    }
    for (const hole of face.holeHalfEdges) {
      for (const heId of hole) {
        activeHalfEdges.add(heId);
      }
    }
  }

  // Cancel all twin pairs (internal shared edges between adjacent merged cells!)
  const boundaryHalfEdges: number[] = [];
  for (const heId of activeHalfEdges) {
    const he = graph.halfEdges[heId];
    if (!activeHalfEdges.has(he.twin)) {
      boundaryHalfEdges.push(heId);
    }
  }
  if (boundaryHalfEdges.length === 0) return '';

  // Map starting vertex -> remaining outgoing boundary half-edges
  const outMap = new Map<number, number[]>();
  for (const heId of boundaryHalfEdges) {
    const from = graph.halfEdges[heId].from;
    const list = outMap.get(from);
    if (list) list.push(heId);
    else outMap.set(from, [heId]);
  }

  const used = new Set<number>();
  const svgSubpaths: string[] = [];

  for (const startHeId of boundaryHalfEdges) {
    if (used.has(startHeId)) continue;
    const rawLoop: UnifiedEdge[] = [];
    let curId = startHeId;
    let safety = 0;

    while (!used.has(curId) && safety < boundaryHalfEdges.length + 4) {
      used.add(curId);
      const he = graph.halfEdges[curId];
      const edge = graph.edges[he.edgeId];
      const fromV = graph.vertices[he.from];
      const toV = graph.vertices[he.to];
      if (edge.kind === 'segment') {
        rawLoop.push({
          kind: 'segment',
          from: { x: fromV.x, y: fromV.y },
          to: { x: toV.x, y: toV.y },
        });
      } else {
        const startA = he.forward ? edge.startAngle! : normAngle(edge.startAngle! + edge.sweepAngle!);
        const signedSweep = he.forward ? edge.sweepAngle! : -edge.sweepAngle!;
        rawLoop.push({
          kind: 'arc',
          from: { x: fromV.x, y: fromV.y },
          to: { x: toV.x, y: toV.y },
          cx: edge.cx,
          cy: edge.cy,
          r: edge.r,
          startAngle: startA,
          signedSweep,
        });
      }

      const candidates = (outMap.get(he.to) ?? []).filter((id) => !used.has(id));
      if (candidates.length === 0) break;
      if (candidates.length === 1) {
        curId = candidates[0];
      } else {
        // Pinch vertex: pick tightest left turn relative to incoming twin angle
        const twinAngle = graph.halfEdges[he.twin].outAngle;
        let bestId = candidates[0];
        let bestDelta = Infinity;
        for (const cid of candidates) {
          const delta = normAngle(twinAngle - graph.halfEdges[cid].outAngle);
          if (delta > 1e-5 && delta < bestDelta) {
            bestDelta = delta;
            bestId = cid;
          }
        }
        curId = bestId;
      }
      safety++;
    }

    const loop = simplifyBoundaryLoop(rawLoop);
    if (loop.length === 0) continue;

    if (cornerRadius <= 0.4 || loop.length < 2) {
      const parts = [`M ${roundN(loop[0].from.x)} ${roundN(loop[0].from.y)}`];
      for (const e of loop) {
        if (e.kind === 'segment') {
          parts.push(`L ${roundN(e.to.x)} ${roundN(e.to.y)}`);
        } else {
          const r = roundN(e.r!);
          const largeArc = Math.abs(e.signedSweep!) > Math.PI + 1e-4 ? 1 : 0;
          const sweepFlag = e.signedSweep! > 0 ? 1 : 0;
          parts.push(`A ${r} ${r} 0 ${largeArc} ${sweepFlag} ${roundN(e.to.x)} ${roundN(e.to.y)}`);
        }
      }
      parts.push('Z');
      svgSubpaths.push(parts.join(' '));
      continue;
    }

    // Dynamic corner rounding along unified boundary loop
    const n = loop.length;
    const trimAtVertex: number[] = new Array(n).fill(0);
    for (let i = 0; i < n; i++) {
      const prev = loop[(i - 1 + n) % n];
      const next = loop[i];
      const tIn = edgeEndTangent(prev);
      const tOut = edgeStartTangent(next);
      const dot = Math.max(-1, Math.min(1, tIn.x * tOut.x + tIn.y * tOut.y));
      // Only round real corners (> 8 deg bend)
      if (dot > 0.99) {
        trimAtVertex[i] = 0;
      } else {
        const maxTrim = Math.min(edgeLength(prev) * 0.42, edgeLength(next) * 0.42);
        trimAtVertex[i] = Math.min(cornerRadius, maxTrim);
      }
    }

    const startPt = trimAtVertex[0] > 0.2 ? pointAtDistanceFromStart(loop[0], trimAtVertex[0]) : loop[0].from;
    const parts: string[] = [`M ${roundN(startPt.x)} ${roundN(startPt.y)}`];

    for (let i = 0; i < n; i++) {
      const e = loop[i];
      const nextIdx = (i + 1) % n;
      const trimStart = trimAtVertex[i];
      const trimEnd = trimAtVertex[nextIdx];
      const endPt = trimEnd > 0.2 ? pointAtDistanceFromEnd(e, trimEnd) : e.to;

      if (e.kind === 'segment') {
        parts.push(`L ${roundN(endPt.x)} ${roundN(endPt.y)}`);
      } else {
        const totalLen = edgeLength(e);
        const remainSweep = e.signedSweep! * Math.max(0.01, (totalLen - trimStart - trimEnd) / Math.max(1e-6, totalLen));
        const r = roundN(e.r!);
        const largeArc = Math.abs(remainSweep) > Math.PI + 1e-4 ? 1 : 0;
        const sweepFlag = remainSweep > 0 ? 1 : 0;
        parts.push(`A ${r} ${r} 0 ${largeArc} ${sweepFlag} ${roundN(endPt.x)} ${roundN(endPt.y)}`);
      }

      if (trimEnd > 0.2) {
        const nextEdge = loop[nextIdx];
        const cornerPt = e.to;
        const resumePt = pointAtDistanceFromStart(nextEdge, trimEnd);
        parts.push(
          `Q ${roundN(cornerPt.x)} ${roundN(cornerPt.y)} ${roundN(resumePt.x)} ${roundN(resumePt.y)}`,
        );
      }
    }
    parts.push('Z');
    svgSubpaths.push(parts.join(' '));
  }

  return svgSubpaths.join(' ');
}

/** Find nearest snap node within threshold px (in artboard coordinates) */
export function findNearestSnapNode(
  nodes: Point2D[],
  p: Point2D,
  threshold = 24,
): Point2D | null {
  let best: Point2D | null = null;
  let bestD = threshold;
  for (const n of nodes) {
    const d = Math.hypot(n.x - p.x, n.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  return best;
}

/** Sample all planar faces crossed by a drag polyline (Shape Builder stroke) */
export function collectFacesAlongPolyline(graph: PlanarGraph, points: Point2D[]): PlanarFace[] {
  const seen = new Set<string>();
  const out: PlanarFace[] = [];
  const check = (p: Point2D): void => {
    const f = hitTestFace(graph, p);
    if (f && !seen.has(f.key)) {
      seen.add(f.key);
      out.push(f);
    }
  };
  for (let i = 0; i < points.length; i++) {
    check(points[i]);
    if (i + 1 < points.length) {
      const a = points[i];
      const b = points[i + 1];
      const d = dist(a, b);
      const steps = Math.max(1, Math.ceil(d / 8));
      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        check({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      }
    }
  }
  return out;
}

/** Convert ConstructionCurve to SVG path for grid / blueprint rendering */
export function curveToSvgPath(c: ConstructionCurve): string {
  if (c.kind === 'segment') {
    return `M ${roundN(c.x1)} ${roundN(c.y1)} L ${roundN(c.x2)} ${roundN(c.y2)}`;
  }
  if (c.sweepAngle >= TAU - 1e-4) {
    const x1 = roundN(c.cx + c.r);
    const x2 = roundN(c.cx - c.r);
    const y = roundN(c.cy);
    const r = roundN(c.r);
    return `M ${x1} ${y} A ${r} ${r} 0 1 1 ${x2} ${y} A ${r} ${r} 0 1 1 ${x1} ${y}`;
  }
  const p1 = pointOnArc(c.cx, c.cy, c.r, c.startAngle);
  const p2 = pointOnArc(c.cx, c.cy, c.r, c.startAngle + c.sweepAngle);
  const r = roundN(c.r);
  const largeArc = c.sweepAngle > Math.PI + 1e-4 ? 1 : 0;
  return `M ${roundN(p1.x)} ${roundN(p1.y)} A ${r} ${r} 0 ${largeArc} 1 ${roundN(p2.x)} ${roundN(p2.y)}`;
}

/**
 * Split a list of face keys into edge-adjacent connected components using the planar half-edge graph.
 * Any face key not present in the current graph is preserved untouched.
 */
export function splitIntoConnectedFaceComponents(
  graph: PlanarGraph,
  faceKeys: string[],
): string[][] {
  const uniqueKeys = Array.from(new Set(faceKeys));
  if (uniqueKeys.length <= 1) return uniqueKeys.length === 1 ? [uniqueKeys] : [];

  const validKeys: string[] = [];
  const unknownKeys: string[] = [];
  const heToFace = new Map<number, string>();

  for (const key of uniqueKeys) {
    const face = graph.faceByKey.get(key);
    if (!face) {
      unknownKeys.push(key);
      continue;
    }
    validKeys.push(key);
    for (const heId of face.outerHalfEdges) {
      heToFace.set(heId, key);
    }
    for (const hole of face.holeHalfEdges) {
      for (const heId of hole) {
        heToFace.set(heId, key);
      }
    }
  }

  const adj = new Map<string, string[]>();
  for (const key of validKeys) adj.set(key, []);

  for (const key of validKeys) {
    const face = graph.faceByKey.get(key)!;
    const neighbors = adj.get(key)!;
    const checkHe = (heId: number) => {
      const twin = graph.halfEdges[heId]?.twin;
      if (twin === undefined) return;
      const nb = heToFace.get(twin);
      if (nb && nb !== key) {
        neighbors.push(nb);
      }
    };
    for (const heId of face.outerHalfEdges) checkHe(heId);
    for (const hole of face.holeHalfEdges) {
      for (const heId of hole) checkHe(heId);
    }
  }

  const visited = new Set<string>();
  const components: string[][] = [];

  for (const startKey of validKeys) {
    if (visited.has(startKey)) continue;
    const comp: string[] = [];
    const queue = [startKey];
    visited.add(startKey);
    while (queue.length > 0) {
      const cur = queue.shift()!;
      comp.push(cur);
      for (const nb of adj.get(cur) ?? []) {
        if (!visited.has(nb)) {
          visited.add(nb);
          queue.push(nb);
        }
      }
    }
    components.push(comp);
  }

  if (unknownKeys.length > 0) {
    components.push(unknownKeys);
  }
  return components;
}

/**
 * Paint individual grid cells (`targetFaceKeys`) with `fillColor` without recoloring
 * the rest of any merged block they belonged to.
 * - Extracts each painted cell cleanly from differently-colored shapes (splitting islands if needed).
 * - Coalesces edge-adjacent cells sharing the exact same color into seamless unified contours.
 */
export function paintFacesPerCell(
  shapes: MergedLogoShape[],
  graph: PlanarGraph,
  targetFaceKeys: string[],
  fillColor: string,
  createId: () => string,
): MergedLogoShape[] {
  const uniqueTargets = Array.from(new Set(targetFaceKeys));
  if (uniqueTargets.length === 0) return shapes;

  const targetSet = new Set(uniqueTargets);
  const normColor = fillColor.trim().toLowerCase();

  const alreadySameColor = new Set<string>();
  for (const s of shapes) {
    if (s.fill.trim().toLowerCase() === normColor) {
      for (const k of s.faceKeys) alreadySameColor.add(k);
    }
  }
  if (uniqueTargets.every((k) => alreadySameColor.has(k))) {
    return shapes;
  }

  const otherColorShapes: MergedLogoShape[] = [];
  const sameColorPool: string[] = [];
  const sameColorExistingIds: Array<{ id: string; keys: Set<string> }> = [];

  for (const s of shapes) {
    const isSameStyle =
      s.fill.trim().toLowerCase() === normColor &&
      Math.abs(s.opacity - 1) < 1e-4 &&
      s.cornerRadius === 0;

    if (isSameStyle) {
      for (const k of s.faceKeys) sameColorPool.push(k);
      sameColorExistingIds.push({ id: s.id, keys: new Set(s.faceKeys) });
    } else {
      const remaining = s.faceKeys.filter((k) => !targetSet.has(k));
      if (remaining.length === 0) continue;
      if (remaining.length === s.faceKeys.length) {
        otherColorShapes.push(s);
      } else {
        const comps = splitIntoConnectedFaceComponents(graph, remaining);
        comps.forEach((comp, idx) => {
          otherColorShapes.push({
            ...s,
            id: idx === 0 ? s.id : createId(),
            faceKeys: comp,
          });
        });
      }
    }
  }

  for (const k of uniqueTargets) {
    sameColorPool.push(k);
  }

  const mergedComps = splitIntoConnectedFaceComponents(graph, sameColorPool);
  const usedIds = new Set<string>();
  const sameColorShapes: MergedLogoShape[] = mergedComps.map((comp) => {
    let reuseId: string | null = null;
    for (const prev of sameColorExistingIds) {
      if (!usedIds.has(prev.id) && comp.some((k) => prev.keys.has(k))) {
        reuseId = prev.id;
        usedIds.add(prev.id);
        break;
      }
    }
    return {
      id: reuseId ?? createId(),
      faceKeys: comp,
      fill: fillColor,
      opacity: 1,
      cornerRadius: 0,
    };
  });

  return [...otherColorShapes, ...sameColorShapes];
}

/**
 * Shape Builder merge: merges swept `incomingFaceKeys` (plus overlapped shapes) and seamlessly
 * coalesces edge-adjacent shapes of the same active color to prevent subpixel SVG seams.
 */
export function mergeFacesSeamless(
  shapes: MergedLogoShape[],
  graph: PlanarGraph,
  incomingFaceKeys: string[],
  fillColor: string,
  createId: () => string,
): MergedLogoShape[] {
  const uniqueIncoming = Array.from(new Set(incomingFaceKeys));
  if (uniqueIncoming.length === 0) return shapes;

  const incomingSet = new Set(uniqueIncoming);
  const normColor = fillColor.trim().toLowerCase();

  const untouched: MergedLogoShape[] = [];
  const mergedKeys = new Set<string>(uniqueIncoming);

  for (const s of shapes) {
    const overlaps = s.faceKeys.some((k) => incomingSet.has(k));
    if (overlaps) {
      for (const k of s.faceKeys) mergedKeys.add(k);
    } else {
      untouched.push(s);
    }
  }

  const otherColorShapes: MergedLogoShape[] = [];
  const sameColorKeys = new Set<string>(mergedKeys);
  const sameColorExistingIds: Array<{ id: string; keys: Set<string> }> = [];

  for (const s of untouched) {
    const isSameStyle =
      s.fill.trim().toLowerCase() === normColor &&
      Math.abs(s.opacity - 1) < 1e-4 &&
      s.cornerRadius === 0;
    if (isSameStyle) {
      for (const k of s.faceKeys) sameColorKeys.add(k);
      sameColorExistingIds.push({ id: s.id, keys: new Set(s.faceKeys) });
    } else {
      otherColorShapes.push(s);
    }
  }

  const comps = splitIntoConnectedFaceComponents(graph, Array.from(sameColorKeys));
  const usedIds = new Set<string>();
  const sameColorShapes: MergedLogoShape[] = comps.map((comp) => {
    let reuseId: string | null = null;
    for (const prev of sameColorExistingIds) {
      if (!usedIds.has(prev.id) && comp.some((k) => prev.keys.has(k))) {
        reuseId = prev.id;
        usedIds.add(prev.id);
        break;
      }
    }
    return {
      id: reuseId ?? createId(),
      faceKeys: comp,
      fill: fillColor,
      opacity: 1,
      cornerRadius: 0,
    };
  });

  return [...otherColorShapes, ...sameColorShapes];
}

/** Create a starter signature geometric logo mark on a preset so users immediately see an example when desired */
export function buildDefaultStarterPrimitives(): PrimitiveShape[] {
  return [];
}
