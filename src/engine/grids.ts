import type {
  GridConfig,
  GridFamilyId,
  GridParamKey,
  GridParams,
  Point2D,
  PrimitiveShape,
} from '@/types/project';
import {
  ARTBOARD_CENTER,
  TAU,
  type ConstructionCurve,
  rotateCurve,
} from './geometry';
import { PACK_GRIDS, type GridComplexity, type PackGridEntry } from './packGridsData';

export type { GridComplexity };

export interface GridPreset {
  id: string;
  family: GridFamilyId;
  subSeries: string;
  nameFr: string;
  nameEn: string;
  descriptionFr: string;
  descriptionEn: string;
  tags: string;
  complexity: GridComplexity;
  curveCount: number;
  isParametric: boolean;
  defaults: GridParams;
  /** Exact parameters that genuinely affect this preset's curves (all others are greyed out) */
  supportedParams: ReadonlyArray<GridParamKey>;
}

export const DEFAULT_GRID_PARAMS: GridParams = {
  density: 4,
  subdivisions: 1,
  angle: 30,
  rotation: 0,
  scale: 1,
  circlesCount: 3,
  margin: 115,
  aspectRatio: 0.84,
  includeDiagonals: false,
  includeCircles: false,
  includeCenterAxes: true,
};

function params(overrides: Partial<GridParams>): GridParams {
  return { ...DEFAULT_GRID_PARAMS, ...overrides };
}

export const GRID_FAMILIES: GridFamilyId[] = [
  'square',
  'circle',
  'emblem',
  'pin',
  'diamond',
  'triangle',
  'polygon',
  'star',
  'golden',
  'free',
];

export interface SubSeriesMeta {
  id: string;
  labelFr: string;
  labelEn: string;
}

export const SUB_SERIES_LABELS: Record<string, { fr: string; en: string }> = {
  // Square
  essential: { fr: 'Essentiels', en: 'Essentials' },
  matrix: { fr: 'Matrices', en: 'Matrices' },
  'diamond-overlay': { fr: 'Carré + Losange', en: 'Square + Diamond' },
  ribbon: { fr: 'Ruban oblique', en: 'Oblique Ribbon' },
  // Circle
  'square-circle': { fr: 'Carré + Cercle', en: 'Square + Circle' },
  'twin-rings': { fr: 'Double Anneaux', en: 'Twin Rings' },
  trinity: { fr: 'Trinité', en: 'Trinity' },
  starburst: { fr: 'Axes 45°', en: '45° Axes' },
  banded: { fr: 'Bandes', en: 'Banded' },
  // Emblem / Shield
  faceted: { fr: 'Facettes V', en: 'Faceted V' },
  'tri-circle': { fr: 'Tri-Cercles', en: 'Tri-Circle' },
  orbits: { fr: 'Orbites', en: 'Orbits' },
  // Pin
  'pin-45': { fr: 'Pin 45°', en: '45° Pin' },
  'pin-arch': { fr: 'Arche / D', en: 'Arch / D' },
  // Diamond
  gem: { fr: 'Diamant taillé', en: 'Cut Gem' },
  // Triangle
  woven: { fr: 'Tressé 60°', en: '60° Woven' },
  chevron: { fr: 'Chevrons & Ailes', en: 'Chevrons & Wings' },
  // Polygon
  'iso-parametric': { fr: 'Iso modulaires', en: 'Modular Iso' },
  'hex-woven': { fr: 'Hexagone tressé', en: 'Woven Hex' },
  'iso-cube': { fr: 'Cube Iso', en: 'Iso Cube' },
  // Star
  star: { fr: 'Étoiles', en: 'Stars' },
  // Golden & Iconic
  'golden-ratio': { fr: 'Nombre d’Or φ', en: 'Golden Ratio φ' },
  sacred: { fr: 'Sacrée', en: 'Sacred' },
  appicon: { fr: 'Icône App', en: 'App Icon' },
  // Free
  custom: { fr: 'Sur mesure', en: 'Custom' },
};

/** Backward-compatible mapping for projects saved with retired preset IDs */
const LEGACY_PRESET_ALIASES: Record<string, string> = {
  'sq-3x3': 'sq-pure-3',
  'sq-4x4': 'sq-pure-4',
  'sq-6x6': 'sq-pure-6',
  'sq-8x8': 'sq-pure-8',
  'sq-diamond-overlay': 'pack-square-13',
  'sq-italic-strips': 'pack-square-21',
  'circ-square-matrix': 'pack-circle-01',
  'circ-twin-rings': 'pack-circle-13',
  'circ-triple-trinity': 'pack-circle-21',
  'circ-starburst': 'pack-circle-31',
  'circ-vertical-bars': 'pack-circle-41',
  'circ-polar': 'pack-circle-33',
  'shield-angular-chevron': 'pack-shield-01',
  'shield-tri-circle': 'pack-shield-05',
  'shield-orbit-wings': 'pack-shield-13',
  'emblem-shield': 'pack-shield-01',
  'emblem-shield-ogive': 'pack-shield-02',
  'emblem-crest': 'pack-shield-03',
  'emblem-seal': 'pack-shield-14',
  'emblem-octagon': 'pack-polygon-01',
  'emblem-ribbon': 'pack-diamond-01',
  'pin-teardrop': 'pack-pin-01',
  'pin-rounded-d': 'pack-pin-06',
  'pin-drop-flame': 'pack-pin-03',
  'dia-cut-gem': 'pack-diamond-01',
  'dia-lattice': 'pack-square-09',
  'dia-banner': 'pack-diamond-03',
  'tri-banded-penrose': 'pack-triangle-01',
  'tri-pyramid-chevron': 'pack-triangle-10',
  'tri-equi': 'tri-equilateral',
  'tri-diamond': 'pack-diamond-02',
  'tri-chevron': 'pack-triangle-11',
  'tri-twin-peaks': 'pack-triangle-12',
  'iso-cube': 'iso-hex-matrix',
  'iso-ribbon': 'iso-hex-matrix',
  'iso-steep': 'iso-cube-block',
  'hex-crystal': 'pack-polygon-01',
  'hex-honeycomb': 'pack-polygon-02',
  'hex-concentric': 'pack-polygon-03',
  'poly-octagon-grid': 'pack-polygon-04',
  'star-faceted': 'pack-star-01',
  'star-striped': 'pack-star-02',
  'star-banded-rays': 'pack-star-04',
  'star-8point': 'pack-star-03',
  'sacred-concentric': 'pack-circle-31',
  'sacred-flower': 'sacred-seed',
  'polar-8': 'pack-circle-31',
  'polar-12': 'pack-circle-34',
  'polar-6': 'pack-polygon-01',
  'mono-s-curve': 'pack-circle-14',
  'mono-capital': 'sq-pure-6',
  'mono-interlock': 'pack-square-14',
  'iconic-bauhaus': 'sq-diagonals',
  'iconic-pixel': 'sq-pure-6',
  'free-canvas': 'free-blank',
  'free-duet': 'pack-circle-11',
};

