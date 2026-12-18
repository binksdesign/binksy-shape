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

export interface GridPreset {
  id: string;
  family: GridFamilyId;
  nameFr: string;
  nameEn: string;
  descriptionFr: string;
  descriptionEn: string;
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
  'monogram',
  'free',
];

/** Backward-compatible mapping for projects saved with earlier preset IDs */
const LEGACY_PRESET_ALIASES: Record<string, string> = {
  'sq-3x3': 'sq-pure-3',
  'sq-4x4': 'sq-pure-4',
  'sq-6x6': 'sq-pure-6',
  'sq-8x8': 'sq-pure-8',
  'iso-cube': 'iso-hex-matrix',
  'iso-ribbon': 'iso-hex-matrix',
  'iso-steep': 'iso-cube-block',
  'tri-equi': 'tri-equilateral',
  'tri-diamond': 'dia-lattice',
  'tri-chevron': 'tri-pyramid-chevron',
  'hex-crystal': 'hex-concentric',
  'sacred-concentric': 'circ-starburst',
  'polar-8': 'circ-polar',
  'polar-12': 'circ-polar',
  'polar-6': 'circ-polar',
  'emblem-shield': 'emblem-shield-ogive',
  'emblem-ribbon': 'dia-banner',
  'iconic-pixel': 'sq-pure-6',
};

