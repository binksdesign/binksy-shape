import type { GridConfig, GridFamilyId, GridParams, Point2D, PrimitiveShape } from '@/types/project';
import {
  ARTBOARD_CENTER,
  ARTBOARD_SIZE,
  TAU,
  type ConstructionCurve,
  rotateCurve,
} from './geometry';

export interface GridPreset {
  id: string;
  family: GridFamilyId;
  nameFr: string;
  nameEn: string;
  descriptionFr: string;
  descriptionEn: string;
  defaults: GridParams;
}

export const DEFAULT_GRID_PARAMS: GridParams = {
  density: 4,
  subdivisions: 1,
  angle: 30,
  rotation: 0,
  scale: 1,
  circlesCount: 3,
  margin: 120,
  aspectRatio: 0.86,
  includeDiagonals: true,
  includeCircles: true,
  includeCenterAxes: true,
};

function params(overrides: Partial<GridParams>): GridParams {
  return { ...DEFAULT_GRID_PARAMS, ...overrides };
}

export const GRID_FAMILIES: GridFamilyId[] = [
  'square',
  'isometric',
  'triangular',
  'hexagonal',
  'golden',
  'sacred',
  'polar',
  'monogram',
  'emblem',
  'iconic',
  'free',
];

export const GRID_PRESETS: GridPreset[] = [
  // 1. Square & Modular
  {
    id: 'sq-3x3',
    family: 'square',
    nameFr: 'Modulaire 3×3',
    nameEn: 'Modular 3×3',
    descriptionFr: 'Grille 3×3 avec diagonales et cercles inscrits.',
    descriptionEn: '3×3 modular grid with diagonals and inscribed circles.',
    defaults: params({ density: 3, includeDiagonals: true, includeCircles: true, margin: 130 }),
  },
  {
    id: 'sq-4x4',
    family: 'square',
    nameFr: 'Carrée 4×4',
    nameEn: 'Square 4×4',
    descriptionFr: 'Équilibre classique 4×4 idéal pour monogrammes.',
    descriptionEn: 'Classic 4×4 grid suited for crisp geometric marks.',
    defaults: params({ density: 4, includeDiagonals: true, includeCircles: false, margin: 120 }),
  },
  {
    id: 'sq-6x6',
    family: 'square',
    nameFr: 'Suisse 6×6',
    nameEn: 'Swiss 6×6',
    descriptionFr: 'Trame fine 6×6 pour icônes géométriques précises.',
    descriptionEn: 'Fine 6×6 modular grid for crisp Swiss geometry.',
    defaults: params({ density: 6, includeDiagonals: false, includeCircles: true, circlesCount: 2, margin: 110 }),
  },
  {
    id: 'sq-8x8',
    family: 'square',
    nameFr: 'Précision 8×8',
    nameEn: 'Precision 8×8',
    descriptionFr: 'Haute densité 8×8 pour logotypes structurés.',
    descriptionEn: 'High-density 8×8 lattice for structured marks.',
    defaults: params({ density: 8, includeDiagonals: false, includeCircles: false, margin: 100 }),
  },

  // 2. Isometric & Axonometric
  {
    id: 'iso-cube',
    family: 'isometric',
    nameFr: 'Cube Isométrique',
    nameEn: 'Isometric Cube',
    descriptionFr: 'Trame 30° classique pour volumes et cubes impossibles.',
    descriptionEn: 'Classic 30° grid for impossible cubes and 3D marks.',
    defaults: params({ density: 4, angle: 30, includeCircles: false, margin: 110 }),
  },
  {
    id: 'iso-ribbon',
    family: 'isometric',
    nameFr: 'Rubans Axo',
    nameEn: 'Axo Ribbons',
    descriptionFr: 'Densité 6 axes pour rubans pliés et lettres en relief.',
    descriptionEn: '6-step isometric matrix for folded ribbons and 3D letters.',
    defaults: params({ density: 6, angle: 30, includeCircles: false, margin: 100 }),
  },
  {
    id: 'iso-steep',
    family: 'isometric',
    nameFr: 'Axonométrique 45°',
    nameEn: 'Axonometric 45°',
    descriptionFr: 'Perspective architecturale à 45° plus verticale.',
    descriptionEn: 'Architectural 45° isometric perspective.',
    defaults: params({ density: 4, angle: 45, includeCircles: false, margin: 110 }),
  },

  // 3. Triangular & Diamond
  {
    id: 'tri-equi',
    family: 'triangular',
    nameFr: 'Triangle 60°',
    nameEn: 'Equilateral 60°',
    descriptionFr: 'Maillage équilatéral parfait pour marques dynamiques.',
    descriptionEn: 'Equilateral triangular lattice for sharp directional marks.',
    defaults: params({ density: 4, angle: 60, includeCircles: false, margin: 115 }),
  },
  {
    id: 'tri-diamond',
    family: 'triangular',
    nameFr: 'Diamant 45°',
    nameEn: 'Diamond 45°',
    descriptionFr: 'Grille losange à 45° avec axes et facettes.',
    descriptionEn: '45° diamond lattice with faceted intersections.',
    defaults: params({ density: 4, angle: 45, includeCircles: true, circlesCount: 2, margin: 120 }),
  },
  {
    id: 'tri-chevron',
    family: 'triangular',
    nameFr: 'Chevrons & Pointes',
    nameEn: 'Chevrons & Peaks',
    descriptionFr: 'Système triangulaire combiné aux verticales.',
    descriptionEn: 'Triangular chevron grid combined with verticals.',
    defaults: params({ density: 5, angle: 35, includeDiagonals: true, includeCircles: false, margin: 110 }),
  },

  // 4. Hexagonal & Honeycomb
  {
    id: 'hex-honeycomb',
    family: 'hexagonal',
    nameFr: 'Nid d’abeille',
    nameEn: 'Honeycomb',
    descriptionFr: 'Rosace de 7 alvéoles reliées pour symboles tech et nature.',
    descriptionEn: 'Cluster of 7 interlocking hexagons for tech and nature marks.',
    defaults: params({ density: 2, includeDiagonals: true, includeCircles: false, margin: 110 }),
  },
  {
    id: 'hex-concentric',
    family: 'hexagonal',
    nameFr: 'Hexagones concentriques',
    nameEn: 'Concentric Hex',
    descriptionFr: 'Hexagones emboîtés avec rayons et cercle inscrit.',
    descriptionEn: 'Nested hexagons with radial spokes and inner circle.',
    defaults: params({ density: 4, includeDiagonals: true, includeCircles: true, circlesCount: 2, margin: 110 }),
  },
  {
    id: 'hex-crystal',
    family: 'hexagonal',
    nameFr: 'Cristal 6 axes',
    nameEn: 'Crystal 6-Axis',
    descriptionFr: 'Double hexagone croisé à 30° pour étoiles et gemmes.',
    descriptionEn: 'Dual rotated hexagons for stars and faceted gems.',
    defaults: params({ density: 3, rotation: 30, includeDiagonals: true, includeCircles: true, circlesCount: 1, margin: 110 }),
  },

  // 5. Golden Ratio & Fibonacci
  {
    id: 'gold-circles',
    family: 'golden',
    nameFr: 'Cercles d’Or φ',
    nameEn: 'Golden Circles φ',
    descriptionFr: 'Suite de cercles proportionnels 1 : 1,618 tangents.',
    descriptionEn: 'Tangent circles scaled by the golden ratio 1:1.618.',
    defaults: params({ circlesCount: 5, includeCenterAxes: true, includeDiagonals: true, margin: 100 }),
  },
  {
    id: 'gold-fibonacci',
    family: 'golden',
    nameFr: 'Spirale Fibonacci',
    nameEn: 'Fibonacci Spiral',
    descriptionFr: 'Rectangles d’or imbriqués et arcs de spirale φ.',
    descriptionEn: 'Nested golden rectangles with Fibonacci spiral arcs.',
    defaults: params({ density: 6, circlesCount: 6, includeCenterAxes: false, includeDiagonals: false, margin: 105 }),
  },
  {
    id: 'gold-matrix',
    family: 'golden',
    nameFr: 'Matrice φ croisée',
    nameEn: 'Golden Matrix φ',
    descriptionFr: 'Intersections du nombre d’or sur axes verticaux et cercles.',
    descriptionEn: 'Golden ratio section lines crossed with concentric circles.',
    defaults: params({ density: 4, circlesCount: 4, includeDiagonals: true, includeCircles: true, margin: 110 }),
  },

  // 6. Modular Circles & Sacred Geometry
  {
    id: 'sacred-vesica',
    family: 'sacred',
    nameFr: 'Vesica Piscis',
    nameEn: 'Vesica Piscis',
    descriptionFr: 'Deux cercles entrecroisés avec axes et cercle englobant.',
    descriptionEn: 'Interlocking twin circles with axial construction.',
    defaults: params({ circlesCount: 3, includeCenterAxes: true, includeDiagonals: true, margin: 120 }),
  },
  {
    id: 'sacred-seed',
    family: 'sacred',
    nameFr: 'Graine de Vie',
    nameEn: 'Seed of Life',
    descriptionFr: '7 cercles symétriques en fleur pour symboles organiques.',
    descriptionEn: '7 symmetrical overlapping circles for fluid brand symbols.',
    defaults: params({ circlesCount: 6, includeCenterAxes: false, includeDiagonals: false, margin: 110 }),
  },
  {
    id: 'sacred-flower',
    family: 'sacred',
    nameFr: 'Fleur de Vie',
    nameEn: 'Flower of Life',
    descriptionFr: 'Couronne géométrique à 13 cercles pour rosaces et pétales.',
    descriptionEn: '13-circle sacred geometry rosette for petals and crests.',
    defaults: params({ circlesCount: 6, subdivisions: 2, includeCenterAxes: false, includeDiagonals: false, margin: 105 }),
  },
  {
    id: 'sacred-concentric',
    family: 'sacred',
    nameFr: 'Anneaux Modulaires',
    nameEn: 'Modular Rings',
    descriptionFr: 'Cercles concentriques calibrés coupés par axes et 45°.',
    descriptionEn: 'Calibrated concentric rings sliced by axial and 45° guides.',
    defaults: params({ circlesCount: 5, includeCenterAxes: true, includeDiagonals: true, margin: 110 }),
  },

  // 7. Polar & Radial
  {
    id: 'polar-8',
    family: 'polar',
    nameFr: 'Roue 8 secteurs',
    nameEn: '8-Sector Polar',
    descriptionFr: '8 rayons réguliers et anneaux concentriques.',
    descriptionEn: '8 evenly spaced rays with concentric rings.',
    defaults: params({ density: 8, circlesCount: 4, margin: 110 }),
  },
  {
    id: 'polar-12',
    family: 'polar',
    nameFr: 'Rosace 12 secteurs',
    nameEn: '12-Sector Rosette',
    descriptionFr: 'Division horlogère 12 axes pour soleils et sceaux.',
    descriptionEn: '12-sector radial dial for sunbursts and circular marks.',
    defaults: params({ density: 12, circlesCount: 4, margin: 110 }),
  },
  {
    id: 'polar-6',
    family: 'polar',
    nameFr: 'Cible 6 secteurs',
    nameEn: '6-Sector Target',
    descriptionFr: '6 secteurs avec anneaux larges pour icônes circulaires.',
    descriptionEn: '6 radial slices with wide rings for circular badges.',
    defaults: params({ density: 6, circlesCount: 5, margin: 110 }),
  },

  // 8. Monogram & Lettering
  {
    id: 'mono-s-curve',
    family: 'monogram',
    nameFr: 'Courbes S / 8',
    nameEn: 'S / 8 Curves',
    descriptionFr: 'Deux cercles superposés et fûts calibrés pour S, B, 8.',
    descriptionEn: 'Stacked tangent circles and stems built for S, B, and 8.',
    defaults: params({ density: 4, circlesCount: 3, aspectRatio: 0.72, includeDiagonals: true, margin: 110 }),
  },
  {
    id: 'mono-capital',
    family: 'monogram',
    nameFr: 'Capitale Géométrique',
    nameEn: 'Geometric Capital',
    descriptionFr: 'Proportions classiques de lettre avec fûts, barres et diagonales.',
    descriptionEn: 'Classic capital letter matrix with stems, bars, and diagonals.',
    defaults: params({ density: 5, aspectRatio: 0.82, includeDiagonals: true, includeCircles: true, margin: 115 }),
  },
  {
    id: 'mono-interlock',
    family: 'monogram',
    nameFr: 'Double Monogramme',
    nameEn: 'Interlocked Monogram',
    descriptionFr: 'Deux cadres entrelacés et arcs guides pour initiales croisées.',
    descriptionEn: 'Interlocking twin frames and arc guides for ligatures.',
    defaults: params({ density: 4, aspectRatio: 1.0, includeDiagonals: true, includeCircles: true, margin: 115 }),
  },

  // 9. Emblems & Shields (specially requested!)
  {
    id: 'emblem-shield',
    family: 'emblem',
    nameFr: 'Écusson Classique',
    nameEn: 'Classic Shield',
    descriptionFr: 'Blason courbe en ogive avec bordure interne et partitions.',
    descriptionEn: 'Curved heraldic shield with inner border and divisions.',
    defaults: params({ density: 3, aspectRatio: 0.82, includeCenterAxes: true, includeDiagonals: true, margin: 110 }),
  },
  {
    id: 'emblem-crest',
    family: 'emblem',
    nameFr: 'Blason Héraldique',
    nameEn: 'Heraldic Crest',
    descriptionFr: 'Écu à sommet couronné, flancs droits et pointe géométrique.',
    descriptionEn: 'Crowned heraldic crest with clean angled flanks and partitions.',
    defaults: params({ density: 4, aspectRatio: 0.8, includeCenterAxes: true, includeDiagonals: true, margin: 110 }),
  },
  {
    id: 'emblem-seal',
    family: 'emblem',
    nameFr: 'Sceau & Tampon',
    nameEn: 'Circular Seal',
    descriptionFr: 'Bague typographique double, couronne crantée et noyau central.',
    descriptionEn: 'Double circular stamp ring with scalloped crown and core.',
    defaults: params({ density: 8, circlesCount: 4, includeCenterAxes: true, includeDiagonals: false, margin: 105 }),
  },
  {
    id: 'emblem-octagon',
    family: 'emblem',
    nameFr: 'Badge Octogonal',
    nameEn: 'Octagon Badge',
    descriptionFr: 'Double plaque chanfreinée style sport et label qualité.',
    descriptionEn: 'Double chamfered sport badge frame with crossing guides.',
    defaults: params({ density: 3, aspectRatio: 0.92, includeCenterAxes: true, includeDiagonals: true, includeCircles: true, margin: 110 }),
  },
  {
    id: 'emblem-ribbon',
    family: 'emblem',
    nameFr: 'Losange & Bannière',
    nameEn: 'Diamond & Banner',
    descriptionFr: 'Cadre losange double traversé par un bandeau horizontal.',
    descriptionEn: 'Double diamond emblem crossed by a central banner strip.',
    defaults: params({ density: 3, aspectRatio: 0.96, includeCenterAxes: true, includeDiagonals: true, margin: 110 }),
  },

  // 10. Iconic & Pixel
  {
    id: 'iconic-squircle',
    family: 'iconic',
    nameFr: 'Grille Icône App',
    nameEn: 'App Icon Keylines',
    descriptionFr: 'Gabarit icône mobile : cercles clés, carrés et diagonales.',
    descriptionEn: 'Mobile app icon keylines with key circles, squares, and diagonals.',
    defaults: params({ density: 4, circlesCount: 3, includeDiagonals: true, includeCircles: true, margin: 110 }),
  },
  {
    id: 'iconic-bauhaus',
    family: 'iconic',
    nameFr: 'Grille Bauhaus',
    nameEn: 'Bauhaus Grid',
    descriptionFr: 'Cercle, triangle et carré en dialogue strict.',
    descriptionEn: 'Circle, triangle, and square locked in Bauhaus balance.',
    defaults: params({ density: 3, circlesCount: 3, includeDiagonals: true, includeCircles: true, margin: 115 }),
  },
  {
    id: 'iconic-pixel',
    family: 'iconic',
    nameFr: 'Matrice Pixel 6×6',
    nameEn: 'Pixel Matrix 6×6',
    descriptionFr: 'Pixels nets pour icônes rétro, jeux et logos minimalistes.',
    descriptionEn: 'Crisp pixel grid for retro marks and minimal icons.',
    defaults: params({ density: 6, includeDiagonals: false, includeCircles: false, includeCenterAxes: false, margin: 120 }),
  },

  // 11. Free Construction
  {
    id: 'free-canvas',
    family: 'free',
    nameFr: 'Planche libre',
    nameEn: 'Free Board',
    descriptionFr: 'Axes centraux et cercle guide : ajoute tes propres formes.',
    descriptionEn: 'Center axes and one guide circle: drop your own primitives.',
    defaults: params({ density: 2, circlesCount: 1, includeDiagonals: false, includeCircles: true, includeCenterAxes: true, margin: 120 }),
  },
  {
    id: 'free-duet',
    family: 'free',
    nameFr: 'Duo de cercles',
    nameEn: 'Twin Circles',
    descriptionFr: 'Deux cercles tangents de base prêts à être découpés.',
    descriptionEn: 'Two tangent starter circles ready for custom slicing.',
    defaults: params({ density: 2, circlesCount: 2, includeDiagonals: false, includeCircles: true, includeCenterAxes: true, margin: 130 }),
  },
];