const PACK_GRID_MAP = new Map<string, PackGridEntry>(
  PACK_GRIDS.map((entry) => [entry.id, entry]),
);

const ESSENTIAL_PARAMETRIC_PRESETS: GridPreset[] = [
  // Essential adjustable Square grids
  {
    id: 'sq-pure-3',
    family: 'square',
    subSeries: 'essential',
    nameFr: 'Carrés 3×3',
    nameEn: 'Pure Squares 3×3',
    descriptionFr: 'Grille carrée pure 3×3 modulable.',
    descriptionEn: 'Clean adjustable 3×3 square grid.',
    tags: 'carre 3x3 simple modulaire suisse square',
    complexity: 'simple',
    curveCount: 8,
    isParametric: true,
    defaults: params({ density: 3, includeDiagonals: false, includeCircles: false, margin: 120 }),
    supportedParams: ['density', 'rotation', 'scale', 'includeDiagonals', 'includeCircles', 'circlesCount'],
  },
  {
    id: 'sq-pure-4',
    family: 'square',
    subSeries: 'essential',
    nameFr: 'Carrés 4×4',
    nameEn: 'Pure Squares 4×4',
    descriptionFr: 'Grille carrée 4×4 polyvalente pour signes géométriques.',
    descriptionEn: 'Classic adjustable 4×4 square matrix for geometric marks.',
    tags: 'carre 4x4 simple modulaire classique square',
    complexity: 'simple',
    curveCount: 10,
    isParametric: true,
    defaults: params({ density: 4, includeDiagonals: false, includeCircles: false, margin: 115 }),
    supportedParams: ['density', 'rotation', 'scale', 'includeDiagonals', 'includeCircles', 'circlesCount'],
  },
  {
    id: 'sq-pure-6',
    family: 'square',
    subSeries: 'essential',
    nameFr: 'Carrés 6×6',
    nameEn: 'Pure Squares 6×6',
    descriptionFr: 'Trame suisse 6×6 modulable pour icônes et monogrammes.',
    descriptionEn: 'Crisp Swiss 6×6 grid for icons and monograms.',
    tags: 'carre 6x6 suisse pixel icone square',
    complexity: 'simple',
    curveCount: 14,
    isParametric: true,
    defaults: params({ density: 6, includeDiagonals: false, includeCircles: false, margin: 110 }),
    supportedParams: ['density', 'rotation', 'scale', 'includeDiagonals', 'includeCircles', 'circlesCount'],
  },
  {
    id: 'sq-pure-8',
    family: 'square',
    subSeries: 'essential',
    nameFr: 'Carrés 8×8',
    nameEn: 'Pure Squares 8×8',
    descriptionFr: 'Trame fine 8×8 modulable pour logos détaillés.',
    descriptionEn: 'High-precision adjustable 8×8 square matrix.',
    tags: 'carre 8x8 fin pixel modulaire square',
    complexity: 'simple',
    curveCount: 18,
    isParametric: true,
    defaults: params({ density: 8, includeDiagonals: false, includeCircles: false, margin: 105 }),
    supportedParams: ['density', 'rotation', 'scale', 'includeDiagonals', 'includeCircles', 'circlesCount'],
  },
  {
    id: 'sq-diagonals',
    family: 'square',
    subSeries: 'essential',
    nameFr: 'Carrés & Diagonales',
    nameEn: 'Squares & Diagonals',
    descriptionFr: 'Trame carrée croisée par diagonales à 45°.',
    descriptionEn: 'Modular square lattice crossed by 45° diagonals.',
    tags: 'carre diagonales 45 facettes bauhaus square',
    complexity: 'medium',
    curveCount: 24,
    isParametric: true,
    defaults: params({ density: 4, includeDiagonals: true, includeCircles: false, margin: 115 }),
    supportedParams: ['density', 'rotation', 'scale', 'includeCircles', 'circlesCount'],
  },

  // Essential adjustable Triangle grid
  {
    id: 'tri-equilateral',
    family: 'triangle',
    subSeries: 'essential',
    nameFr: 'Trame Équilatérale 60°',
    nameEn: 'Equilateral 60° Grid',
    descriptionFr: 'Réseau triangulaire régulier à densité et angle ajustables.',
    descriptionEn: 'Regular triangular grid with adjustable density and angle.',
    tags: 'triangle equilaterale 60 pyramide modulaire',
    complexity: 'simple',
    curveCount: 15,
    isParametric: true,
    defaults: params({ density: 4, angle: 60, includeCircles: false, margin: 110 }),
    supportedParams: ['density', 'angle', 'rotation', 'scale', 'includeCircles', 'circlesCount'],
  },

  // Essential adjustable Isometric Polygon grids
  {
    id: 'iso-hex-matrix',
    family: 'polygon',
    subSeries: 'iso-parametric',
    nameFr: 'Matrice Iso Hexagone',
    nameEn: 'Isometric Hex Matrix',
    descriptionFr: 'Trame isométrique 3 axes dans un hexagone pour logos 3D.',
    descriptionEn: '3-axis isometric matrix bounded in a hexagon for 3D marks.',
    tags: 'iso isometrique hexagone 3d cube polygone',
    complexity: 'medium',
    curveCount: 28,
    isParametric: true,
    defaults: params({ density: 4, angle: 30, includeCircles: false, margin: 110 }),
    supportedParams: ['density', 'angle', 'rotation', 'scale', 'includeCircles', 'circlesCount'],
  },
  {
    id: 'iso-cube-block',
    family: 'polygon',
    subSeries: 'iso-parametric',
    nameFr: 'Cube Iso 3D',
    nameEn: '3D Isometric Cube',
    descriptionFr: 'Cube isométrique à 3 faces subdivisées pour monogrammes en volume.',
    descriptionEn: 'Subdivided 3-face isometric cube for dimensional marks.',
    tags: 'cube 3d iso isometrique polygone volume',
    complexity: 'medium',
    curveCount: 24,
    isParametric: true,
    defaults: params({ density: 3, angle: 30, margin: 115 }),
    supportedParams: ['density', 'angle', 'rotation', 'scale'],
  },

  // Golden Ratio, Sacred Essentials & App Icon Keylines
  {
    id: 'gold-circles',
    family: 'golden',
    subSeries: 'golden-ratio',
    nameFr: 'Cercles d’Or φ',
    nameEn: 'Golden Circles φ',
    descriptionFr: 'Cercles concentriques et tangents en ratio 1 : 1,618.',
    descriptionEn: 'Concentric and tangent circles scaled by φ (1.618).',
    tags: 'or phi nombre dor golden circles cercles proportion',
    complexity: 'simple',
    curveCount: 11,
    isParametric: true,
    defaults: params({ circlesCount: 4, includeCenterAxes: true, includeDiagonals: false, margin: 110 }),
    supportedParams: ['circlesCount', 'rotation', 'scale', 'includeCenterAxes', 'includeDiagonals'],
  },
  {
    id: 'gold-fibonacci',
    family: 'golden',
    subSeries: 'golden-ratio',
    nameFr: 'Spirale Fibonacci',
    nameEn: 'Fibonacci Spiral',
    descriptionFr: 'Rectangle d’or subdivisé et arcs de spirale Fibonacci.',
    descriptionEn: 'Golden rectangle subdivisions with quarter-arc spiral.',
    tags: 'fibonacci spirale nombre dor phi golden spiral',
    complexity: 'simple',
    curveCount: 16,
    isParametric: true,
    defaults: params({ circlesCount: 5, includeCenterAxes: false, margin: 105 }),
    supportedParams: ['circlesCount', 'rotation', 'scale', 'includeCenterAxes'],
  },
  {
    id: 'gold-matrix',
    family: 'golden',
    subSeries: 'golden-ratio',
    nameFr: 'Matrice φ Croisée',
    nameEn: 'Golden Matrix φ',
    descriptionFr: 'Carré divisé selon la section dorée et ses cercles φ.',
    descriptionEn: 'Square divided by golden section axes and φ circles.',
    tags: 'matrice phi nombre dor proportion golden matrix',
    complexity: 'simple',
    curveCount: 14,
    isParametric: true,
    defaults: params({ circlesCount: 3, includeCircles: true, includeDiagonals: true, includeCenterAxes: false, margin: 115 }),
    supportedParams: ['circlesCount', 'rotation', 'scale', 'includeCircles', 'includeDiagonals', 'includeCenterAxes'],
  },
  {
    id: 'sacred-vesica',
    family: 'golden',
    subSeries: 'sacred',
    nameFr: 'Vesica Piscis',
    nameEn: 'Vesica Piscis',
    descriptionFr: 'Intersection sacrée de deux cercles égaux et axes.',
    descriptionEn: 'Classic overlapping twin circles with center axes.',
    tags: 'vesica piscis sacree cercles oeil petale sacred',
    complexity: 'simple',
    curveCount: 6,
    isParametric: true,
    defaults: params({ circlesCount: 3, includeCenterAxes: true, includeDiagonals: false, margin: 115 }),
    supportedParams: ['circlesCount', 'rotation', 'scale', 'includeCenterAxes', 'includeDiagonals'],
  },
  {
    id: 'sacred-seed',
    family: 'golden',
    subSeries: 'sacred',
    nameFr: 'Graine de Vie',
    nameEn: 'Seed of Life',
    descriptionFr: 'Rosace de cercles tangents pour symboles organiques.',
    descriptionEn: 'Tangent circle rosette for balanced organic emblems.',
    tags: 'graine de vie rosace sacree fleur cercles seed of life',
    complexity: 'simple',
    curveCount: 10,
    isParametric: true,
    defaults: params({ circlesCount: 6, includeCenterAxes: false, margin: 115 }),
    supportedParams: ['circlesCount', 'rotation', 'scale', 'includeCenterAxes'],
  },
  {
    id: 'iconic-squircle',
    family: 'golden',
    subSeries: 'appicon',
    nameFr: 'Gabarit Icône App',
    nameEn: 'App Icon Keylines',
    descriptionFr: 'Grille de repères standard macOS/iOS pour icônes d’applications.',
    descriptionEn: 'Standard Apple/Android app icon keyline grid.',
    tags: 'icone app keylines squircle ios macos gabarit icon',
    complexity: 'simple',
    curveCount: 19,
    isParametric: true,
    defaults: params({ includeDiagonals: true, includeCenterAxes: true, margin: 115 }),
    supportedParams: ['rotation', 'scale', 'includeDiagonals', 'includeCenterAxes'],
  },

  // Free blank board for custom grids
  {
    id: 'free-blank',
    family: 'free',
    subSeries: 'custom',
    nameFr: 'Toile Vierge',
    nameEn: 'Blank Board',
    descriptionFr: 'Cadre minimal pour tracer tes propres cercles, droites et polygones.',
    descriptionEn: 'Minimal reference frame to draw your own custom grid.',
    tags: 'vierge libre sur mesure personnalise blank custom',
    complexity: 'simple',
    curveCount: 6,
    isParametric: true,
    defaults: params({ includeCenterAxes: true, includeDiagonals: false, includeCircles: false, circlesCount: 1, margin: 110 }),
    supportedParams: ['rotation', 'scale', 'includeCenterAxes', 'includeDiagonals', 'includeCircles', 'circlesCount'],
  },
];