export const GRID_PRESETS: GridPreset[] = [
  // =========================================================================
  // 1. SQUARE & MODULAR (Carrés — inspired by square #1–#21)
  // =========================================================================
  {
    id: 'sq-pure-3',
    family: 'square',
    nameFr: 'Carrés 3×3',
    nameEn: 'Pure Squares 3×3',
    descriptionFr: 'Grille carrée pure 3×3 sans traits parasites.',
    descriptionEn: 'Clean 3×3 pure square grid.',
    defaults: params({ density: 3, includeDiagonals: false, includeCircles: false, margin: 120 }),
    supportedParams: ['density', 'rotation', 'scale', 'includeDiagonals', 'includeCircles', 'circlesCount'],
  },
  {
    id: 'sq-pure-4',
    family: 'square',
    nameFr: 'Carrés 4×4',
    nameEn: 'Pure Squares 4×4',
    descriptionFr: 'Grille carrée classique 4×4 idéale pour monogrammes nets.',
    descriptionEn: 'Classic 4×4 square matrix for structured geometric marks.',
    defaults: params({ density: 4, includeDiagonals: false, includeCircles: false, margin: 115 }),
    supportedParams: ['density', 'rotation', 'scale', 'includeDiagonals', 'includeCircles', 'circlesCount'],
  },
  {
    id: 'sq-pure-6',
    family: 'square',
    nameFr: 'Carrés 6×6',
    nameEn: 'Pure Squares 6×6',
    descriptionFr: 'Trame suisse fine 6×6 pour icônes et grilles pixel.',
    descriptionEn: 'Crisp Swiss 6×6 square matrix for icons and modular logos.',
    defaults: params({ density: 6, includeDiagonals: false, includeCircles: false, margin: 110 }),
    supportedParams: ['density', 'rotation', 'scale', 'includeDiagonals', 'includeCircles', 'circlesCount'],
  },
  {
    id: 'sq-pure-8',
    family: 'square',
    nameFr: 'Carrés 8×8',
    nameEn: 'Pure Squares 8×8',
    descriptionFr: 'Haute précision 8×8 pour logotypes géométriques et pixel.',
    descriptionEn: 'High-density 8×8 square grid for detailed modular marks.',
    defaults: params({ density: 8, includeDiagonals: false, includeCircles: false, margin: 105 }),
    supportedParams: ['density', 'rotation', 'scale', 'includeDiagonals', 'includeCircles', 'circlesCount'],
  },
  {
    id: 'sq-diagonals',
    family: 'square',
    nameFr: 'Carrés & Diagonales',
    nameEn: 'Squares & Diagonals',
    descriptionFr: 'Trame carrée traversée par diagonales à 45°.',
    descriptionEn: 'Square lattice crossed by crisp 45° diagonals.',
    defaults: params({ density: 4, includeDiagonals: true, includeCircles: false, margin: 115 }),
    supportedParams: ['density', 'rotation', 'scale', 'includeCircles', 'circlesCount'],
  },
  {
    id: 'sq-diamond-overlay',
    family: 'square',
    nameFr: 'Carré + Losange 45°',
    nameEn: 'Square + 45° Diamond',
    descriptionFr: 'Grille carrée superposée à sa rotation à 45° pour facettes et initiales.',
    descriptionEn: 'Orthogonal square grid overlaid with a 45° rotated lattice.',
    defaults: params({ density: 4, includeCircles: false, margin: 145 }),
    supportedParams: ['density', 'rotation', 'scale', 'includeCircles', 'circlesCount'],
  },
  {
    id: 'sq-italic-strips',
    family: 'square',
    nameFr: 'Bandes Italiques',
    nameEn: 'Italic Slant Strips',
    descriptionFr: 'Bandes horizontales croisées par diagonales inclinées pour sigles dynamiques.',
    descriptionEn: 'Horizontal bands crossed by slanted diagonal strips for speed monograms.',
    defaults: params({ density: 4, angle: 60, margin: 115 }),
    supportedParams: ['density', 'angle', 'rotation', 'scale'],
  },

  // =========================================================================
  // 2. CIRCLES & RINGS (Cercles — inspired by circle #1–#45)
  // =========================================================================
  {
    id: 'circ-square-matrix',
    family: 'circle',
    nameFr: 'Cercle + Grille Carrée',
    nameEn: 'Circle + Square Grid',
    descriptionFr: 'Cercles concentriques inscrits dans une grille carrée modulaire.',
    descriptionEn: 'Concentric circles overlaid onto a modular square matrix.',
    defaults: params({ density: 4, circlesCount: 3, includeDiagonals: false, margin: 115 }),
    supportedParams: ['density', 'circlesCount', 'rotation', 'scale', 'includeDiagonals'],
  },
  {
    id: 'circ-twin-rings',
    family: 'circle',
    nameFr: 'Double Cercles',
    nameEn: 'Twin Concentric Rings',
    descriptionFr: 'Deux systèmes d’anneaux concentriques croisés pour liens, yeux et infini.',
    descriptionEn: 'Two interlocking concentric circle systems for links and infinity marks.',
    defaults: params({ circlesCount: 3, aspectRatio: 0.72, includeCenterAxes: true, includeDiagonals: false, margin: 115 }),
    supportedParams: ['circlesCount', 'aspectRatio', 'rotation', 'scale', 'includeCenterAxes', 'includeDiagonals'],
  },
  {
    id: 'circ-triple-trinity',
    family: 'circle',
    nameFr: 'Triple Cercles (Trinité)',
    nameEn: 'Triple Circles (Trinity)',
    descriptionFr: 'Trois jeux de cercles concentriques en triangle pour nœuds et trèfles.',
    descriptionEn: 'Three overlapping concentric circle clusters for knots and organic marks.',
    defaults: params({ circlesCount: 3, aspectRatio: 0.78, includeCenterAxes: false, margin: 115 }),
    supportedParams: ['circlesCount', 'aspectRatio', 'rotation', 'scale', 'includeCenterAxes'],
  },
  {
    id: 'circ-starburst',
    family: 'circle',
    nameFr: 'Cercle + Diagonales 45°',
    nameEn: 'Circle + 45° Starburst',
    descriptionFr: 'Cercles concentriques, cadre carré et axes à 45°.',
    descriptionEn: 'Concentric circles combined with square frame and 45° axes.',
    defaults: params({ density: 4, circlesCount: 3, includeCenterAxes: true, margin: 115 }),
    supportedParams: ['density', 'circlesCount', 'rotation', 'scale', 'includeCenterAxes'],
  },
  {
    id: 'circ-vertical-bars',
    family: 'circle',
    nameFr: 'Cercle + Barres Verticales',
    nameEn: 'Circle + Vertical Bars',
    descriptionFr: 'Cercles découpés par barres verticales régulières pour monogrammes ronds.',
    descriptionEn: 'Circles sliced by parallel vertical bars for bold circular monograms.',
    defaults: params({ density: 6, circlesCount: 2, includeCenterAxes: true, margin: 115 }),
    supportedParams: ['density', 'circlesCount', 'rotation', 'scale', 'includeCenterAxes'],
  },
  {
    id: 'circ-polar',
    family: 'circle',
    nameFr: 'Polaire & Rosace',
    nameEn: 'Polar & Rosette',
    descriptionFr: 'Secteurs radiaux réguliers et anneaux concentriques calibrés.',
    descriptionEn: 'Even radial sectors combined with concentric rings.',
    defaults: params({ density: 8, circlesCount: 4, margin: 110 }),
    supportedParams: ['density', 'circlesCount', 'rotation', 'scale'],
  },

  // =========================================================================
  // 3. EMBLEMS & SHIELDS (Emblèmes — inspired by shield #1–#16 + heraldry)
  // =========================================================================
  {
    id: 'shield-angular-chevron',
    family: 'emblem',
    nameFr: 'Blason Facettes V',
    nameEn: 'Faceted Chevron Shield',
    descriptionFr: 'Barres verticales croisées par chevrons en V symétriques (style sport/tech).',
    descriptionEn: 'Vertical stripes intersected by symmetric V-chevrons for modern shields.',
    defaults: params({ density: 4, angle: 55, aspectRatio: 0.8, includeCenterAxes: true, margin: 110 }),
    supportedParams: ['density', 'angle', 'aspectRatio', 'rotation', 'scale', 'includeCenterAxes'],
  },
  {
    id: 'shield-tri-circle',
    family: 'emblem',
    nameFr: 'Écu Tri-Cercles',
    nameEn: 'Tri-Circle Curved Shield',
    descriptionFr: 'Trois systèmes de cercles concentriques formant un blason courbe à bandes.',
    descriptionEn: 'Three overlapping concentric circle clusters carving a modern curved shield.',
    defaults: params({ circlesCount: 4, aspectRatio: 0.82, includeCenterAxes: true, margin: 105 }),
    supportedParams: ['circlesCount', 'aspectRatio', 'rotation', 'scale', 'includeCenterAxes'],
  },
  {
    id: 'shield-orbit-wings',
    family: 'emblem',
    nameFr: 'Blason Orbites & Ailes',
    nameEn: 'Layered Orbit Shield',
    descriptionFr: 'Cercles décalés verticalement pour chevrons courbes, ailes et flammes.',
    descriptionEn: 'Vertically staggered circles forming layered curved crescents and wings.',
    defaults: params({ circlesCount: 4, aspectRatio: 0.78, includeCenterAxes: true, margin: 110 }),
    supportedParams: ['circlesCount', 'aspectRatio', 'rotation', 'scale', 'includeCenterAxes'],
  },
  {
    id: 'emblem-shield-ogive',
    family: 'emblem',
    nameFr: 'Écusson Ogive Classique',
    nameEn: 'Classic Ogive Shield',
    descriptionFr: 'Blason héraldique courbe en ogive avec bordure interne et divisions.',
    descriptionEn: 'Curved heraldic ogive shield with inner frame and horizontal divisions.',
    defaults: params({ density: 3, aspectRatio: 0.82, includeCenterAxes: true, includeDiagonals: true, margin: 110 }),
    supportedParams: ['density', 'aspectRatio', 'rotation', 'scale', 'includeCenterAxes', 'includeDiagonals'],
  },
  {
    id: 'emblem-crest',
    family: 'emblem',
    nameFr: 'Blason Couronné',
    nameEn: 'Crowned Heraldic Crest',
    descriptionFr: 'Écu anguleux à sommet couronné, double bordure et partitions.',
    descriptionEn: 'Crowned angular heraldic crest with nested border and partitions.',
    defaults: params({ aspectRatio: 0.82, includeCenterAxes: true, includeDiagonals: true, margin: 110 }),
    supportedParams: ['aspectRatio', 'rotation', 'scale', 'includeCenterAxes', 'includeDiagonals'],
  },
  {
    id: 'emblem-seal',
    family: 'emblem',
    nameFr: 'Sceau & Tampon',
    nameEn: 'Scalloped Stamp Seal',
    descriptionFr: 'Couronne crantée, bagues concentriques et bandeau central.',
    descriptionEn: 'Scalloped stamp crown with concentric rings and central ribbon.',
    defaults: params({ density: 6, circlesCount: 3, includeCenterAxes: true, margin: 105 }),
    supportedParams: ['density', 'circlesCount', 'rotation', 'scale', 'includeCenterAxes'],
  },
  {
    id: 'emblem-octagon',
    family: 'emblem',
    nameFr: 'Badge Octogonal',
    nameEn: 'Octagon Sport Badge',
    descriptionFr: 'Triple plaque chanfreinée style label et club sportif.',
    descriptionEn: 'Triple chamfered sport badge frame with crossing guides.',
    defaults: params({ aspectRatio: 0.92, circlesCount: 2, includeCenterAxes: true, includeDiagonals: true, includeCircles: true, margin: 110 }),
    supportedParams: ['aspectRatio', 'rotation', 'scale', 'includeCenterAxes', 'includeDiagonals', 'includeCircles', 'circlesCount'],
  },

  // =========================================================================
  // 4. PINS & DROPS (Gouttes & Pins — inspired by pin #1–#15)
  // =========================================================================
  {
    id: 'pin-teardrop',
    family: 'pin',
    nameFr: 'Goutte / Pin 45°',
    nameEn: 'Location Pin 45°',
    descriptionFr: 'Grille carrée à 45° et cercles inscrits pour pins, gouttes et V arrondis.',
    descriptionEn: '45° square grid with inscribed concentric circles for pins and drops.',
    defaults: params({ density: 4, circlesCount: 2, margin: 120 }),
    supportedParams: ['density', 'circlesCount', 'rotation', 'scale'],
  },
  {
    id: 'pin-rounded-d',
    family: 'pin',
    nameFr: 'Cadre D Arrondi',
    nameEn: 'Rounded-D Pin Matrix',
    descriptionFr: 'Carré modulaire + cercles tangents pour lettres arrondies (P, D, E, S, C).',
    descriptionEn: 'Modular square grid with tangent concentric circles for rounded monograms.',
    defaults: params({ density: 5, circlesCount: 3, includeDiagonals: false, margin: 115 }),
    supportedParams: ['density', 'circlesCount', 'rotation', 'scale', 'includeDiagonals'],
  },
  {
    id: 'pin-drop-flame',
    family: 'pin',
    nameFr: 'Goutte Tangente',
    nameEn: 'Tangent Teardrop',
    descriptionFr: 'Cercle supérieur et tangentes pointées vers le bas avec anneaux internes.',
    descriptionEn: 'Upper circle with exact tangent edges meeting at the apex point.',
    defaults: params({ circlesCount: 3, aspectRatio: 0.78, includeCenterAxes: true, margin: 110 }),
    supportedParams: ['circlesCount', 'aspectRatio', 'rotation', 'scale', 'includeCenterAxes'],
  },

  // =========================================================================
  // 5. DIAMONDS & GEMS (Diamants — inspired by diamond #1–#7)
  // =========================================================================
  {
    id: 'dia-cut-gem',
    family: 'diamond',
    nameFr: 'Diamant Taillé',
    nameEn: 'Cut Gem Diamond',
    descriptionFr: 'Grille losange à 45° tranchée par deux horizontales de couronne.',
    descriptionEn: '45° diamond square lattice with crown cut lines near the top.',
    defaults: params({ density: 5, includeCenterAxes: false, margin: 115 }),
    supportedParams: ['density', 'rotation', 'scale', 'includeCenterAxes'],
  },
  {
    id: 'dia-lattice',
    family: 'diamond',
    nameFr: 'Losange 45°',
    nameEn: 'Diamond 45° Lattice',
    descriptionFr: 'Maillage losange pur à 45° pour facettes et rubans diagonaux.',
    descriptionEn: 'Pure 45° rotated diamond lattice for faceted symbols.',
    defaults: params({ density: 4, includeCenterAxes: true, includeCircles: false, circlesCount: 2, margin: 120 }),
    supportedParams: ['density', 'rotation', 'scale', 'includeCenterAxes', 'includeCircles', 'circlesCount'],
  },
  {
    id: 'dia-banner',
    family: 'diamond',
    nameFr: 'Losange & Bannière',
    nameEn: 'Diamond & Banner',
    descriptionFr: 'Cadre losange double traversé par un bandeau horizontal.',
    descriptionEn: 'Double diamond frame crossed by a central banner strip.',
    defaults: params({ aspectRatio: 0.96, includeCenterAxes: true, margin: 110 }),
    supportedParams: ['aspectRatio', 'rotation', 'scale', 'includeCenterAxes'],
  },

  // =========================================================================
  // 6. TRIANGLES & PYRAMIDS (Triangles — inspired by triangle #1–#15)
  // =========================================================================
  {
    id: 'tri-banded-penrose',
    family: 'triangle',
    nameFr: 'Triangle Bandes 60°',
    nameEn: '60° Banded Penrose',
    descriptionFr: 'Trois faisceaux de rubans à 60° pour triangles impossibles, A et M.',
    descriptionEn: 'Three 60° parallel band families for impossible triangles and folded A/M marks.',
    defaults: params({ density: 4, includeCenterAxes: false, margin: 110 }),
    supportedParams: ['density', 'rotation', 'scale', 'includeCenterAxes'],
  },
  {
    id: 'tri-pyramid-chevron',
    family: 'triangle',
    nameFr: 'Pyramide Chevrons',
    nameEn: 'Folded Chevron Pyramid',
    descriptionFr: 'Triangle divisé par un axe central et des bandes pliées en chevron 3D.',
    descriptionEn: 'Triangular frame with central spine and folded 3D chevron strips.',
    defaults: params({ density: 5, angle: 20, aspectRatio: 0.9, margin: 110 }),
    supportedParams: ['density', 'angle', 'aspectRatio', 'rotation', 'scale'],
  },
  {
    id: 'tri-equilateral',
    family: 'triangle',
    nameFr: 'Trame Équilatérale 60°',
    nameEn: 'Equilateral 60° Grid',
    descriptionFr: 'Maillage triangulaire régulier pour marques pointues et directionnelles.',
    descriptionEn: 'Regular equilateral triangular lattice for directional logos.',
    defaults: params({ density: 4, angle: 60, includeCircles: false, circlesCount: 2, margin: 115 }),
    supportedParams: ['density', 'angle', 'rotation', 'scale', 'includeCircles', 'circlesCount'],
  },
  {
    id: 'tri-twin-peaks',
    family: 'triangle',
    nameFr: 'Double Sommet (M)',
    nameEn: 'Twin Peaks (M)',
    descriptionFr: 'Deux sommets triangulaires imbriqués avec rubans parallèles.',
    descriptionEn: 'Twin interlocking mountain peaks with parallel strip guides.',
    defaults: params({ density: 3, includeCenterAxes: true, margin: 115 }),
    supportedParams: ['density', 'rotation', 'scale', 'includeCenterAxes'],
  },

  // =========================================================================
  // 7. POLYGONS & ISOMETRIC (Polygones — inspired by polygon #1–#8)
  // =========================================================================
  {
    id: 'iso-hex-matrix',
    family: 'polygon',
    nameFr: 'Matrice Iso Hexagone',
    nameEn: 'Isometric Hex Matrix',
    descriptionFr: 'Grille isométrique 3 axes dans un hexagone pour cubes et lettres 3D.',
    descriptionEn: '3-axis isometric matrix bounded inside a hexagon for 3D cubes and monograms.',
    defaults: params({ density: 4, angle: 30, includeCircles: false, circlesCount: 2, margin: 110 }),
    supportedParams: ['density', 'angle', 'rotation', 'scale', 'includeCircles', 'circlesCount'],
  },
  {
    id: 'iso-cube-block',
    family: 'polygon',
    nameFr: 'Cube 3D Subdivisé',
    nameEn: 'Subdivided 3D Cube',
    descriptionFr: 'Cube isométrique à 3 faces subdivisées pour monogrammes en volume.',
    descriptionEn: '3-face isometric cube block with subdivided panels for 3D letterforms.',
    defaults: params({ density: 4, angle: 30, margin: 110 }),
    supportedParams: ['density', 'angle', 'rotation', 'scale'],
  },
  {
    id: 'hex-honeycomb',
    family: 'polygon',
    nameFr: 'Nid d’abeille',
    nameEn: 'Honeycomb Cluster',
    descriptionFr: 'Rosace de 7 alvéoles hexagonales reliées.',
    descriptionEn: 'Cluster of 7 interlocking hexagons.',
    defaults: params({ includeDiagonals: false, includeCircles: false, circlesCount: 2, margin: 110 }),
    supportedParams: ['rotation', 'scale', 'includeDiagonals', 'includeCircles', 'circlesCount'],
  },
  {
    id: 'hex-concentric',
    family: 'polygon',
    nameFr: 'Hexagones Concentriques',
    nameEn: 'Concentric Hexagons',
    descriptionFr: 'Hexagones emboîtés avec rayons et cercles inscrits.',
    descriptionEn: 'Nested concentric hexagons with radial spokes and optional circles.',
    defaults: params({ density: 4, includeDiagonals: true, includeCircles: false, circlesCount: 2, margin: 110 }),
    supportedParams: ['density', 'rotation', 'scale', 'includeDiagonals', 'includeCircles', 'circlesCount'],
  },
  {
    id: 'poly-octagon-grid',
    family: 'polygon',
    nameFr: 'Octogone Modulaire',
    nameEn: 'Modular Octagon',
    descriptionFr: 'Octogones concentriques et 8 axes radiaux réguliers.',
    descriptionEn: 'Nested octagons crossed by 8 regular radial axes.',
    defaults: params({ density: 3, includeDiagonals: true, includeCircles: false, circlesCount: 2, margin: 110 }),
    supportedParams: ['density', 'rotation', 'scale', 'includeDiagonals', 'includeCircles', 'circlesCount'],
  },

  // =========================================================================
  // 8. STARS & RAYS (Étoiles — inspired by star #1–#4)
  // =========================================================================
  {
    id: 'star-faceted',
    family: 'star',
    nameFr: 'Étoile 5 Branches',
    nameEn: 'Faceted 5-Point Star',
    descriptionFr: 'Pentagramme géométrique et rayons centraux pour étoiles facettées 3D.',
    descriptionEn: 'Pentagram construction lines and center rays for 3D faceted stars.',
    defaults: params({ includeCircles: false, circlesCount: 2, margin: 105 }),
    supportedParams: ['rotation', 'scale', 'includeCircles', 'circlesCount'],
  },
  {
    id: 'star-striped',
    family: 'star',
    nameFr: 'Étoile Rayée',
    nameEn: 'Striped Star',
    descriptionFr: 'Silhouette d’étoile découpée par rayures obliques ou croisées.',
    descriptionEn: '5-point star silhouette sliced by angled or crosshatched stripes.',
    defaults: params({ density: 5, angle: 35, includeDiagonals: false, margin: 105 }),
    supportedParams: ['density', 'angle', 'rotation', 'scale', 'includeDiagonals'],
  },
  {
    id: 'star-banded-rays',
    family: 'star',
    nameFr: 'Étoile Bandes Radiales',
    nameEn: 'Banded Star Rays',
    descriptionFr: '5 faisceaux de bandes parallèles croisés au centre de l’étoile.',
    descriptionEn: 'Five parallel ribbon beams radiating across the star axes.',
    defaults: params({ density: 3, margin: 105 }),
    supportedParams: ['density', 'rotation', 'scale'],
  },
  {
    id: 'star-8point',
    family: 'star',
    nameFr: 'Étoile Polaire 8 Axes',
    nameEn: '8-Point Compass Star',
    descriptionFr: 'Double carré croisé à 45° pour étoiles polaires et roses des vents.',
    descriptionEn: 'Dual 45° crossed squares for compass roses and 8-point stars.',
    defaults: params({ density: 3, includeCircles: true, circlesCount: 2, margin: 115 }),
    supportedParams: ['density', 'rotation', 'scale', 'includeCircles', 'circlesCount'],
  },

  // =========================================================================
  // 9. GOLDEN RATIO & SACRED GEOMETRY
  // =========================================================================
  {
    id: 'gold-circles',
    family: 'golden',
    nameFr: 'Cercles d’Or φ',
    nameEn: 'Golden Circles φ',
    descriptionFr: 'Suite de cercles proportionnels 1 : 1,618 tangents.',
    descriptionEn: 'Tangent circles scaled by the golden ratio 1:1.618.',
    defaults: params({ circlesCount: 5, includeCenterAxes: true, includeDiagonals: true, margin: 100 }),
    supportedParams: ['circlesCount', 'rotation', 'scale', 'includeCenterAxes', 'includeDiagonals'],
  },
  {
    id: 'gold-fibonacci',
    family: 'golden',
    nameFr: 'Spirale Fibonacci',
    nameEn: 'Fibonacci Spiral',
    descriptionFr: 'Rectangles d’or imbriqués et arcs de spirale φ.',
    descriptionEn: 'Nested golden rectangles with Fibonacci spiral arcs.',
    defaults: params({ circlesCount: 6, includeCenterAxes: false, margin: 105 }),
    supportedParams: ['circlesCount', 'rotation', 'scale', 'includeCenterAxes'],
  },
  {
    id: 'gold-matrix',
    family: 'golden',
    nameFr: 'Matrice φ Croisée',
    nameEn: 'Golden Matrix φ',
    descriptionFr: 'Intersections du nombre d’or sur axes et cercles φ.',
    descriptionEn: 'Golden ratio section lines crossed with concentric φ circles.',
    defaults: params({ circlesCount: 4, includeCenterAxes: true, includeDiagonals: true, includeCircles: true, margin: 110 }),
    supportedParams: ['circlesCount', 'rotation', 'scale', 'includeCenterAxes', 'includeDiagonals', 'includeCircles'],
  },
  {
    id: 'sacred-vesica',
    family: 'golden',
    nameFr: 'Vesica Piscis',
    nameEn: 'Vesica Piscis',
    descriptionFr: 'Deux cercles entrecroisés avec axes et cercle englobant.',
    descriptionEn: 'Interlocking twin circles with axial construction.',
    defaults: params({ circlesCount: 3, includeCenterAxes: true, includeDiagonals: true, margin: 120 }),
    supportedParams: ['circlesCount', 'rotation', 'scale', 'includeCenterAxes', 'includeDiagonals'],
  },
  {
    id: 'sacred-seed',
    family: 'golden',
    nameFr: 'Graine de Vie',
    nameEn: 'Seed of Life',
    descriptionFr: 'Pétales géométriques symétriques pour symboles organiques.',
    descriptionEn: 'Symmetrical overlapping circles for fluid brand symbols.',
    defaults: params({ circlesCount: 6, includeCenterAxes: false, margin: 110 }),
    supportedParams: ['circlesCount', 'rotation', 'scale', 'includeCenterAxes'],
  },
  {
    id: 'sacred-flower',
    family: 'golden',
    nameFr: 'Fleur de Vie',
    nameEn: 'Flower of Life',
    descriptionFr: 'Rosace géométrique à 13 cercles pour pétales et blasons.',
    descriptionEn: '13-circle sacred geometry rosette.',
    defaults: params({ includeCenterAxes: false, margin: 105 }),
    supportedParams: ['rotation', 'scale', 'includeCenterAxes'],
  },

  // =========================================================================
  // 10. MONOGRAMS & ICONIC KEYLINES
  // =========================================================================
  {
    id: 'mono-s-curve',
    family: 'monogram',
    nameFr: 'Courbes S / 8',
    nameEn: 'S / 8 Curves',
    descriptionFr: 'Deux cercles superposés et fûts calibrés pour S, B, 8.',
    descriptionEn: 'Stacked concentric circles and stems built for S, B, and 8.',
    defaults: params({ aspectRatio: 0.72, includeCenterAxes: true, includeDiagonals: true, margin: 110 }),
    supportedParams: ['aspectRatio', 'rotation', 'scale', 'includeCenterAxes', 'includeDiagonals'],
  },
  {
    id: 'mono-capital',
    family: 'monogram',
    nameFr: 'Capitale Géométrique',
    nameEn: 'Geometric Capital',
    descriptionFr: 'Proportions classiques de lettre avec fûts, barres et diagonales.',
    descriptionEn: 'Classic capital letter matrix with stems, bars, and diagonals.',
    defaults: params({ density: 5, aspectRatio: 0.82, includeDiagonals: true, includeCircles: true, circlesCount: 2, margin: 115 }),
    supportedParams: ['density', 'aspectRatio', 'rotation', 'scale', 'includeDiagonals', 'includeCircles', 'circlesCount'],
  },
  {
    id: 'mono-interlock',
    family: 'monogram',
    nameFr: 'Double Monogramme',
    nameEn: 'Interlocked Monogram',
    descriptionFr: 'Deux cadres entrelacés pour initiales croisées.',
    descriptionEn: 'Interlocking twin frames for crossed ligatures.',
    defaults: params({ includeDiagonals: true, includeCircles: true, circlesCount: 1, margin: 115 }),
    supportedParams: ['rotation', 'scale', 'includeDiagonals', 'includeCircles', 'circlesCount'],
  },
  {
    id: 'iconic-squircle',
    family: 'monogram',
    nameFr: 'Gabarit Icône App',
    nameEn: 'App Icon Keylines',
    descriptionFr: 'Gabarit icône mobile : cercles clés, carrés et diagonales.',
    descriptionEn: 'Mobile app icon keylines with key circles, squares, and diagonals.',
    defaults: params({ includeDiagonals: true, includeCenterAxes: true, margin: 110 }),
    supportedParams: ['rotation', 'scale', 'includeDiagonals', 'includeCenterAxes'],
  },
  {
    id: 'iconic-bauhaus',
    family: 'monogram',
    nameFr: 'Grille Bauhaus',
    nameEn: 'Bauhaus Grid',
    descriptionFr: 'Cercle, triangle et carré en dialogue strict.',
    descriptionEn: 'Circle, triangle, and square locked in Bauhaus balance.',
    defaults: params({ includeDiagonals: true, includeCenterAxes: true, margin: 115 }),
    supportedParams: ['rotation', 'scale', 'includeDiagonals', 'includeCenterAxes'],
  },

  // =========================================================================
  // 11. FREE / CUSTOM GRID BUILDER (Sur mesure)
  // =========================================================================
  {
    id: 'free-blank',
    family: 'free',
    nameFr: 'Toile Vierge',
    nameEn: 'Blank Board',
    descriptionFr: 'Cadre de référence minimal : trace tes propres cercles, droites et carrés.',
    descriptionEn: 'Minimal reference frame: place your own circles, lines, and rectangles.',
    defaults: params({ includeCenterAxes: true, includeDiagonals: false, includeCircles: false, circlesCount: 1, margin: 110 }),
    supportedParams: ['rotation', 'scale', 'includeCenterAxes', 'includeDiagonals', 'includeCircles', 'circlesCount'],
  },
  {
    id: 'free-canvas',
    family: 'free',
    nameFr: 'Cadre & Cercle Guide',
    nameEn: 'Frame & Guide Circle',
    descriptionFr: 'Cadre, axes centraux et cercle guide prêts à découper.',
    descriptionEn: 'Frame, center axes, and guide circle ready for custom slicing.',
    defaults: params({ includeCenterAxes: true, includeDiagonals: false, includeCircles: true, circlesCount: 1, margin: 115 }),
    supportedParams: ['rotation', 'scale', 'includeCenterAxes', 'includeDiagonals', 'includeCircles', 'circlesCount'],
  },
  {
    id: 'free-duet',
    family: 'free',
    nameFr: 'Duo de Cercles Libre',
    nameEn: 'Twin Starter Circles',
    descriptionFr: 'Deux cercles de base prêts à être enrichis par tes propres formes.',
    descriptionEn: 'Two starter circles ready to customize with magnetic primitives.',
    defaults: params({ includeCenterAxes: true, margin: 120 }),
    supportedParams: ['rotation', 'scale', 'includeCenterAxes'],
  },
];