export function getPresetById(presetId: string): GridPreset {
  return GRID_PRESETS.find((p) => p.id === presetId) ?? GRID_PRESETS[0];
}

export function getPresetsByFamily(family: GridFamilyId): GridPreset[] {
  return GRID_PRESETS.filter((p) => p.family === family);
}

export function createGridConfig(presetId: string): GridConfig {
  const preset = getPresetById(presetId);
  return {
    family: preset.family,
    presetId: preset.id,
    params: { ...preset.defaults },
  };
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

/** Clip an infinite line through (px, py) with direction (dx, dy) to a box [minX, maxX] x [minY, maxY] */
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

/** Build the analytical construction curves for any GridConfig */
export function generateGridCurves(config: GridConfig): ConstructionCurve[] {
  const { family, presetId, params: p } = config;
  const curves: ConstructionCurve[] = [];
  const half = Math.max(160, Math.min(440, (ARTBOARD_CENTER - p.margin) * p.scale));
  const minX = ARTBOARD_CENTER - half;
  const maxX = ARTBOARD_CENTER + half;
  const minY = ARTBOARD_CENTER - half;
  const maxY = ARTBOARD_CENTER + half;
  const size = half * 2;
  const cx = ARTBOARD_CENTER;
  const cy = ARTBOARD_CENTER;

  if (family === 'square' || presetId === 'iconic-pixel') {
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
  } else if (family === 'isometric') {
    const n = Math.max(2, Math.min(8, Math.round(p.density)));
    const angleRad = (Math.max(15, Math.min(60, p.angle)) * Math.PI) / 180;
    const hexR = half;
    // Outer hexagon frame for crisp boundary
    const framePts = regularPolygonPoints(cx, cy, hexR, 6, -Math.PI / 2);
    addPoly(curves, framePts);

    const stepX = (hexR * Math.cos(Math.PI / 6) * 2) / n;
    const minBX = cx - hexR;
    const maxBX = cx + hexR;
    const minBY = cy - hexR;
    const maxBY = cy + hexR;

    // Vertical lines
    const halfN = Math.ceil(n / 2);
    for (let i = -halfN; i <= halfN; i++) {
      const x = cx + i * stepX;
      if (x >= minBX - 1 && x <= maxBX + 1) {
        const clipped = clipLineToBox(x, cy, 0, 1, minBX, maxBX, minBY, maxBY);
        if (clipped) addSeg(curves, clipped[0].x, clipped[0].y, clipped[1].x, clipped[1].y);
      }
    }
    // +angle and -angle families aligned on center intersections
    const dx = Math.cos(angleRad);
    const dy = Math.sin(angleRad);
    const spacingY = stepX * Math.tan(angleRad);
    const countY = Math.ceil((hexR * 2.2) / Math.max(24, spacingY));
    for (let i = -countY; i <= countY; i++) {
      const yOff = cy + i * spacingY;
      const c1 = clipLineToBox(cx, yOff, dx, dy, minBX, maxBX, minBY, maxBY);
      if (c1) addSeg(curves, c1[0].x, c1[0].y, c1[1].x, c1[1].y);
      const c2 = clipLineToBox(cx, yOff, dx, -dy, minBX, maxBX, minBY, maxBY);
      if (c2) addSeg(curves, c2[0].x, c2[0].y, c2[1].x, c2[1].y);
    }
    if (p.includeCircles) {
      addCircle(curves, cx, cy, hexR * 0.5);
      addCircle(curves, cx, cy, hexR * Math.cos(Math.PI / 6));
    }
  } else if (family === 'triangular') {
    const n = Math.max(2, Math.min(7, Math.round(p.density)));
    if (presetId === 'tri-diamond') {
      // 45° diamond lattice inside square + inscribed diamond
      addPoly(curves, [
        { x: minX, y: minY },
        { x: maxX, y: minY },
        { x: maxX, y: maxY },
        { x: minX, y: maxY },
      ]);
      const step = size / n;
      for (let i = -n; i <= n; i++) {
        const c1 = clipLineToBox(cx + i * step, cy, 1, 1, minX, maxX, minY, maxY);
        if (c1) addSeg(curves, c1[0].x, c1[0].y, c1[1].x, c1[1].y);
        const c2 = clipLineToBox(cx + i * step, cy, 1, -1, minX, maxX, minY, maxY);
        if (c2) addSeg(curves, c2[0].x, c2[0].y, c2[1].x, c2[1].y);
      }
      if (p.includeCenterAxes) {
        addSeg(curves, cx, minY, cx, maxY);
        addSeg(curves, minX, cy, maxX, cy);
      }
      if (p.includeCircles) {
        const count = Math.max(1, Math.min(4, Math.round(p.circlesCount)));
        for (let i = 1; i <= count; i++) {
          addCircle(curves, cx, cy, (half * i) / count);
        }
      }
    } else {
      // Equilateral / angled triangular lattice
      const angleDeg = Math.max(25, Math.min(75, p.angle));
      const aRad = (angleDeg * Math.PI) / 180;
      const triH = size * 0.88;
      const triW = (triH / Math.tan(aRad)) * 2;
      const clampedW = Math.min(size, Math.max(size * 0.65, triW));
      const topY = cy - triH / 2;
      const botY = cy + triH / 2;
      const leftX = cx - clampedW / 2;
      const rightX = cx + clampedW / 2;

      for (let i = 0; i <= n; i++) {
        const t = i / n;
        // Horizontal line at row i
        const y = topY + t * triH;
        const rowHalf = (clampedW / 2) * t;
        if (rowHalf > 1) addSeg(curves, cx - rowHalf, y, cx + rowHalf, y);

        // Left-leaning parallel to right edge
        const bx = leftX + t * clampedW;
        const lx = cx - (clampedW / 2) * (1 - t);
        const ly = topY + (1 - t) * triH;
        addSeg(curves, bx, botY, lx, ly);

        // Right-leaning parallel to left edge
        const rx = cx + (clampedW / 2) * (1 - t);
        const ry = topY + (1 - t) * triH;
        addSeg(curves, rightX - t * clampedW, botY, rx, ry);
      }
      if (p.includeDiagonals && presetId === 'tri-chevron') {
        for (let i = 1; i < n; i++) {
          const x = leftX + (clampedW * i) / n;
          const distFromCenter = Math.abs(x - cx);
          const yTop = topY + (distFromCenter / (clampedW / 2)) * triH;
          addSeg(curves, x, yTop, x, botY);
        }
      }
      if (p.includeCircles) {
        addCircle(curves, cx, cy + triH * 0.16, clampedW * 0.28);
      }
    }
  } else if (family === 'hexagonal') {
    if (presetId === 'hex-honeycomb') {
      const cellR = half / 2.7;
      const hexCenters: Point2D[] = [{ x: cx, y: cy }];
      const ringDist = cellR * Math.sqrt(3);
      for (let i = 0; i < 6; i++) {
        const a = (TAU * i) / 6;
        hexCenters.push({ x: cx + Math.cos(a) * ringDist, y: cy + Math.sin(a) * ringDist });
      }
      for (const c of hexCenters) {
        addPoly(curves, regularPolygonPoints(c.x, c.y, cellR, 6, -Math.PI / 2));
      }
      if (p.includeDiagonals) {
        for (let i = 0; i < 3; i++) {
          const a = (TAU * i) / 6;
          addSeg(
            curves,
            cx - Math.cos(a) * half,
            cy - Math.sin(a) * half,
            cx + Math.cos(a) * half,
            cy + Math.sin(a) * half,
          );
        }
      }
      if (p.includeCircles) {
        addCircle(curves, cx, cy, cellR);
        addCircle(curves, cx, cy, half);
      }
    } else {
      const rings = Math.max(2, Math.min(6, Math.round(p.density)));
      for (let i = 1; i <= rings; i++) {
        const r = (half * i) / rings;
        addPoly(curves, regularPolygonPoints(cx, cy, r, 6, -Math.PI / 2));
        if (presetId === 'hex-crystal' && i === rings) {
          addPoly(curves, regularPolygonPoints(cx, cy, r, 6, 0));
        }
      }
      if (p.includeDiagonals) {
        for (let i = 0; i < 6; i++) {
          const a = -Math.PI / 2 + (TAU * i) / 6;
          addSeg(curves, cx, cy, cx + Math.cos(a) * half, cy + Math.sin(a) * half);
        }
      }
      if (p.includeCircles) {
        const count = Math.max(1, Math.min(4, Math.round(p.circlesCount)));
        for (let i = 1; i <= count; i++) {
          addCircle(curves, cx, cy, (half * Math.cos(Math.PI / 6) * i) / count);
        }
      }
    }
  } else if (family === 'golden') {
    const phi = 1.61803398875;
    if (presetId === 'gold-fibonacci') {
      // Classic golden rectangle split + quarter arcs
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
          // Square on left of size rh
          const s = rh;
          addSeg(curves, rx + s, ry, rx + s, ry + rh);
          addArc(curves, rx + s, ry + s, s, Math.PI, Math.PI / 2);
          rx += s;
          rw -= s;
        } else if (dir === 1) {
          // Square on top of size rw
          const s = rw;
          addSeg(curves, rx, ry + s, rx + rw, ry + s);
          addArc(curves, rx, ry + s, s, -Math.PI / 2, Math.PI / 2);
          ry += s;
          rh -= s;
        } else if (dir === 2) {
          // Square on right of size rh
          const s = rh;
          addSeg(curves, rx + rw - s, ry, rx + rw - s, ry + rh);
          addArc(curves, rx + rw - s, ry, s, 0, Math.PI / 2);
          rw -= s;
        } else {
          // Square on bottom of size rw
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
      const count = Math.max(3, Math.min(6, Math.round(p.circlesCount)));
      // Concentric golden ratio circles + left/right tangent φ circles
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
    } else {
      // Golden matrix: frame + phi division lines + concentric phi circles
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
    }
  } else if (family === 'sacred') {
    if (presetId === 'sacred-vesica') {
      const r = half * 0.62;
      const shift = r * 0.5;
      addCircle(curves, cx - shift, cy, r);
      addCircle(curves, cx + shift, cy, r);
      if (p.circlesCount >= 3) {
        addCircle(curves, cx, cy, half * 0.94);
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
    } else if (presetId === 'sacred-seed' || presetId === 'sacred-flower') {
      const petals = Math.max(4, Math.min(8, Math.round(p.circlesCount)));
      const r = presetId === 'sacred-flower' ? half * 0.34 : half * 0.46;
      addCircle(curves, cx, cy, r);
      for (let i = 0; i < petals; i++) {
        const a = (TAU * i) / petals;
        addCircle(curves, cx + Math.cos(a) * r, cy + Math.sin(a) * r, r);
      }
      if (presetId === 'sacred-flower') {
        for (let i = 0; i < 6; i++) {
          const a = (TAU * i) / 6 + Math.PI / 6;
          addCircle(curves, cx + Math.cos(a) * r * Math.sqrt(3), cy + Math.sin(a) * r * Math.sqrt(3), r);
        }
        addCircle(curves, cx, cy, r * 2.85);
      } else {
        addCircle(curves, cx, cy, r * 2);
      }
      if (p.includeCenterAxes) {
        addSeg(curves, cx - half, cy, cx + half, cy);
        addSeg(curves, cx, cy - half, cx, cy + half);
      }
    } else {
      // Modular concentric rings
      const count = Math.max(2, Math.min(7, Math.round(p.circlesCount)));
      for (let i = 1; i <= count; i++) {
        addCircle(curves, cx, cy, (half * i) / count);
      }
      if (p.includeCenterAxes) {
        addSeg(curves, minX, cy, maxX, cy);
        addSeg(curves, cx, minY, cx, maxY);
      }
      if (p.includeDiagonals) {
        const d = half * Math.SQRT1_2;
        addSeg(curves, cx - d, cy - d, cx + d, cy + d);
        addSeg(curves, cx + d, cy - d, cx - d, cy + d);
      }
    }
  } else if (family === 'polar') {
    const sectors = Math.max(4, Math.min(16, Math.round(p.density)));
    const rings = Math.max(2, Math.min(6, Math.round(p.circlesCount)));
    for (let i = 1; i <= rings; i++) {
      addCircle(curves, cx, cy, (half * i) / rings);
    }
    for (let i = 0; i < sectors; i++) {
      const a = -Math.PI / 2 + (TAU * i) / sectors;
      addSeg(curves, cx, cy, cx + Math.cos(a) * half, cy + Math.sin(a) * half);
    }
  } else if (family === 'monogram') {
    const w = size * Math.max(0.55, Math.min(1.1, p.aspectRatio));
    const h = size;
    const x0 = cx - w / 2;
    const x1 = cx + w / 2;
    const y0 = cy - h / 2;
    const y1 = cy + h / 2;

    if (presetId === 'mono-s-curve') {
      // Symmetrical S / 8 logo construction grid: two stacked concentric circle pairs + tangents
      const outerR = Math.min(w * 0.5, h * 0.28);
      const innerR = outerR * 0.52;
      const topCy = cy - outerR + (outerR - innerR) * 0.5;
      const botCy = cy + outerR - (outerR - innerR) * 0.5;

      addCircle(curves, cx, topCy, outerR);
      addCircle(curves, cx, topCy, innerR);
      addCircle(curves, cx, botCy, outerR);
      addCircle(curves, cx, botCy, innerR);

      // Horizontal bands & vertical tangent walls
      addSeg(curves, cx - outerR, topCy - outerR, cx + outerR, topCy - outerR);
      addSeg(curves, cx - outerR, botCy + outerR, cx + outerR, botCy + outerR);
      addSeg(curves, cx - outerR, cy, cx + outerR, cy);
      addSeg(curves, cx - outerR, topCy, cx + outerR, topCy);
      addSeg(curves, cx - outerR, botCy, cx + outerR, botCy);
      addSeg(curves, cx - outerR, topCy - outerR, cx - outerR, botCy + outerR);
      addSeg(curves, cx + outerR, topCy - outerR, cx + outerR, botCy + outerR);
      addSeg(curves, cx - innerR, topCy - outerR, cx - innerR, botCy + outerR);
      addSeg(curves, cx + innerR, topCy - outerR, cx + innerR, botCy + outerR);
      if (p.includeCenterAxes) {
        addSeg(curves, cx, topCy - outerR, cx, botCy + outerR);
      }
      if (p.includeDiagonals) {
        addSeg(curves, cx - outerR, topCy, cx + outerR, botCy);
        addSeg(curves, cx + outerR, topCy, cx - outerR, botCy);
      }
    } else if (presetId === 'mono-interlock') {
      const boxS = half * 1.15;
      const shift = half * 0.32;
      const r1 = [
        { x: cx - shift - boxS / 2, y: cy - shift - boxS / 2 },
        { x: cx - shift + boxS / 2, y: cy - shift - boxS / 2 },
        { x: cx - shift + boxS / 2, y: cy - shift + boxS / 2 },
        { x: cx - shift - boxS / 2, y: cy - shift + boxS / 2 },
      ];
      const r2 = [
        { x: cx + shift - boxS / 2, y: cy + shift - boxS / 2 },
        { x: cx + shift + boxS / 2, y: cy + shift - boxS / 2 },
        { x: cx + shift + boxS / 2, y: cy + shift + boxS / 2 },
        { x: cx + shift - boxS / 2, y: cy + shift + boxS / 2 },
      ];
      addPoly(curves, r1);
      addPoly(curves, r2);
      const inset = boxS * 0.22;
      addPoly(curves, [
        { x: r1[0].x + inset, y: r1[0].y + inset },
        { x: r1[1].x - inset, y: r1[1].y + inset },
        { x: r1[2].x - inset, y: r1[2].y - inset },
        { x: r1[3].x + inset, y: r1[3].y - inset },
      ]);
      addPoly(curves, [
        { x: r2[0].x + inset, y: r2[0].y + inset },
        { x: r2[1].x - inset, y: r2[1].y + inset },
        { x: r2[2].x - inset, y: r2[2].y - inset },
        { x: r2[3].x + inset, y: r2[3].y - inset },
      ]);
      if (p.includeDiagonals) {
        addSeg(curves, minX, minY, maxX, maxY);
        addSeg(curves, maxX, minY, minX, maxY);
      }
      if (p.includeCircles) {
        addCircle(curves, cx, cy, half * 0.9);
      }
    } else {
      // Geometric Capital proportions (stems, crossbar, cap height, x-height, diagonals)
      const cols = Math.max(3, Math.min(7, Math.round(p.density)));
      for (let i = 0; i <= cols; i++) {
        const x = x0 + (w * i) / cols;
        addSeg(curves, x, y0, x, y1);
      }
      const rows = cols;
      for (let i = 0; i <= rows; i++) {
        const y = y0 + (h * i) / rows;
        addSeg(curves, x0, y, x1, y);
      }
      if (p.includeDiagonals) {
        addSeg(curves, x0, y0, x1, y1);
        addSeg(curves, x1, y0, x0, y1);
        addSeg(curves, cx, y0, x0, y1);
        addSeg(curves, cx, y0, x1, y1);
      }
      if (p.includeCircles) {
        addCircle(curves, cx, cy, Math.min(w, h) * 0.5);
        addCircle(curves, cx, cy, Math.min(w, h) * 0.3);
      }
    }
  } else if (family === 'emblem') {
    const ew = size * Math.max(0.68, Math.min(1.05, p.aspectRatio));
    const eh = size * 0.96;
    const left = cx - ew / 2;
    const right = cx + ew / 2;
    const top = cy - eh / 2;
    const bot = cy + eh / 2;

    if (presetId === 'emblem-shield') {
      // Classic curved ogive shield constructed from exact arcs & straight lines!
      const shoulderY = top + eh * 0.42;
      // Top edge + side walls
      addSeg(curves, left, top, right, top);
      addSeg(curves, left, top, left, shoulderY);
      addSeg(curves, right, top, right, shoulderY);

      // Exact bottom ogive arcs meeting at (cx, bot) and tangent to side walls at (left, shoulderY) & (right, shoulderY)
      const dx = ew / 2;
      const dy = bot - shoulderY;
      // Circle center on horizontal line y = shoulderY at x = left + R, passing through (left, shoulderY) and (cx, bot):
      // (R - dx)^2 + dy^2 = R^2 => R = (dx^2 + dy^2) / (2 * dx)
      const R = (dx * dx + dy * dy) / (2 * dx);
      const leftArcCx = left + R;
      const rightArcCx = right - R;
      const leftBottomAngle = Math.atan2(bot - shoulderY, cx - leftArcCx);
      // Left ogive curve: from bottom (leftBottomAngle) clockwise to left (PI) in SVG Y-down
      addArc(curves, leftArcCx, shoulderY, R, leftBottomAngle, Math.PI - leftBottomAngle);
      // Right ogive curve: from 0 (right) down to bottom angle
      const rightBottomAngle = Math.atan2(bot - shoulderY, cx - rightArcCx);
      addArc(curves, rightArcCx, shoulderY, R, 0, rightBottomAngle);

      // Inner shield frame inset
      const inset = ew * 0.11;
      const iLeft = left + inset;
      const iRight = right - inset;
      const iTop = top + inset;
      const iBot = bot - inset * 1.15;
      const iShoulderY = shoulderY;
      addSeg(curves, iLeft, iTop, iRight, iTop);
      addSeg(curves, iLeft, iTop, iLeft, iShoulderY);
      addSeg(curves, iRight, iTop, iRight, iShoulderY);
      const idx = (iRight - iLeft) / 2;
      const idy = iBot - iShoulderY;
      const iR = (idx * idx + idy * idy) / (2 * idx);
      const iLeftCx = iLeft + iR;
      const iRightCx = iRight - iR;
      const iLeftBotA = Math.atan2(iBot - iShoulderY, cx - iLeftCx);
      const iRightBotA = Math.atan2(iBot - iShoulderY, cx - iRightCx);
      addArc(curves, iLeftCx, iShoulderY, iR, iLeftBotA, Math.PI - iLeftBotA);
      addArc(curves, iRightCx, iShoulderY, iR, 0, iRightBotA);

      // Heraldic divisions
      addSeg(curves, left, shoulderY, right, shoulderY);
      addSeg(curves, left, top + eh * 0.22, right, top + eh * 0.22);
      if (p.includeCenterAxes) {
        addSeg(curves, cx, top, cx, bot);
      }
      if (p.includeDiagonals) {
        addSeg(curves, left, top, right, shoulderY + dy * 0.35);
        addSeg(curves, right, top, left, shoulderY + dy * 0.35);
      }
    } else if (presetId === 'emblem-crest') {
      // Pointed angular heraldic crest with chevron crown & inner border
      const buildCrest = (scaleF: number): Point2D[] => {
        const hw = (ew / 2) * scaleF;
        const hh = (eh / 2) * scaleF;
        return [
          { x: cx, y: cy - hh },
          { x: cx + hw * 0.58, y: cy - hh * 0.86 },
          { x: cx + hw, y: cy - hh * 0.92 },
          { x: cx + hw * 0.92, y: cy + hh * 0.12 },
          { x: cx + hw * 0.56, y: cy + hh * 0.64 },
          { x: cx, y: cy + hh },
          { x: cx - hw * 0.56, y: cy + hh * 0.64 },
          { x: cx - hw * 0.92, y: cy + hh * 0.12 },
          { x: cx - hw, y: cy - hh * 0.92 },
          { x: cx - hw * 0.58, y: cy - hh * 0.86 },
        ];
      };
      addPoly(curves, buildCrest(1));
      addPoly(curves, buildCrest(0.84));
      addSeg(curves, left, cy - eh * 0.16, right, cy - eh * 0.16);
      addSeg(curves, left + ew * 0.08, cy + eh * 0.12, right - ew * 0.08, cy + eh * 0.12);
      if (p.includeCenterAxes) {
        addSeg(curves, cx, top, cx, bot);
      }
      if (p.includeDiagonals) {
        addSeg(curves, left + ew * 0.05, top + eh * 0.05, cx, bot);
        addSeg(curves, right - ew * 0.05, top + eh * 0.05, cx, bot);
      }
    } else if (presetId === 'emblem-seal') {
      // Circular scalloped stamp / seal emblem
      const scallops = Math.max(8, Math.min(16, Math.round(p.density) * 2));
      const outerR = half * 0.92;
      const ring1 = half * 0.78;
      const ring2 = half * 0.56;
      const coreR = half * 0.3;
      addCircle(curves, cx, cy, outerR);
      addCircle(curves, cx, cy, ring1);
      addCircle(curves, cx, cy, ring2);
      addCircle(curves, cx, cy, coreR);

      // Scalloped polygon crown between ring1 and outerR
      const starPts: Point2D[] = [];
      for (let i = 0; i < scallops * 2; i++) {
        const a = -Math.PI / 2 + (TAU * i) / (scallops * 2);
        const r = i % 2 === 0 ? half : outerR;
        starPts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
      }
      addPoly(curves, starPts);

      if (p.includeCenterAxes) {
        addSeg(curves, cx - outerR, cy, cx + outerR, cy);
        addSeg(curves, cx, cy - outerR, cx, cy + outerR);
      }
      // Horizontal ribbon slot across the seal
      const bandH = half * 0.18;
      addSeg(curves, cx - half, cy - bandH, cx + half, cy - bandH);
      addSeg(curves, cx - half, cy + bandH, cx + half, cy + bandH);
    } else if (presetId === 'emblem-octagon') {
      // Sporty chamfered octagon badge (double frame + crossing bands)
      const makeOct = (w: number, h: number, c: number): Point2D[] => {
        const hw = w / 2;
        const hh = h / 2;
        return [
          { x: cx - hw + c, y: cy - hh },
          { x: cx + hw - c, y: cy - hh },
          { x: cx + hw, y: cy - hh + c },
          { x: cx + hw, y: cy + hh - c },
          { x: cx + hw - c, y: cy + hh },
          { x: cx - hw + c, y: cy + hh },
          { x: cx - hw, y: cy + hh - c },
          { x: cx - hw, y: cy - hh + c },
        ];
      };
      const ch = Math.min(ew, eh) * 0.24;
      addPoly(curves, makeOct(ew, eh, ch));
      addPoly(curves, makeOct(ew * 0.84, eh * 0.84, ch * 0.82));
      addPoly(curves, makeOct(ew * 0.54, eh * 0.54, ch * 0.52));
      if (p.includeCenterAxes) {
        addSeg(curves, cx - ew / 2, cy, cx + ew / 2, cy);
        addSeg(curves, cx, cy - eh / 2, cx, cy + eh / 2);
      }
      if (p.includeDiagonals) {
        addSeg(curves, cx - ew / 2, cy - eh / 2, cx + ew / 2, cy + eh / 2);
        addSeg(curves, cx + ew / 2, cy - eh / 2, cx - ew / 2, cy + eh / 2);
      }
      if (p.includeCircles) {
        addCircle(curves, cx, cy, Math.min(ew, eh) * 0.34);
      }
    } else {
      // emblem-ribbon: Diamond emblem crossed by horizontal banner
      const hw = ew / 2;
      const hh = eh / 2;
      const makeDiamond = (s: number): Point2D[] => [
        { x: cx, y: cy - hh * s },
        { x: cx + hw * s, y: cy },
        { x: cx, y: cy + hh * s },
        { x: cx - hw * s, y: cy },
      ];
      addPoly(curves, makeDiamond(1));
      addPoly(curves, makeDiamond(0.84));
      addPoly(curves, makeDiamond(0.56));
      // Central banner strip
      const bw = ew * 0.52;
      const bh = eh * 0.14;
      addPoly(curves, [
        { x: cx - bw, y: cy - bh },
        { x: cx + bw, y: cy - bh },
        { x: cx + bw * 0.92, y: cy },
        { x: cx + bw, y: cy + bh },
        { x: cx - bw, y: cy + bh },
        { x: cx - bw * 0.92, y: cy },
      ]);
      if (p.includeCenterAxes) {
        addSeg(curves, cx, cy - hh, cx, cy + hh);
        addSeg(curves, cx - bw, cy, cx + bw, cy);
      }
    }
  } else if (family === 'iconic') {
    if (presetId === 'iconic-squircle') {
      // Classic App Icon keyline grid
      addPoly(curves, [
        { x: minX, y: minY },
        { x: maxX, y: minY },
        { x: maxX, y: maxY },
        { x: minX, y: maxY },
      ]);
      const inset1 = size * 0.1;
      const inset2 = size * 0.22;
      addPoly(curves, [
        { x: minX + inset1, y: minY + inset1 },
        { x: maxX - inset1, y: minY + inset1 },
        { x: maxX - inset1, y: maxY - inset1 },
        { x: minX + inset1, y: maxY - inset1 },
      ]);
      addPoly(curves, [
        { x: minX + inset2, y: minY + inset2 },
        { x: maxX - inset2, y: minY + inset2 },
        { x: maxX - inset2, y: maxY - inset2 },
        { x: minX + inset2, y: maxY - inset2 },
      ]);
      addCircle(curves, cx, cy, half);
      addCircle(curves, cx, cy, half * 0.72);
      addCircle(curves, cx, cy, half * 0.42);
      addSeg(curves, minX, minY, maxX, maxY);
      addSeg(curves, maxX, minY, minX, maxY);
      addSeg(curves, cx, minY, cx, maxY);
      addSeg(curves, minX, cy, maxX, cy);
    } else {
      // Bauhaus composition: square + inscribed circle + equilateral triangle + 45° + thirds
      addPoly(curves, [
        { x: minX, y: minY },
        { x: maxX, y: minY },
        { x: maxX, y: maxY },
        { x: minX, y: maxY },
      ]);
      addCircle(curves, cx, cy, half);
      addCircle(curves, cx, cy, half * 0.5);
      addPoly(curves, [
        { x: cx, y: minY },
        { x: maxX, y: maxY },
        { x: minX, y: maxY },
      ]);
      addSeg(curves, minX, cy, maxX, cy);
      addSeg(curves, cx, minY, cx, maxY);
      addSeg(curves, minX, minY, maxX, maxY);
      addSeg(curves, maxX, minY, minX, maxY);
    }
  } else if (family === 'free') {
    if (presetId === 'free-duet') {
      const r = half * 0.48;
      addCircle(curves, cx - r * 0.55, cy, r);
      addCircle(curves, cx + r * 0.55, cy, r);
      addSeg(curves, minX, cy, maxX, cy);
      addSeg(curves, cx, minY, cx, maxY);
    } else {
      addPoly(curves, [
        { x: minX, y: minY },
        { x: maxX, y: minY },
        { x: maxX, y: maxY },
        { x: minX, y: maxY },
      ]);
      addCircle(curves, cx, cy, half * 0.7);
      addSeg(curves, minX, cy, maxX, cy);
      addSeg(curves, cx, minY, cx, maxY);
    }
  }

  // Apply global rotation around center
  const rotRad = (p.rotation * Math.PI) / 180;
  if (Math.abs(rotRad) > 1e-4) {
    return curves.map((c) => rotateCurve(c, rotRad, cx, cy));
  }
  return curves;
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

/** Generate an inspiring surprise grid for quick exploration */
export function generateSurpriseGrid(excludePresetId?: string): GridConfig {
  const pool = GRID_PRESETS.filter((p) => p.family !== 'free' && p.id !== excludePresetId);
  const chosen = pool[Math.floor(Math.random() * pool.length)] ?? GRID_PRESETS[0];
  const rotations = [0, 0, 0, 15, 30, 45];
  const rot = chosen.family === 'emblem' || chosen.family === 'monogram' ? 0 : rotations[Math.floor(Math.random() * rotations.length)];
  const densityDelta = Math.random() > 0.5 ? 1 : 0;
  return {
    family: chosen.family,
    presetId: chosen.id,
    params: {
      ...chosen.defaults,
      density: Math.min(8, Math.max(2, chosen.defaults.density + (Math.random() > 0.65 ? densityDelta : 0))),
      rotation: rot,
      includeDiagonals: chosen.family === 'sacred' ? Math.random() > 0.55 : chosen.defaults.includeDiagonals,
      includeCircles: chosen.family === 'square' || chosen.family === 'emblem' ? Math.random() > 0.35 : chosen.defaults.includeCircles,
    },
  };
}