const PACK_GRID_PRESETS: GridPreset[] = PACK_GRIDS.map((entry) => ({
  id: entry.id,
  family: entry.family,
  subSeries: entry.subSeries,
  nameFr: entry.nameFr,
  nameEn: entry.nameEn,
  descriptionFr: `${entry.nameFr} (${entry.curveCount} tracés vectoriels).`,
  descriptionEn: `${entry.nameEn} (${entry.curveCount} vector guides).`,
  tags: entry.tags,
  complexity: entry.complexity,
  curveCount: entry.curveCount,
  isParametric: false,
  defaults: params({ rotation: 0, scale: 1, includeCenterAxes: false }),
  supportedParams: ['rotation', 'scale', 'includeCenterAxes'],
}));

/** Complete unified catalog: curated parametric essentials + all 131 exact vector pack grids */
export const GRID_PRESETS: GridPreset[] = [
  ...ESSENTIAL_PARAMETRIC_PRESETS.filter((p) => p.family === 'square'),
  ...PACK_GRID_PRESETS.filter((p) => p.family === 'square'),
  ...PACK_GRID_PRESETS.filter((p) => p.family === 'circle'),
  ...PACK_GRID_PRESETS.filter((p) => p.family === 'emblem'),
  ...PACK_GRID_PRESETS.filter((p) => p.family === 'pin'),
  ...PACK_GRID_PRESETS.filter((p) => p.family === 'diamond'),
  ...ESSENTIAL_PARAMETRIC_PRESETS.filter((p) => p.family === 'triangle'),
  ...PACK_GRID_PRESETS.filter((p) => p.family === 'triangle'),
  ...ESSENTIAL_PARAMETRIC_PRESETS.filter((p) => p.family === 'polygon'),
  ...PACK_GRID_PRESETS.filter((p) => p.family === 'polygon'),
  ...PACK_GRID_PRESETS.filter((p) => p.family === 'star'),
  ...ESSENTIAL_PARAMETRIC_PRESETS.filter((p) => p.family === 'golden'),
  ...ESSENTIAL_PARAMETRIC_PRESETS.filter((p) => p.family === 'free'),
];