export function resolvePresetId(presetId: string): string {
  return LEGACY_PRESET_ALIASES[presetId] ?? presetId;
}

export function getPresetById(presetId: string): GridPreset {
  const resolved = resolvePresetId(presetId);
  return GRID_PRESETS.find((p) => p.id === resolved) ?? GRID_PRESETS[0];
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

/**
 * Determine which grid parameter controls are currently ACTIVE for a GridConfig.
 * Any parameter NOT in the returned set should be greyed out / disabled in the UI.
 */
export function getActiveGridParams(config: GridConfig): Set<GridParamKey> {
  const preset = getPresetById(config.presetId);
  const active = new Set<GridParamKey>(preset.supportedParams);
  // If circles are optional on this grid and currently toggled OFF, circlesCount has no effect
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

function starPolygonPoints(cx: number, cy: number, outerR: number, innerR: number, points = 5): Point2D[] {
  const pts: Point2D[] = [];
  for (let i = 0; i < points * 2; i++) {
    const a = -Math.PI / 2 + (TAU * i) / (points * 2);
    const r = i % 2 === 0 ? outerR : innerR;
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

/** Clip an infinite line to a convex polygon (CCW or CW) */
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

/** Add a rotated N×N square grid centered at (cx, cy) with side length `side` */
function addRotatedSquareGrid(
  out: ConstructionCurve[],
  cx: number,
  cy: number,
  side: number,
  n: number,
  rotRad: number,
): void {
  const halfS = side / 2;
  const step = side / n;
  const cos = Math.cos(rotRad);
  const sin = Math.sin(rotRad);
  const xform = (lx: number, ly: number): Point2D => ({
    x: cx + lx * cos - ly * sin,
    y: cy + lx * sin + ly * cos,
  });
  for (let i = 0; i <= n; i++) {
    const off = -halfS + i * step;
    const v1 = xform(off, -halfS);
    const v2 = xform(off, halfS);
    addSeg(out, v1.x, v1.y, v2.x, v2.y);

    const h1 = xform(-halfS, off);
    const h2 = xform(halfS, off);
    addSeg(out, h1.x, h1.y, h2.x, h2.y);
  }
}

/** Build the analytical construction curves for any GridConfig */
export function generateGridCurves(config: GridConfig): ConstructionCurve[] {
  const preset = getPresetById(config.presetId);
  const presetId = preset.id;
  const p = config.params;
  const curves: ConstructionCurve[] = [];

  const half = Math.max(150, Math.min(440, (ARTBOARD_CENTER - p.margin) * p.scale));
  const minX = ARTBOARD_CENTER - half;
  const maxX = ARTBOARD_CENTER + half;
  const minY = ARTBOARD_CENTER - half;
  const maxY = ARTBOARD_CENTER + half;
  const size = half * 2;
  const cx = ARTBOARD_CENTER;
  const cy = ARTBOARD_CENTER;

  // -------------------------------------------------------------------------
  // 1. SQUARE FAMILY
  // -------------------------------------------------------------------------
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
    // 45° diagonal family across every cell step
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
  } else if (presetId === 'sq-diamond-overlay') {
    // Orthogonal square grid overlaid with 45°-rotated square grid (square #13–#20)
    const n = Math.max(2, Math.min(6, Math.round(p.density)));
    addRotatedSquareGrid(curves, cx, cy, size, n, 0);
    addRotatedSquareGrid(curves, cx, cy, size * 0.9, n, Math.PI / 4);
    if (p.includeCircles) {
      const count = Math.max(1, Math.min(4, Math.round(p.circlesCount)));
      for (let i = 1; i <= count; i++) {
        addCircle(curves, cx, cy, (half * i) / count);
      }
    }
  } else if (presetId === 'sq-italic-strips') {
    // Horizontal bands crossed by slanted ±angle strips (square #21)
    const rows = Math.max(2, Math.min(7, Math.round(p.density)));
    const aRad = (Math.max(30, Math.min(75, p.angle)) * Math.PI) / 180;
    const bandH = size * 0.62;
    const topY = cy - bandH / 2;
    const botY = cy + bandH / 2;
    const leftX = minX;
    const rightX = maxX;

    // Horizontal bands
    for (let i = 0; i <= rows; i++) {
      const y = topY + (bandH * i) / rows;
      addSeg(curves, leftX, y, rightX, y);
    }
    addSeg(curves, leftX, topY, leftX, botY);
    addSeg(curves, rightX, topY, rightX, botY);

    const dx = Math.cos(aRad);
    const dy = Math.sin(aRad);
    const stepX = size / (rows + 2);
    const count = Math.ceil(size / stepX) + 2;
    for (let i = -count; i <= count; i++) {
      const x0 = cx + i * stepX;
      const c1 = clipLineToBox(x0, cy, dx, -dy, leftX, rightX, topY, botY);
      if (c1) addSeg(curves, c1[0].x, c1[0].y, c1[1].x, c1[1].y);
      const c2 = clipLineToBox(x0, cy, dx, dy, leftX, rightX, topY, botY);
      if (c2) addSeg(curves, c2[0].x, c2[0].y, c2[1].x, c2[1].y);
    }
  }

  // -------------------------------------------------------------------------
  // 2. CIRCLE FAMILY
  // -------------------------------------------------------------------------
  else if (presetId === 'circ-square-matrix') {
    const n = Math.max(2, Math.min(8, Math.round(p.density)));
    const step = size / n;
    for (let i = 0; i <= n; i++) {
      const pos = minX + i * step;
      addSeg(curves, pos, minY, pos, maxY);
      addSeg(curves, minX, minY + i * step, maxX, minY + i * step);
    }
    const rings = Math.max(1, Math.min(5, Math.round(p.circlesCount)));
    for (let i = 1; i <= rings; i++) {
      addCircle(curves, cx, cy, (half * i) / rings);
    }
    if (p.includeDiagonals) {
      addSeg(curves, minX, minY, maxX, maxY);
      addSeg(curves, maxX, minY, minX, maxY);
    }
  } else if (presetId === 'circ-twin-rings') {
    // Two overlapping concentric circle clusters side-by-side (circle #11–#20)
    const rings = Math.max(2, Math.min(5, Math.round(p.circlesCount)));
    const outerR = half * 0.66;
    const spread = outerR * Math.max(0.32, Math.min(0.85, p.aspectRatio * 0.68));
    for (let i = 1; i <= rings; i++) {
      const r = (outerR * i) / rings;
      addCircle(curves, cx - spread, cy, r);
      addCircle(curves, cx + spread, cy, r);
    }
    if (p.includeCenterAxes) {
      addSeg(curves, cx - spread - outerR, cy, cx + spread + outerR, cy);
      addSeg(curves, cx, cy - outerR, cx, cy + outerR);
    }
    if (p.includeDiagonals) {
      addSeg(curves, cx - spread, cy - outerR, cx + spread, cy + outerR);
      addSeg(curves, cx + spread, cy - outerR, cx - spread, cy + outerR);
    }
  } else if (presetId === 'circ-triple-trinity') {
    // Three overlapping concentric circle clusters in equilateral triangle (circle #21–#30)
    const rings = Math.max(2, Math.min(4, Math.round(p.circlesCount)));
    const outerR = half * 0.58;
    const distFromCenter = outerR * Math.max(0.35, Math.min(0.75, p.aspectRatio * 0.62));
    for (let k = 0; k < 3; k++) {
      const a = -Math.PI / 2 + (TAU * k) / 3;
      const ccx = cx + Math.cos(a) * distFromCenter;
      const ccy = cy + Math.sin(a) * distFromCenter;
      for (let i = 1; i <= rings; i++) {
        addCircle(curves, ccx, ccy, (outerR * i) / rings);
      }
    }
    if (p.includeCenterAxes) {
      addSeg(curves, cx, cy - half, cx, cy + half);
      addSeg(curves, cx - half, cy, cx + half, cy);
    }
  } else if (presetId === 'circ-starburst') {
    // Concentric rings + N×N square grid + 45° diagonal rays (circle #31–#40)
    const n = Math.max(2, Math.min(6, Math.round(p.density)));
    const step = size / n;
    for (let i = 0; i <= n; i++) {
      const pos = minX + i * step;
      addSeg(curves, pos, minY, pos, maxY);
      addSeg(curves, minX, minY + i * step, maxX, minY + i * step);
    }
    const rings = Math.max(2, Math.min(5, Math.round(p.circlesCount)));
    for (let i = 1; i <= rings; i++) {
      addCircle(curves, cx, cy, (half * i) / rings);
    }
    addSeg(curves, minX, minY, maxX, maxY);
    addSeg(curves, maxX, minY, minX, maxY);
    if (p.includeCenterAxes) {
      addSeg(curves, cx, minY, cx, maxY);
      addSeg(curves, minX, cy, maxX, cy);
    }
  } else if (presetId === 'circ-vertical-bars') {
    // Circles sliced by parallel vertical bars for bold circular monograms (circle #41–#45)
    const bars = Math.max(3, Math.min(10, Math.round(p.density)));
    const rings = Math.max(1, Math.min(4, Math.round(p.circlesCount)));
    for (let i = 1; i <= rings; i++) {
      addCircle(curves, cx, cy, (half * i) / rings);
    }
    for (let i = 1; i < bars; i++) {
      const x = minX + (size * i) / bars;
      addSeg(curves, x, minY, x, maxY);
    }
    addSeg(curves, minX, minY, maxX, minY);
    addSeg(curves, minX, maxY, maxX, maxY);
    if (p.includeCenterAxes) {
      addSeg(curves, minX, cy, maxX, cy);
    }
  } else if (presetId === 'circ-polar') {
    const sectors = Math.max(4, Math.min(16, Math.round(p.density)));
    const rings = Math.max(2, Math.min(6, Math.round(p.circlesCount)));
    for (let i = 1; i <= rings; i++) {
      addCircle(curves, cx, cy, (half * i) / rings);
    }
    for (let i = 0; i < sectors; i++) {
      const a = -Math.PI / 2 + (TAU * i) / sectors;
      addSeg(curves, cx, cy, cx + Math.cos(a) * half, cy + Math.sin(a) * half);
    }
  }

  // -------------------------------------------------------------------------
  // 3. EMBLEMS & SHIELDS
  // -------------------------------------------------------------------------
  else if (presetId === 'shield-angular-chevron') {
    // Vertical stripes + symmetric steep V-chevron diagonals (shield #1–#4)
    const cols = Math.max(3, Math.min(7, Math.round(p.density)));
    const ew = size * Math.max(0.62, Math.min(1.0, p.aspectRatio));
    const eh = size * 0.96;
    const left = cx - ew / 2;
    const right = cx + ew / 2;
    const top = cy - eh / 2;
    const bot = cy + eh / 2;
    const shoulderY = top + eh * 0.56;

    // Outer pointed shield polygon
    const shieldPoly: Point2D[] = [
      { x: left, y: top },
      { x: right, y: top },
      { x: right, y: shoulderY },
      { x: cx, y: bot },
      { x: left, y: shoulderY },
    ];
    addPoly(curves, shieldPoly);

    // Vertical stripes clipped to shield
    for (let i = 1; i < cols; i++) {
      const x = left + (ew * i) / cols;
      const clipped = clipLineToConvexPoly(x, cy, 0, 1, shieldPoly);
      if (clipped) addSeg(curves, clipped[0].x, clipped[0].y, clipped[1].x, clipped[1].y);
    }

    // Symmetric V-chevron parallel stripes on both sides (clipped cleanly inside shield)
    const aRad = (Math.max(30, Math.min(72, p.angle)) * Math.PI) / 180;
    const dx = Math.cos(aRad);
    const dy = Math.sin(aRad);
    const stepY = eh / (cols + 1);
    for (let i = -cols; i <= cols; i++) {
      const yAnchor = cy + i * stepY;
      // Left-down-to-center (slope +dy/+dx)
      const cL = clipLineToConvexPoly(cx, yAnchor, dx, dy, shieldPoly);
      if (cL) addSeg(curves, cL[0].x, cL[0].y, cL[1].x, cL[1].y);
      // Right-down-to-center (slope -dy/+dx)
      const cR = clipLineToConvexPoly(cx, yAnchor, dx, -dy, shieldPoly);
      if (cR) addSeg(curves, cR[0].x, cR[0].y, cR[1].x, cR[1].y);
    }

    if (p.includeCenterAxes) {
      addSeg(curves, cx, top, cx, bot);
    }
  } else if (presetId === 'shield-tri-circle') {
    // 3 overlapping concentric circle clusters arranged as an inverted triangle (shield #5–#12!)
    const rings = Math.max(3, Math.min(5, Math.round(p.circlesCount)));
    const outerR = half * 0.64;
    const spreadX = outerR * Math.max(0.32, Math.min(0.62, p.aspectRatio * 0.56));
    const spreadY = outerR * 0.44;
    const centers: Point2D[] = [
      { x: cx - spreadX, y: cy - spreadY * 0.72 },
      { x: cx + spreadX, y: cy - spreadY * 0.72 },
      { x: cx, y: cy + spreadY * 1.05 },
    ];
    for (const c of centers) {
      for (let i = 1; i <= rings; i++) {
        // Keep innermost circle big enough to form crisp shield bands
        const frac = 0.34 + (0.66 * i) / rings;
        addCircle(curves, c.x, c.y, outerR * frac);
      }
    }
    if (p.includeCenterAxes) {
      addSeg(curves, cx, cy - half, cx, cy + half);
    }
  } else if (presetId === 'shield-orbit-wings') {
    // Vertically staggered overlapping circles creating curved crescent/wing emblems (shield #13–#16!)
    const count = Math.max(2, Math.min(6, Math.round(p.circlesCount)));
    const r = half * Math.max(0.42, Math.min(0.68, p.aspectRatio * 0.72));
    const totalSpan = half * 0.92;
    const startY = cy - totalSpan / 2;
    const stepY = totalSpan / Math.max(1, count);
    for (let i = 0; i <= count; i++) {
      addCircle(curves, cx, startY + i * stepY, r);
    }
    // Flanking left/right framing arcs
    addCircle(curves, cx - r * 0.34, cy, r * 1.04);
    addCircle(curves, cx + r * 0.34, cy, r * 1.04);
    if (p.includeCenterAxes) {
      addSeg(curves, cx, cy - half, cx, cy + half);
    }
  } else if (presetId === 'emblem-shield-ogive') {
    const ew = size * Math.max(0.66, Math.min(1.04, p.aspectRatio));
    const eh = size * 0.96;
    const left = cx - ew / 2;
    const right = cx + ew / 2;
    const top = cy - eh / 2;
    const bot = cy + eh / 2;
    const shoulderY = top + eh * 0.42;

    addSeg(curves, left, top, right, top);
    addSeg(curves, left, top, left, shoulderY);
    addSeg(curves, right, top, right, shoulderY);

    const dx = ew / 2;
    const dy = bot - shoulderY;
    const R = (dx * dx + dy * dy) / (2 * dx);
    const leftArcCx = left + R;
    const rightArcCx = right - R;
    const leftBottomAngle = Math.atan2(bot - shoulderY, cx - leftArcCx);
    const rightBottomAngle = Math.atan2(bot - shoulderY, cx - rightArcCx);
    addArc(curves, leftArcCx, shoulderY, R, leftBottomAngle, Math.PI - leftBottomAngle);
    addArc(curves, rightArcCx, shoulderY, R, 0, rightBottomAngle);

    // Inner inset frame
    const inset = ew * 0.11;
    const iLeft = left + inset;
    const iRight = right - inset;
    const iTop = top + inset;
    const iBot = bot - inset * 1.15;
    addSeg(curves, iLeft, iTop, iRight, iTop);
    addSeg(curves, iLeft, iTop, iLeft, shoulderY);
    addSeg(curves, iRight, iTop, iRight, shoulderY);
    const idx = (iRight - iLeft) / 2;
    const idy = iBot - shoulderY;
    const iR = (idx * idx + idy * idy) / (2 * idx);
    const iLeftCx = iLeft + iR;
    const iRightCx = iRight - iR;
    const iLeftBotA = Math.atan2(iBot - shoulderY, cx - iLeftCx);
    const iRightBotA = Math.atan2(iBot - shoulderY, cx - iRightCx);
    addArc(curves, iLeftCx, shoulderY, iR, iLeftBotA, Math.PI - iLeftBotA);
    addArc(curves, iRightCx, shoulderY, iR, 0, iRightBotA);

    const bands = Math.max(2, Math.min(6, Math.round(p.density)));
    for (let i = 1; i < bands; i++) {
      const y = top + ((shoulderY - top) * i) / bands;
      addSeg(curves, left, y, right, y);
    }
    addSeg(curves, left, shoulderY, right, shoulderY);
    if (p.includeCenterAxes) {
      addSeg(curves, cx, top, cx, bot);
    }
    if (p.includeDiagonals) {
      addSeg(curves, left, top, right, shoulderY);
      addSeg(curves, right, top, left, shoulderY);
      addSeg(curves, left, shoulderY, cx, bot);
      addSeg(curves, right, shoulderY, cx, bot);
    }
  } else if (presetId === 'emblem-crest') {
    const ew = size * Math.max(0.66, Math.min(1.04, p.aspectRatio));
    const eh = size * 0.96;
    const left = cx - ew / 2;
    const right = cx + ew / 2;
    const top = cy - eh / 2;
    const bot = cy + eh / 2;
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
    const scallops = Math.max(8, Math.min(18, Math.round(p.density) * 2));
    const outerR = half * 0.9;
    const rings = Math.max(2, Math.min(5, Math.round(p.circlesCount)));
    for (let i = 1; i <= rings; i++) {
      addCircle(curves, cx, cy, (outerR * i) / rings);
    }
    const starPts: Point2D[] = [];
    for (let i = 0; i < scallops * 2; i++) {
      const a = -Math.PI / 2 + (TAU * i) / (scallops * 2);
      const r = i % 2 === 0 ? half : outerR;
      starPts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
    }
    addPoly(curves, starPts);
    const bandH = half * 0.18;
    addSeg(curves, cx - half, cy - bandH, cx + half, cy - bandH);
    addSeg(curves, cx - half, cy + bandH, cx + half, cy + bandH);
    if (p.includeCenterAxes) {
      addSeg(curves, cx - outerR, cy, cx + outerR, cy);
      addSeg(curves, cx, cy - outerR, cx, cy + outerR);
    }
  } else if (presetId === 'emblem-octagon') {
    const ew = size * Math.max(0.68, Math.min(1.04, p.aspectRatio));
    const eh = size * 0.96;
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
      const count = Math.max(1, Math.min(4, Math.round(p.circlesCount)));
      const maxR = Math.min(ew, eh) * 0.42;
      for (let i = 1; i <= count; i++) {
        addCircle(curves, cx, cy, (maxR * i) / count);
      }
    }
  }

  // -------------------------------------------------------------------------
  // 4. PINS & DROPS (pin #1–#15)
  // -------------------------------------------------------------------------
  else if (presetId === 'pin-teardrop') {
    const n = Math.max(2, Math.min(6, Math.round(p.density)));
    const side = size * Math.SQRT1_2;
    addRotatedSquareGrid(curves, cx, cy, side, n, Math.PI / 4);
    const rings = Math.max(1, Math.min(5, Math.round(p.circlesCount)));
    const maxR = side / 2;
    for (let i = 1; i <= rings; i++) {
      addCircle(curves, cx, cy, (maxR * i) / rings);
    }
  } else if (presetId === 'pin-rounded-d') {
    const n = Math.max(2, Math.min(8, Math.round(p.density)));
    const step = size / n;
    for (let i = 0; i <= n; i++) {
      const pos = minX + i * step;
      addSeg(curves, pos, minY, pos, maxY);
      addSeg(curves, minX, minY + i * step, maxX, minY + i * step);
    }
    const rings = Math.max(1, Math.min(5, Math.round(p.circlesCount)));
    for (let i = 1; i <= rings; i++) {
      addCircle(curves, cx, cy, (half * i) / rings);
    }
    if (p.includeDiagonals) {
      addSeg(curves, minX, minY, maxX, maxY);
      addSeg(curves, maxX, minY, minX, maxY);
    }
  } else if (presetId === 'pin-drop-flame') {
    // True geometric teardrop/location pin: upper circle + exact tangent lines to bottom apex
    const headR = half * Math.max(0.45, Math.min(0.62, p.aspectRatio * 0.68));
    const headCy = cy - half * 0.22;
    const apexY = cy + half * 0.96;
    const d = apexY - headCy;
    const sinA = Math.min(0.95, headR / d);
    const cosA = Math.sqrt(1 - sinA * sinA);
    // Tangent touch points on left & right sides of head circle
    const txL = cx - headR * cosA;
    const txR = cx + headR * cosA;
    const ty = headCy + headR * sinA;

    const rings = Math.max(2, Math.min(5, Math.round(p.circlesCount)));
    for (let i = 1; i <= rings; i++) {
      addCircle(curves, cx, headCy, (headR * i) / rings);
    }
    addSeg(curves, txL, ty, cx, apexY);
    addSeg(curves, txR, ty, cx, apexY);
    // Inner parallel pin outline
    addSeg(curves, cx - headR * 0.62 * cosA, headCy + headR * 0.62 * sinA, cx, apexY - headR * 0.42);
    addSeg(curves, cx + headR * 0.62 * cosA, headCy + headR * 0.62 * sinA, cx, apexY - headR * 0.42);
    addSeg(curves, cx - headR, headCy, cx + headR, headCy);
    addSeg(curves, txL, ty, txR, ty);
    if (p.includeCenterAxes) {
      addSeg(curves, cx, headCy - headR, cx, apexY);
    }
  }

  // -------------------------------------------------------------------------
  // 5. DIAMONDS & GEMS (diamond #1–#7)
  // -------------------------------------------------------------------------
  else if (presetId === 'dia-cut-gem') {
    const n = Math.max(3, Math.min(7, Math.round(p.density)));
    const side = size * Math.SQRT1_2;
    addRotatedSquareGrid(curves, cx, cy, side, n, Math.PI / 4);
    // Iconic horizontal crown-cut lines near the top of the rotated diamond!
    const crownY1 = cy - half * 0.44;
    const crownY2 = cy - half * 0.62;
    addSeg(curves, minX, crownY1, maxX, crownY1);
    addSeg(curves, minX, crownY2, maxX, crownY2);
    if (p.includeCenterAxes) {
      addSeg(curves, cx, minY, cx, maxY);
      addSeg(curves, minX, cy, maxX, cy);
    }
  } else if (presetId === 'dia-lattice') {
    const n = Math.max(2, Math.min(7, Math.round(p.density)));
    const side = size * Math.SQRT1_2;
    addRotatedSquareGrid(curves, cx, cy, side, n, Math.PI / 4);
    if (p.includeCenterAxes) {
      addSeg(curves, cx, minY, cx, maxY);
      addSeg(curves, minX, cy, maxX, cy);
    }
    if (p.includeCircles) {
      const count = Math.max(1, Math.min(4, Math.round(p.circlesCount)));
      for (let i = 1; i <= count; i++) {
        addCircle(curves, cx, cy, ((side / 2) * i) / count);
      }
    }
  } else if (presetId === 'dia-banner') {
    const ew = size * Math.max(0.7, Math.min(1.05, p.aspectRatio));
    const eh = size * 0.96;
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

  // -------------------------------------------------------------------------
  // 6. TRIANGLES & PYRAMIDS (triangle #1–#15)
  // -------------------------------------------------------------------------
  else if (presetId === 'tri-banded-penrose') {
    // 3 sets of parallel ribbon lines oriented at 0°, 60°, 120° clipped to outer hexagon (triangle #1–#9!)
    const strips = Math.max(3, Math.min(6, Math.round(p.density)));
    const hexFrame = regularPolygonPoints(cx, cy, half, 6, -Math.PI / 2);
    addPoly(curves, hexFrame);
    const bandWidth = half * 0.85;
    const step = bandWidth / strips;
    const angles = [0, Math.PI / 3, (2 * Math.PI) / 3];
    for (const a of angles) {
      const dx = Math.cos(a);
      const dy = Math.sin(a);
      const nx = -dy;
      const ny = dx;
      for (let i = -strips; i <= strips; i++) {
        const off = i * step;
        if (Math.abs(off) > half * 0.86) continue;
        const px = cx + nx * off;
        const py = cy + ny * off;
        const clipped = clipLineToConvexPoly(px, py, dx, dy, hexFrame);
        if (clipped) addSeg(curves, clipped[0].x, clipped[0].y, clipped[1].x, clipped[1].y);
      }
    }
    if (p.includeCenterAxes) {
      addSeg(curves, cx, cy - half, cx, cy + half);
    }
  } else if (presetId === 'tri-pyramid-chevron') {
    // Folded 3D chevron pyramid (triangle #10–#15!)
    const strips = Math.max(3, Math.min(8, Math.round(p.density)));
    const foldDeg = Math.max(8, Math.min(45, p.angle));
    const foldRad = (foldDeg * Math.PI) / 180;
    const tw = size * Math.max(0.65, Math.min(1.04, p.aspectRatio));
    const th = size * 0.9;
    const topY = cy - th / 2;
    const botY = cy + th / 2;
    const leftX = cx - tw / 2;
    const rightX = cx + tw / 2;

    const leftHalf: Point2D[] = [
      { x: cx, y: topY },
      { x: cx, y: botY },
      { x: leftX, y: botY },
    ];
    const rightHalf: Point2D[] = [
      { x: cx, y: topY },
      { x: rightX, y: botY },
      { x: cx, y: botY },
    ];

    addPoly(curves, [
      { x: cx, y: topY },
      { x: rightX, y: botY },
      { x: leftX, y: botY },
    ]);
    addSeg(curves, cx, topY, cx, botY);

    // Parallel V-folded stripes meeting cleanly at center spine
    const dyTan = Math.tan(foldRad);
    for (let i = 1; i < strips; i++) {
      const ySpine = topY + (th * i) / strips;
      const cL = clipLineToConvexPoly(cx, ySpine, -1, -dyTan, leftHalf);
      if (cL) addSeg(curves, cL[0].x, cL[0].y, cL[1].x, cL[1].y);
      const cR = clipLineToConvexPoly(cx, ySpine, 1, -dyTan, rightHalf);
      if (cR) addSeg(curves, cR[0].x, cR[0].y, cR[1].x, cR[1].y);
    }
  } else if (presetId === 'tri-equilateral') {
    const n = Math.max(2, Math.min(7, Math.round(p.density)));
    const angleDeg = Math.max(20, Math.min(75, p.angle));
    const aRad = (angleDeg * Math.PI) / 180;
    const rawH = (size * 0.5) * Math.tan(aRad);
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
      const count = Math.max(1, Math.min(3, Math.round(p.circlesCount)));
      for (let i = 1; i <= count; i++) {
        addCircle(curves, cx, cy + triH * 0.16, (triW * 0.28 * i) / count);
      }
    }
  } else if (presetId === 'tri-twin-peaks') {
    // Twin overlapping mountain peaks (triangle #8)
    const strips = Math.max(2, Math.min(5, Math.round(p.density)));
    const triH = size * 0.72;
    const topY = cy - triH / 2;
    const botY = cy + triH / 2;
    const peakOffset = half * 0.34;
    const triHalfW = half * 0.62;

    // Two overlapping peaks
    const p1: Point2D[] = [
      { x: cx - peakOffset, y: topY },
      { x: cx - peakOffset + triHalfW, y: botY },
      { x: cx - peakOffset - triHalfW, y: botY },
    ];
    const p2: Point2D[] = [
      { x: cx + peakOffset, y: topY },
      { x: cx + peakOffset + triHalfW, y: botY },
      { x: cx + peakOffset - triHalfW, y: botY },
    ];
    addPoly(curves, p1);
    addPoly(curves, p2);

    // Parallel inner stripes parallel to the slanted flanks
    for (let i = 1; i < strips; i++) {
      const f = i / strips;
      const y = topY + triH * f;
      addSeg(curves, cx - peakOffset - triHalfW * f, y, cx + peakOffset + triHalfW * f, y);
      // Inner parallel left/right slopes
      const shift = triHalfW * (1 - f);
      addSeg(curves, cx - peakOffset, topY + triH * (1 - f), cx - peakOffset - shift, botY);
      addSeg(curves, cx - peakOffset, topY + triH * (1 - f), cx - peakOffset + shift, botY);
      addSeg(curves, cx + peakOffset, topY + triH * (1 - f), cx + peakOffset - shift, botY);
      addSeg(curves, cx + peakOffset, topY + triH * (1 - f), cx + peakOffset + shift, botY);
    }
    if (p.includeCenterAxes) {
      addSeg(curves, cx, topY, cx, botY);
    }
  }

  // -------------------------------------------------------------------------
  // 7. POLYGONS & ISOMETRIC (polygon #1–#8)
  // -------------------------------------------------------------------------
  else if (presetId === 'iso-hex-matrix') {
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
      const count = Math.max(1, Math.min(3, Math.round(p.circlesCount)));
      for (let i = 1; i <= count; i++) {
        addCircle(curves, cx, cy, (half * Math.cos(Math.PI / 6) * i) / count);
      }
    }
  } else if (presetId === 'iso-cube-block') {
    // Subdivided 3-face isometric cube block (polygon #8!)
    const n = Math.max(2, Math.min(6, Math.round(p.density)));
    const angleRad = (Math.max(15, Math.min(48, p.angle)) * Math.PI) / 180;
    const edgeL = half * 0.96;
    const ux = Math.cos(angleRad) * edgeL;
    const uy = Math.sin(angleRad) * edgeL;

    // 3 cube basis vectors from center vertex O = (cx, cy):
    // top-left: (-ux, -uy), top-right: (+ux, -uy), down: (0, +edgeL)
    const addFace = (ox: number, oy: number, vx: number, vy: number, wx: number, wy: number) => {
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        addSeg(
          curves,
          ox + vx * t,
          oy + vy * t,
          ox + vx * t + wx,
          oy + vy * t + wy,
        );
        addSeg(
          curves,
          ox + wx * t,
          oy + wy * t,
          ox + wx * t + vx,
          oy + wy * t + vy,
        );
      }
    };

    // Top face
    addFace(cx, cy, -ux, -uy, ux, -uy);
    // Left face
    addFace(cx, cy, -ux, -uy, 0, edgeL);
    // Right face
    addFace(cx, cy, ux, -uy, 0, edgeL);
  } else if (presetId === 'hex-honeycomb') {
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
      const count = Math.max(1, Math.min(3, Math.round(p.circlesCount)));
      for (let i = 1; i <= count; i++) {
        addCircle(curves, cx, cy, (half * i) / count);
      }
    }
  } else if (presetId === 'hex-concentric') {
    const rings = Math.max(2, Math.min(6, Math.round(p.density)));
    for (let i = 1; i <= rings; i++) {
      addPoly(curves, regularPolygonPoints(cx, cy, (half * i) / rings, 6, -Math.PI / 2));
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
  } else if (presetId === 'poly-octagon-grid') {
    const rings = Math.max(2, Math.min(6, Math.round(p.density)));
    for (let i = 1; i <= rings; i++) {
      addPoly(curves, regularPolygonPoints(cx, cy, (half * i) / rings, 8, Math.PI / 8));
    }
    if (p.includeDiagonals) {
      for (let i = 0; i < 8; i++) {
        const a = Math.PI / 8 + (TAU * i) / 8;
        addSeg(curves, cx, cy, cx + Math.cos(a) * half, cy + Math.sin(a) * half);
      }
    }
    if (p.includeCircles) {
      const count = Math.max(1, Math.min(4, Math.round(p.circlesCount)));
      for (let i = 1; i <= count; i++) {
        addCircle(curves, cx, cy, (half * Math.cos(Math.PI / 8) * i) / count);
      }
    }
  }

  // -------------------------------------------------------------------------
  // 8. STARS & RAYS (star #1–#4)
  // -------------------------------------------------------------------------
  else if (presetId === 'star-faceted') {
    const outerR = half;
    const innerR = outerR * 0.382; // Golden pentagram ratio
    const pts = starPolygonPoints(cx, cy, outerR, innerR, 5);
    addPoly(curves, pts);
    // Pentagram internal star lines connecting every 2nd outer vertex
    for (let i = 0; i < 5; i++) {
      const a = pts[i * 2];
      const b = pts[((i + 2) % 5) * 2];
      addSeg(curves, a.x, a.y, b.x, b.y);
    }
    // 10 radial facet rays from center to all 10 vertices
    for (const pt of pts) {
      addSeg(curves, cx, cy, pt.x, pt.y);
    }
    if (p.includeCircles) {
      const count = Math.max(1, Math.min(3, Math.round(p.circlesCount)));
      for (let i = 1; i <= count; i++) {
        addCircle(curves, cx, cy, (outerR * i) / count);
      }
    }
  } else if (presetId === 'star-striped') {
    // 5-point star sliced by parallel diagonal stripes (star #2–#3!)
    const outerR = half;
    const innerR = outerR * 0.4;
    const pts = starPolygonPoints(cx, cy, outerR, innerR, 5);
    addPoly(curves, pts);

    const stripes = Math.max(3, Math.min(8, Math.round(p.density)));
    const aRad = (Math.max(15, Math.min(75, p.angle)) * Math.PI) / 180;
    const dx = Math.cos(aRad);
    const dy = Math.sin(aRad);
    const nx = -dy;
    const ny = dx;
    const step = (outerR * 1.7) / stripes;
    for (let i = -stripes; i <= stripes; i++) {
      const off = i * step;
      if (Math.abs(off) > outerR * 0.92) continue;
      const c1 = clipLineToBox(cx + nx * off, cy + ny * off, dx, dy, minX, maxX, minY, maxY);
      if (c1) addSeg(curves, c1[0].x, c1[0].y, c1[1].x, c1[1].y);
      if (p.includeDiagonals) {
        const c2 = clipLineToBox(cx - ny * off, cy + nx * off, -dy, dx, minX, maxX, minY, maxY);
        if (c2) addSeg(curves, c2[0].x, c2[0].y, c2[1].x, c2[1].y);
      }
    }
  } else if (presetId === 'star-banded-rays') {
    // 5 ribbon beams radiating from center along the 5 star axes (star #4!)
    const outerR = half;
    const innerR = outerR * 0.42;
    addPoly(curves, starPolygonPoints(cx, cy, outerR, innerR, 5));
    const lanes = Math.max(2, Math.min(5, Math.round(p.density)));
    const bandHalfW = half * 0.16;
    for (let k = 0; k < 5; k++) {
      const a = -Math.PI / 2 + (TAU * k) / 5;
      const dx = Math.cos(a);
      const dy = Math.sin(a);
      const nx = -dy;
      const ny = dx;
      for (let i = 0; i <= lanes; i++) {
        const off = -bandHalfW + (bandHalfW * 2 * i) / lanes;
        addSeg(
          curves,
          cx + nx * off - dx * outerR * 0.72,
          cy + ny * off - dy * outerR * 0.72,
          cx + nx * off + dx * outerR,
          cy + ny * off + dy * outerR,
        );
      }
    }
  } else if (presetId === 'star-8point') {
    const rings = Math.max(2, Math.min(5, Math.round(p.density)));
    for (let i = 1; i <= rings; i++) {
      const r = (half * i) / rings;
      addPoly(curves, regularPolygonPoints(cx, cy, r, 4, -Math.PI / 4));
      addPoly(curves, regularPolygonPoints(cx, cy, r, 4, 0));
    }
    for (let i = 0; i < 4; i++) {
      const a = (Math.PI * i) / 4;
      addSeg(
        curves,
        cx - Math.cos(a) * half,
        cy - Math.sin(a) * half,
        cx + Math.cos(a) * half,
        cy + Math.sin(a) * half,
      );
    }
    if (p.includeCircles) {
      const count = Math.max(1, Math.min(4, Math.round(p.circlesCount)));
      for (let i = 1; i <= count; i++) {
        addCircle(curves, cx, cy, (half * i) / count);
      }
    }
  }

  // -------------------------------------------------------------------------
  // 9. GOLDEN RATIO & SACRED GEOMETRY
  // -------------------------------------------------------------------------
  else if (presetId === 'gold-fibonacci') {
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
      addCircle(curves, cx, cy, half * 0.94);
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
  } else if (presetId === 'sacred-flower') {
    const r = half * 0.34;
    addCircle(curves, cx, cy, r);
    for (let i = 0; i < 6; i++) {
      const a = (TAU * i) / 6;
      addCircle(curves, cx + Math.cos(a) * r, cy + Math.sin(a) * r, r);
    }
    for (let i = 0; i < 6; i++) {
      const a = (TAU * i) / 6 + Math.PI / 6;
      addCircle(curves, cx + Math.cos(a) * r * Math.sqrt(3), cy + Math.sin(a) * r * Math.sqrt(3), r);
    }
    addCircle(curves, cx, cy, r * 2.85);
    if (p.includeCenterAxes) {
      addSeg(curves, cx - half, cy, cx + half, cy);
      addSeg(curves, cx, cy - half, cx, cy + half);
    }
  }

  // -------------------------------------------------------------------------
  // 10. MONOGRAMS & ICONIC KEYLINES
  // -------------------------------------------------------------------------
  else if (presetId === 'mono-s-curve') {
    const ratio = Math.max(0.62, Math.min(1.08, p.aspectRatio));
    const norm = (ratio - 0.62) / (1.08 - 0.62);
    const outerR = size * (0.21 + norm * 0.09);
    const innerR = outerR * (0.58 - norm * 0.14);
    const topCy = cy - outerR + (outerR - innerR) * 0.5;
    const botCy = cy + outerR - (outerR - innerR) * 0.5;

    addCircle(curves, cx, topCy, outerR);
    addCircle(curves, cx, topCy, innerR);
    addCircle(curves, cx, botCy, outerR);
    addCircle(curves, cx, botCy, innerR);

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
  } else if (presetId === 'mono-capital') {
    const w = size * Math.max(0.58, Math.min(1.08, p.aspectRatio));
    const h = size;
    const x0 = cx - w / 2;
    const x1 = cx + w / 2;
    const y0 = cy - h / 2;
    const y1 = cy + h / 2;
    const cols = Math.max(3, Math.min(7, Math.round(p.density)));
    for (let i = 0; i <= cols; i++) {
      const x = x0 + (w * i) / cols;
      addSeg(curves, x, y0, x, y1);
      const y = y0 + (h * i) / cols;
      addSeg(curves, x0, y, x1, y);
    }
    if (p.includeDiagonals) {
      addSeg(curves, x0, y0, x1, y1);
      addSeg(curves, x1, y0, x0, y1);
      addSeg(curves, cx, y0, x0, y1);
      addSeg(curves, cx, y0, x1, y1);
    }
    if (p.includeCircles) {
      const count = Math.max(1, Math.min(4, Math.round(p.circlesCount)));
      const maxR = Math.min(w, h) * 0.5;
      for (let i = 1; i <= count; i++) {
        addCircle(curves, cx, cy, (maxR * i) / count);
      }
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
      const count = Math.max(1, Math.min(3, Math.round(p.circlesCount)));
      for (let i = 1; i <= count; i++) {
        addCircle(curves, cx, cy, (half * 0.9 * i) / count);
      }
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
  } else if (presetId === 'iconic-bauhaus') {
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
    if (p.includeCenterAxes) {
      addSeg(curves, minX, cy, maxX, cy);
      addSeg(curves, cx, minY, cx, maxY);
    }
    if (p.includeDiagonals) {
      addSeg(curves, minX, minY, maxX, maxY);
      addSeg(curves, maxX, minY, minX, maxY);
    }
  }

  // -------------------------------------------------------------------------
  // 11. FREE / CUSTOM GRID BUILDER
  // -------------------------------------------------------------------------
  else if (presetId === 'free-duet') {
    const r = half * 0.48;
    addCircle(curves, cx - r * 0.55, cy, r);
    addCircle(curves, cx + r * 0.55, cy, r);
    if (p.includeCenterAxes) {
      addSeg(curves, minX, cy, maxX, cy);
      addSeg(curves, cx, minY, cx, maxY);
    }
  } else {
    // free-blank & free-canvas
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
  const supported = new Set(chosen.supportedParams);
  const rotations = [0, 0, 0, 15, 30, 45];
  const rot =
    chosen.family === 'emblem' || chosen.family === 'monogram' || !supported.has('rotation')
      ? 0
      : rotations[Math.floor(Math.random() * rotations.length)];
  const densityDelta = Math.random() > 0.5 ? 1 : 0;
  return {
    family: chosen.family,
    presetId: chosen.id,
    params: {
      ...chosen.defaults,
      density: supported.has('density')
        ? Math.min(7, Math.max(3, chosen.defaults.density + (Math.random() > 0.65 ? densityDelta : 0)))
        : chosen.defaults.density,
      rotation: rot,
      includeDiagonals: supported.has('includeDiagonals')
        ? Math.random() > 0.55
        : chosen.defaults.includeDiagonals,
      includeCircles: supported.has('includeCircles')
        ? Math.random() > 0.5
        : chosen.defaults.includeCircles,
    },
  };
}
