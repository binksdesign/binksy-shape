export type Language = 'fr' | 'en';
export type ThemeMode = 'light' | 'dark';
export type StudioStage = 'symbol' | 'lockup';

export type GridFamilyId =
  | 'square'
  | 'circle'
  | 'emblem'
  | 'pin'
  | 'diamond'
  | 'triangle'
  | 'polygon'
  | 'star'
  | 'golden'
  | 'free';

export type SymmetryMode =
  | 'none'
  | 'mirrorX'
  | 'mirrorY'
  | 'quad'
  | 'radial4'
  | 'radial6'
  | 'radial8';

export type StudioTool =
  | 'shapeBuilder'
  | 'livePaint'
  | 'eraser'
  | 'perspective'
  | 'drawCircle'
  | 'drawTangentCircle'
  | 'drawLine'
  | 'drawRect'
  | 'drawPolygon'
  | 'pan';

export interface GridParams {
  density: number;        // 2..10
  subdivisions: number;   // 1..4
  angle: number;          // 15..75 degrees
  rotation: number;       // 0..180 degrees
  scale: number;          // 0.65..1.15
  circlesCount: number;   // 1..7
  margin: number;         // 40..220 (in 1000x1000 artboard units)
  aspectRatio: number;    // 0.6..1.15 (width/height for emblems & monograms)
  includeDiagonals: boolean;
  includeCircles: boolean;
  includeCenterAxes: boolean;
}

export type GridParamKey = keyof GridParams;

export interface GridConfig {
  family: GridFamilyId;
  presetId: string;
  params: GridParams;
}

export interface Point2D {
  x: number;
  y: number;
}

export type PrimitiveShape =
  | {
      id: string;
      kind: 'circle';
      cx: number;
      cy: number;
      r: number;
    }
  | {
      id: string;
      kind: 'line';
      x1: number;
      y1: number;
      x2: number;
      y2: number;
    }
  | {
      id: string;
      kind: 'rect';
      x: number;
      y: number;
      w: number;
      h: number;
    }
  | {
      id: string;
      kind: 'polygon';
      cx: number;
      cy: number;
      r: number;
      sides: number;
      rotation: number;
    };

export interface MergedLogoShape {
  id: string;
  /** Stable spatial keys of elementary planar faces merged into this region */
  faceKeys: string[];
  fill: string;
  opacity: number;
  cornerRadius: number;
}

export type PerspectivePresetId =
  | 'flat'
  | 'isoLeft'
  | 'isoRight'
  | 'isoTop'
  | 'wallLeft'
  | 'wallRight'
  | 'floor'
  | 'italic'
  | 'custom';

export interface PerspectiveConfig {
  enabled: boolean;
  preset: PerspectivePresetId;
  /** Pitch / top-bottom tilt (-45..45 deg) */
  tiltX: number;
  /** Yaw / left-right turn (-45..45 deg) */
  tiltY: number;
  /** Horizontal shear / speed slant (-35..35 deg) */
  skewX: number;
  /** 2D in-plane rotation (-45..45 deg) */
  rotateZ: number;
  /** Projective foreshortening depth (0..100) */
  depth: number;
  /** Manual corner pin deltas [TL, TR, BR, BL] in normalized quad space (-0.45..0.45) */
  corners: [Point2D, Point2D, Point2D, Point2D];
}

export interface CustomGridPreset {
  id: string;
  name: string;
  createdAt: string;
  baseGrid: GridConfig;
  primitives: PrimitiveShape[];
  symmetry: SymmetryMode;
}

export type LockupPlacement = 'right' | 'left' | 'bottom' | 'top';
export type LockupRatioPreset = '1:1' | '1:1.618' | '3:2' | '2:1' | '4:3' | '16:9';
export type LockupAssemblyPresetId = 'horizontal' | 'stacked' | 'centered';
export type LockupRatioPriority = 'balanced' | 'capHeight' | 'width';

export interface LockupProportionalRatios {
  /** Lock icon, typography & spacing into a strict proportional system during resizing */
  enabled: boolean;
  /** Icon width divided by wordmark text width (e.g. 0.30 horizontal, 0.45 stacked, 0.62 centered) */
  iconToTextWidth: number;
  /** Icon height divided by wordmark cap height (e.g. 1.50 horizontal, 2.20 stacked, 3.00 centered) */
  iconToCapHeight: number;
  /** Icon-to-text spacing expressed as a proportion of icon height (e.g. 0.32, 0.30, 0.38) */
  gapToIconHeight: number;
  /** Active constraint mode when solving icon vs typography proportions */
  priority: LockupRatioPriority;
}

export interface LockupTextStyle {
  text: string;
  fontFamily: string;
  fontWeight: number;
  fontSize: number;
  letterSpacing: number;
  lineHeight?: number;
  uppercase: boolean;
  color: string;
}

export interface LockupConfig {
  placement: LockupPlacement;
  ratioPreset: LockupRatioPreset;
  /** Active professional lockup assembly preset */
  assemblyPreset?: LockupAssemblyPresetId;
  /** Adjustable proportional ratios between icon, typography and spacing */
  ratios?: LockupProportionalRatios;
  symbolScale: number;
  gap: number;
  align: 'start' | 'center' | 'end';
  /** Free drag / arrow-key offset for the symbol relative to auto placement */
  symbolOffsetX?: number;
  symbolOffsetY?: number;
  /** Free drag offset for the entire typography block relative to auto placement */
  textOffsetX: number;
  textOffsetY: number;
  /** Free drag offset for the baseline relative to the brand name */
  baselineOffsetX: number;
  baselineOffsetY: number;
  baselineGap: number;
  showBaseline: boolean;
  showRatioFrame: boolean;
  backgroundColor: string;
  brandName: LockupTextStyle;
  baseline: LockupTextStyle;
}

export interface LockupVariant {
  id: string;
  name: string;
  createdAt: string;
  config: LockupConfig;
}

export interface ReferenceUnderlay {
  dataUrl: string;
  name: string;
  opacity: number;
  scale: number;
  offsetX: number;
  offsetY: number;
  visible: boolean;
}

export interface VariantSnapshot {
  id: string;
  name: string;
  createdAt: string;
  grid: GridConfig;
  primitives: PrimitiveShape[];
  shapes: MergedLogoShape[];
  symmetry: SymmetryMode;
  globalCornerRadius: number;
  perspective?: PerspectiveConfig;
  previewSvg: string;
}

export interface ProjectDocument {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  grid: GridConfig;
  primitives: PrimitiveShape[];
  shapes: MergedLogoShape[];
  symmetry: SymmetryMode;
  globalCornerRadius: number;
  perspective: PerspectiveConfig;
  activeColor: string;
  showGrid: boolean;
  showSnapNodes: boolean;
  portfolioMode: boolean;
  reference: ReferenceUnderlay | null;
  lockup: LockupConfig;
  lockupVariants?: LockupVariant[];
  activeLockupVariantId?: string | null;
  snapshots: VariantSnapshot[];
}

export type ExportTarget = 'grid' | 'symbol' | 'fullLogo' | 'lockupPack' | 'portfolio';
export type ExportFormat = 'svg' | 'png' | 'jpeg';
export type SvgTextMode = 'editable' | 'outlines';

export interface ExportOptions {
  target: ExportTarget;
  format: ExportFormat;
  svgTextMode: SvgTextMode;
  scale: 1 | 2 | 4;
  background: 'transparent' | 'light' | 'dark' | 'custom';
  customBackground: string;
  includeGridInSymbol: boolean;
  gridStrokeColor: string;
  jpegQuality: number;
}