const PRESET_BY_ID = new Map<string, GridPreset>(
  GRID_PRESETS.map((preset) => [preset.id, preset]),
);

export function resolvePresetId(presetId: string): string {
  return LEGACY_PRESET_ALIASES[presetId] ?? presetId;
}

export function getPresetById(presetId: string): GridPreset {
  const resolved = resolvePresetId(presetId);
  return PRESET_BY_ID.get(resolved) ?? GRID_PRESETS[1] ?? GRID_PRESETS[0];
}

export function getPresetsByFamily(family: GridFamilyId | 'all'): GridPreset[] {
  if (family === 'all') return GRID_PRESETS;
  return GRID_PRESETS.filter((p) => p.family === family);
}

export function getSubSeriesForFamily(family: GridFamilyId | 'all'): SubSeriesMeta[] {
  const presets = getPresetsByFamily(family);
  const seen = new Set<string>();
  const list: SubSeriesMeta[] = [];
  for (const preset of presets) {
    if (seen.has(preset.subSeries)) continue;
    seen.add(preset.subSeries);
    const meta = SUB_SERIES_LABELS[preset.subSeries];
    list.push({
      id: preset.subSeries,
      labelFr: meta?.fr ?? preset.subSeries,
      labelEn: meta?.en ?? preset.subSeries,
    });
  }
  return list;
}

export function createGridConfig(presetId: string): GridConfig {
  const preset = getPresetById(presetId);
  return {
    family: preset.family,
    presetId: preset.id,
    params: { ...preset.defaults },
  };
}

/**
 * Determine which grid parameter controls are currently ACTIVE for a GridConfig.
 * Any parameter NOT in the returned set should be greyed out / disabled in the UI.
 */
export function getActiveGridParams(config: GridConfig): Set<GridParamKey> {
  const preset = getPresetById(config.presetId);
  const active = new Set<GridParamKey>(preset.supportedParams);
  if (active.has('includeCircles') && active.has('circlesCount') && !config.params.includeCircles) {
    active.delete('circlesCount');
  }
  return active;
}

function addSeg(out: ConstructionCurve[], x1: number, y1: number, x2: number, y2: number): void {
  if (Math.hypot(x2 - x1, y2 - y1) < 1) return;
  out.push({ kind: 'segment', x1, y1, x2, y2 });
}

function addCircle(out: ConstructionCurve[], cx: number, cy: number, r: number): void {
  if (r < 2) return;
  out.push({ kind: 'arc', cx, cy, r, startAngle: 0, sweepAngle: TAU });
}

function addArc(
  out: ConstructionCurve[],
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  sweepAngle: number,
): void {
  if (r < 2 || Math.abs(sweepAngle) < 1e-3) return;
  out.push({ kind: 'arc', cx, cy, r, startAngle, sweepAngle });
}

function addPoly(out: ConstructionCurve[], pts: Point2D[], close = true): void {
  for (let i = 0; i < pts.length - 1; i++) {
    addSeg(out, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
  }
  if (close && pts.length > 2) {
    addSeg(out, pts[pts.length - 1].x, pts[pts.length - 1].y, pts[0].x, pts[0].y);
  }
}

function regularPolygonPoints(cx: number, cy: number, r: number, sides: number, rotRad = -Math.PI / 2): Point2D[] {
  const pts: Point2D[] = [];
  for (let i = 0; i < sides; i++) {
    const a = rotRad + (TAU * i) / sides;
    pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
  }
  return pts;
}

function clipLineToBox(
  px: number,
  py: number,
  dx: number,
  dy: number,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
): [Point2D, Point2D] | null {
  let tMin = -Infinity;
  let tMax = Infinity;
  const check = (p: number, q: number): boolean => {
    if (Math.abs(p) < 1e-9) return q >= 0;
    const r = q / p;
    if (p < 0) {
      if (r > tMax) return false;
      if (r > tMin) tMin = r;
    } else {
      if (r < tMin) return false;
      if (r < tMax) tMax = r;
    }
    return true;
  };
  if (
    check(-dx, px - minX) &&
    check(dx, maxX - px) &&
    check(-dy, py - minY) &&
    check(dy, maxY - py) &&
    tMax - tMin > 1
  ) {
    return [
      { x: px + dx * tMin, y: py + dy * tMin },
      { x: px + dx * tMax, y: py + dy * tMax },
    ];
  }
  return null;
}

function clipLineToConvexPoly(
  px: number,
  py: number,
  dx: number,
  dy: number,
  poly: Point2D[],
): [Point2D, Point2D] | null {
  const ts: number[] = [];
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % n];
    const ex = b.x - a.x;
    const ey = b.y - a.y;
    const denom = dx * ey - dy * ex;
    if (Math.abs(denom) < 1e-9) continue;
    const rx = a.x - px;
    const ry = a.y - py;
    const t = (rx * ey - ry * ex) / denom;
    const u = (rx * dy - ry * dx) / denom;
    if (u >= -1e-4 && u <= 1 + 1e-4) {
      ts.push(t);
    }
  }
  if (ts.length < 2) return null;
  ts.sort((a, b) => a - b);
  const t0 = ts[0];
  const t1 = ts[ts.length - 1];
  if (t1 - t0 < 2) return null;
  return [
    { x: px + dx * t0, y: py + dy * t0 },
    { x: px + dx * t1, y: py + dy * t1 },
  ];
}

/** Build the analytical construction curves for any GridConfig */
export function generateGridCurves(config: GridConfig): ConstructionCurve[] {
  const preset = getPresetById(config.presetId);
  const presetId = preset.id;
  const p = config.params;
  const curves: ConstructionCurve[] = [];
  const cx = ARTBOARD_CENTER;
  const cy = ARTBOARD_CENTER;

  // -------------------------------------------------------------------------
  // PACK VECTOR GRIDS (131 exact grids from logo grids package 1.0)
  // -------------------------------------------------------------------------
  const packEntry = PACK_GRID_MAP.get(presetId);
  if (packEntry) {
    const sc = Math.max(0.55, Math.min(1.2, p.scale));
    const sx = (v: number) => cx + (v - cx) * sc;
    const sy = (v: number) => cy + (v - cy) * sc;

    for (let i = 0; i < packEntry.segs.length; i += 4) {
      addSeg(
        curves,
        sx(packEntry.segs[i]),
        sy(packEntry.segs[i + 1]),
        sx(packEntry.segs[i + 2]),
        sy(packEntry.segs[i + 3]),
      );
    }
    for (let i = 0; i < packEntry.circles.length; i += 3) {
      addCircle(
        curves,
        sx(packEntry.circles[i]),
        sy(packEntry.circles[i + 1]),
        packEntry.circles[i + 2] * sc,
      );
    }
    if (packEntry.arcs) {
      for (let i = 0; i < packEntry.arcs.length; i += 5) {
        addArc(
          curves,
          sx(packEntry.arcs[i]),
          sy(packEntry.arcs[i + 1]),
          packEntry.arcs[i + 2] * sc,
          packEntry.arcs[i + 3],
          packEntry.arcs[i + 4],
        );
      }
    }
    if (p.includeCenterAxes) {
      const halfSpan = 385 * sc;
      addSeg(curves, cx - halfSpan, cy, cx + halfSpan, cy);
      addSeg(curves, cx, cy - halfSpan, cx, cy + halfSpan);
    }
    const rotRad = (p.rotation * Math.PI) / 180;
    if (Math.abs(rotRad) > 1e-4) {
      return curves.map((c) => rotateCurve(c, rotRad, cx, cy));
    }
    return curves;
  }

  // -------------------------------------------------------------------------
  // CURATED PARAMETRIC ESSENTIAL GRIDS
  // -------------------------------------------------------------------------
  const half = Math.max(150, Math.min(440, (ARTBOARD_CENTER - p.margin) * p.scale));
  const minX = ARTBOARD_CENTER - half;
  const maxX = ARTBOARD_CENTER + half;
  const minY = ARTBOARD_CENTER - half;
  const maxY = ARTBOARD_CENTER + half;
  const size = half * 2;

  if (
    presetId === 'sq-pure-3' ||
    presetId === 'sq-pure-4' ||
    presetId === 'sq-pure-6' ||
    presetId === 'sq-pure-8'
  ) {
    const n = Math.max(2, Math.min(10, Math.round(p.density)));
    const step = size / n;
    for (let i = 0; i <= n; i++) {
      const pos = minX + i * step;
      addSeg(curves, pos, minY, pos, maxY);
      addSeg(curves, minX, minY + i * step, maxX, minY + i * step);
    }
    if (p.includeDiagonals) {
      addSeg(curves, minX, minY, maxX, maxY);
      addSeg(curves, maxX, minY, minX, maxY);
      if (n >= 4) {
        addSeg(curves, cx, minY, maxX, cy);
        addSeg(curves, maxX, cy, cx, maxY);
        addSeg(curves, cx, maxY, minX, cy);
        addSeg(curves, minX, cy, cx, minY);
      }
    }
    if (p.includeCircles) {
      const count = Math.max(1, Math.min(5, Math.round(p.circlesCount)));
      for (let i = 1; i <= count; i++) {
        addCircle(curves, cx, cy, (half * i) / count);
      }
    }
  } else if (presetId === 'sq-diagonals') {
    const n = Math.max(2, Math.min(8, Math.round(p.density)));
    const step = size / n;
    for (let i = 0; i <= n; i++) {
      const pos = minX + i * step;
      addSeg(curves, pos, minY, pos, maxY);
      addSeg(curves, minX, minY + i * step, maxX, minY + i * step);
    }
    for (let i = -n + 1; i < n; i++) {
      const c1 = clipLineToBox(cx + i * step, cy, 1, 1, minX, maxX, minY, maxY);
      if (c1) addSeg(curves, c1[0].x, c1[0].y, c1[1].x, c1[1].y);
      const c2 = clipLineToBox(cx + i * step, cy, 1, -1, minX, maxX, minY, maxY);
      if (c2) addSeg(curves, c2[0].x, c2[0].y, c2[1].x, c2[1].y);
    }
    if (p.includeCircles) {
      const count = Math.max(1, Math.min(4, Math.round(p.circlesCount)));
      for (let i = 1; i <= count; i++) {
        addCircle(curves, cx, cy, (half * i) / count);
      }
    }
  } else if (presetId === 'tri-equilateral') {
    const n = Math.max(2, Math.min(7, Math.round(p.density)));
    const angleDeg = Math.max(20, Math.min(75, p.angle));
    const aRad = (angleDeg * Math.PI) / 180;
    const rawH = size * 0.5 * Math.tan(aRad);
    const triH = Math.min(size * 0.96, Math.max(size * 0.34, rawH));
    const triW = Math.min(size * 0.98, Math.max(size * 0.42, (triH / Math.tan(aRad)) * 2));
    const topY = cy - triH / 2;
    const botY = cy + triH / 2;
    const leftX = cx - triW / 2;
    const rightX = cx + triW / 2;

    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const y = topY + t * triH;
      const rowHalf = (triW / 2) * t;
      if (rowHalf > 1) addSeg(curves, cx - rowHalf, y, cx + rowHalf, y);

      const bx = leftX + t * triW;
      const lx = cx - (triW / 2) * (1 - t);
      const ly = topY + (1 - t) * triH;
      addSeg(curves, bx, botY, lx, ly);

      const rx = cx + (triW / 2) * (1 - t);
      const ry = topY + (1 - t) * triH;
      addSeg(curves, rightX - t * triW, botY, rx, ry);
    }
    if (p.includeCircles) {
      const count = Math.max(1, Math.min(5, Math.round(p.circlesCount)));
      for (let i = 1; i <= count; i++) {
        addCircle(curves, cx, cy + triH * 0.16, (triW * 0.28 * i) / count);
      }
    }
  } else if (presetId === 'iso-hex-matrix') {
    const n = Math.max(2, Math.min(6, Math.round(p.density)));
    const angleRad = (Math.max(15, Math.min(55, p.angle)) * Math.PI) / 180;
    const hexFrame = regularPolygonPoints(cx, cy, half, 6, -Math.PI / 2);
    addPoly(curves, hexFrame);

    const stepX = (half * Math.cos(Math.PI / 6) * 2) / n;
    const halfN = Math.ceil(n / 2);
    for (let i = -halfN; i <= halfN; i++) {
      const x = cx + i * stepX;
      const clipped = clipLineToConvexPoly(x, cy, 0, 1, hexFrame);
      if (clipped) addSeg(curves, clipped[0].x, clipped[0].y, clipped[1].x, clipped[1].y);
    }
    const dx = Math.cos(angleRad);
    const dy = Math.sin(angleRad);
    const spacingY = stepX * Math.tan(angleRad);
    const countY = Math.ceil((half * 2.2) / Math.max(24, spacingY));
    for (let i = -countY; i <= countY; i++) {
      const yOff = cy + i * spacingY;
      const c1 = clipLineToConvexPoly(cx, yOff, dx, dy, hexFrame);
      if (c1) addSeg(curves, c1[0].x, c1[0].y, c1[1].x, c1[1].y);
      const c2 = clipLineToConvexPoly(cx, yOff, dx, -dy, hexFrame);
      if (c2) addSeg(curves, c2[0].x, c2[0].y, c2[1].x, c2[1].y);
    }
    if (p.includeCircles) {
      const count = Math.max(1, Math.min(5, Math.round(p.circlesCount)));
      for (let i = 1; i <= count; i++) {
        addCircle(curves, cx, cy, (half * Math.cos(Math.PI / 6) * i) / count);
      }
    }
  } else if (presetId === 'iso-cube-block') {
    const n = Math.max(2, Math.min(6, Math.round(p.density)));
    const angleRad = (Math.max(15, Math.min(48, p.angle)) * Math.PI) / 180;
    const edgeL = half * 0.96;
    const ux = Math.cos(angleRad) * edgeL;
    const uy = Math.sin(angleRad) * edgeL;

    const addFace = (
      ox: number,
      oy: number,
      vx: number,
      vy: number,
      wx: number,
      wy: number,
      skipV0 = false,
      skipW0 = false,
    ) => {
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        if (!(skipV0 && i === 0)) {
          addSeg(curves, ox + vx * t, oy + vy * t, ox + vx * t + wx, oy + vy * t + wy);
        }
        if (!(skipW0 && i === 0)) {
          addSeg(curves, ox + wx * t, oy + wy * t, ox + wx * t + vx, oy + wy * t + vy);
        }
      }
    };
    addFace(cx, cy, -ux, -uy, ux, -uy, false, false);
    addFace(cx, cy, -ux, -uy, 0, edgeL, false, true);
    addFace(cx, cy, ux, -uy, 0, edgeL, true, true);
  } else if (presetId === 'gold-fibonacci') {
    const phi = 1.61803398875;
    const rectW = size;
    const rectH = size / phi;
    let rx = cx - rectW / 2;
    let ry = cy - rectH / 2;
    let rw = rectW;
    let rh = rectH;
    addPoly(curves, [
      { x: rx, y: ry },
      { x: rx + rw, y: ry },
      { x: rx + rw, y: ry + rh },
      { x: rx, y: ry + rh },
    ]);
    const steps = Math.max(4, Math.min(7, Math.round(p.circlesCount) + 1));
    for (let i = 0; i < steps; i++) {
      const dir = i % 4;
      if (dir === 0) {
        const s = rh;
        addSeg(curves, rx + s, ry, rx + s, ry + rh);
        addArc(curves, rx + s, ry + s, s, Math.PI, Math.PI / 2);
        rx += s;
        rw -= s;
      } else if (dir === 1) {
        const s = rw;
        addSeg(curves, rx, ry + s, rx + rw, ry + s);
        addArc(curves, rx, ry + s, s, -Math.PI / 2, Math.PI / 2);
        ry += s;
        rh -= s;
      } else if (dir === 2) {
        const s = rh;
        addSeg(curves, rx + rw - s, ry, rx + rw - s, ry + rh);
        addArc(curves, rx + rw - s, ry, s, 0, Math.PI / 2);
        rw -= s;
      } else {
        const s = rw;
        addSeg(curves, rx, ry + rh - s, rx + rw, ry + rh - s);
        addArc(curves, rx + s, ry + rh - s, s, Math.PI / 2, Math.PI / 2);
        rh -= s;
      }
    }
    if (p.includeCenterAxes) {
      addSeg(curves, cx, cy - rectH / 2, cx, cy + rectH / 2);
      addSeg(curves, cx - rectW / 2, cy, cx + rectW / 2, cy);
    }
  } else if (presetId === 'gold-circles') {
    const phi = 1.61803398875;
    const count = Math.max(3, Math.min(6, Math.round(p.circlesCount)));
    let r = half;
    for (let i = 0; i < count; i++) {
      addCircle(curves, cx, cy, r);
      if (i === 1) {
        addCircle(curves, cx - (half - r), cy, r);
        addCircle(curves, cx + (half - r), cy, r);
      }
      if (i === 2) {
        addCircle(curves, cx, cy - (half - r), r);
        addCircle(curves, cx, cy + (half - r), r);
      }
      r /= phi;
    }
    if (p.includeCenterAxes) {
      addSeg(curves, minX, cy, maxX, cy);
      addSeg(curves, cx, minY, cx, maxY);
    }
    if (p.includeDiagonals) {
      addSeg(curves, minX, minY, maxX, maxY);
      addSeg(curves, maxX, minY, minX, maxY);
    }
  } else if (presetId === 'gold-matrix') {
    const phi = 1.61803398875;
    addPoly(curves, [
      { x: minX, y: minY },
      { x: maxX, y: minY },
      { x: maxX, y: maxY },
      { x: minX, y: maxY },
    ]);
    const g1 = size / phi;
    const g2 = size - g1;
    for (const offset of [g2, g1]) {
      addSeg(curves, minX + offset, minY, minX + offset, maxY);
      addSeg(curves, minX, minY + offset, maxX, minY + offset);
    }
    if (p.includeCenterAxes) {
      addSeg(curves, cx, minY, cx, maxY);
      addSeg(curves, minX, cy, maxX, cy);
    }
    if (p.includeDiagonals) {
      addSeg(curves, minX, minY, maxX, maxY);
      addSeg(curves, maxX, minY, minX, maxY);
    }
    if (p.includeCircles) {
      let r = half;
      const count = Math.max(2, Math.min(5, Math.round(p.circlesCount)));
      for (let i = 0; i < count; i++) {
        addCircle(curves, cx, cy, r);
        r /= phi;
      }
    }
  } else if (presetId === 'sacred-vesica') {
    const r = half * 0.62;
    const shift = r * 0.5;
    addCircle(curves, cx - shift, cy, r);
    addCircle(curves, cx + shift, cy, r);
    if (p.circlesCount >= 3) {
      // Exact outer tangent circle touching both vesica circles cleanly at (cx ± (r + shift), cy)
      addCircle(curves, cx, cy, r + shift);
    }
    if (p.circlesCount >= 4) {
      addCircle(curves, cx, cy, shift);
    }
    if (p.includeCenterAxes) {
      addSeg(curves, minX, cy, maxX, cy);
      addSeg(curves, cx, minY, cx, maxY);
    }
    if (p.includeDiagonals) {
      addSeg(curves, cx - shift, cy - r, cx + shift, cy + r);
      addSeg(curves, cx + shift, cy - r, cx - shift, cy + r);
    }
  } else if (presetId === 'sacred-seed') {
    const petals = Math.max(4, Math.min(8, Math.round(p.circlesCount)));
    const r = half * 0.46;
    addCircle(curves, cx, cy, r);
    for (let i = 0; i < petals; i++) {
      const a = (TAU * i) / petals;
      addCircle(curves, cx + Math.cos(a) * r, cy + Math.sin(a) * r, r);
    }
    addCircle(curves, cx, cy, r * 2);
    if (p.includeCenterAxes) {
      addSeg(curves, cx - half, cy, cx + half, cy);
      addSeg(curves, cx, cy - half, cx, cy + half);
    }
  } else if (presetId === 'iconic-squircle') {
    addPoly(curves, [
      { x: minX, y: minY },
      { x: maxX, y: minY },
      { x: maxX, y: maxY },
      { x: minX, y: maxY },
    ]);
    for (const insetFrac of [0.1, 0.22]) {
      const inset = size * insetFrac;
      addPoly(curves, [
        { x: minX + inset, y: minY + inset },
        { x: maxX - inset, y: minY + inset },
        { x: maxX - inset, y: maxY - inset },
        { x: minX + inset, y: maxY - inset },
      ]);
    }
    addCircle(curves, cx, cy, half);
    addCircle(curves, cx, cy, half * 0.72);
    addCircle(curves, cx, cy, half * 0.42);
    if (p.includeDiagonals) {
      addSeg(curves, minX, minY, maxX, maxY);
      addSeg(curves, maxX, minY, minX, maxY);
    }
    if (p.includeCenterAxes) {
      addSeg(curves, cx, minY, cx, maxY);
      addSeg(curves, minX, cy, maxX, cy);
    }
  } else {
    // free-blank
    addPoly(curves, [
      { x: minX, y: minY },
      { x: maxX, y: minY },
      { x: maxX, y: maxY },
      { x: minX, y: maxY },
    ]);
    if (p.includeCenterAxes) {
      addSeg(curves, minX, cy, maxX, cy);
      addSeg(curves, cx, minY, cx, maxY);
    }
    if (p.includeDiagonals) {
      addSeg(curves, minX, minY, maxX, maxY);
      addSeg(curves, maxX, minY, minX, maxY);
    }
    if (p.includeCircles) {
      const count = Math.max(1, Math.min(4, Math.round(p.circlesCount)));
      for (let i = 1; i <= count; i++) {
        addCircle(curves, cx, cy, (half * 0.85 * i) / count);
      }
    }
  }

  const rotRad = (p.rotation * Math.PI) / 180;
  if (Math.abs(rotRad) > 1e-4) {
    return curves.map((c) => rotateCurve(c, rotRad, cx, cy));
  }
  return curves;
}

const THUMB_PATH_CACHE = new Map<string, string>();

/** Fast memoized single-path SVG `d` string for rendering crisp full-geometry grid thumbnails */
export function getPresetThumbnailPath(presetId: string): string {
  const resolved = resolvePresetId(presetId);
  const cached = THUMB_PATH_CACHE.get(resolved);
  if (cached !== undefined) return cached;

  const cfg = createGridConfig(resolved);
  const curves = generateGridCurves(cfg);
  const parts: string[] = [];
  for (const c of curves) {
    if (c.kind === 'segment') {
      parts.push(`M${c.x1.toFixed(1)} ${c.y1.toFixed(1)}L${c.x2.toFixed(1)} ${c.y2.toFixed(1)}`);
    } else if (c.sweepAngle >= TAU - 0.01) {
      const lx = (c.cx - c.r).toFixed(1);
      const rx = (c.cx + c.r).toFixed(1);
      const cy = c.cy.toFixed(1);
      const r = c.r.toFixed(1);
      parts.push(`M${lx} ${cy}A${r} ${r} 0 1 0 ${rx} ${cy}A${r} ${r} 0 1 0 ${lx} ${cy}`);
    } else {
      const x1 = (c.cx + Math.cos(c.startAngle) * c.r).toFixed(1);
      const y1 = (c.cy + Math.sin(c.startAngle) * c.r).toFixed(1);
      const endA = c.startAngle + c.sweepAngle;
      const x2 = (c.cx + Math.cos(endA) * c.r).toFixed(1);
      const y2 = (c.cy + Math.sin(endA) * c.r).toFixed(1);
      const large = c.sweepAngle > Math.PI ? 1 : 0;
      const r = c.r.toFixed(1);
      parts.push(`M${x1} ${y1}A${r} ${r} 0 ${large} 1 ${x2} ${y2}`);
    }
  }
  const combined = parts.join('');
  THUMB_PATH_CACHE.set(resolved, combined);
  return combined;
}

/** Convert user-added magnetic primitives into analytical curves */
export function primitivesToCurves(primitives: PrimitiveShape[]): ConstructionCurve[] {
  const out: ConstructionCurve[] = [];
  for (const prim of primitives) {
    if (prim.kind === 'circle') {
      addCircle(out, prim.cx, prim.cy, prim.r);
    } else if (prim.kind === 'line') {
      addSeg(out, prim.x1, prim.y1, prim.x2, prim.y2);
    } else if (prim.kind === 'rect') {
      addPoly(out, [
        { x: prim.x, y: prim.y },
        { x: prim.x + prim.w, y: prim.y },
        { x: prim.x + prim.w, y: prim.y + prim.h },
        { x: prim.x, y: prim.y + prim.h },
      ]);
    } else if (prim.kind === 'polygon') {
      addPoly(out, regularPolygonPoints(prim.cx, prim.cy, prim.r, prim.sides, prim.rotation));
    }
  }
  return out;
}

/** Generate an inspiring surprise grid from the given pool (or entire catalog) */
export function generateSurpriseGrid(excludePresetId?: string, poolOverride?: GridPreset[]): GridConfig {
  const basePool = poolOverride && poolOverride.length > 0 ? poolOverride : GRID_PRESETS;
  const pool = basePool.filter((p) => p.family !== 'free' && p.id !== excludePresetId);
  const chosen = pool[Math.floor(Math.random() * pool.length)] ?? basePool[0] ?? GRID_PRESETS[0];
  return createGridConfig(chosen.id);
}
