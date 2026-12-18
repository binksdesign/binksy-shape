export type Language = 'fr' | 'en';
export type ThemeMode = 'light' | 'dark';
export type StudioStage = 'symbol' | 'lockup';

export type GridFamilyId =
  | 'square'
  | 'isometric'
  | 'triangular'
  | 'hexagonal'
  | 'golden'
  | 'sacred'
  | 'polar'
  | 'monogram'
  | 'emblem'
  | 'iconic'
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
  | 'drawCircle'
  | 'drawTangentCircle'
  | 'drawLine'
  | 'drawRect'
  | 'drawPolygon'
  | 'pan';

export interface GridParams {
  density: number;        // 2..12
  subdivisions: number;   // 1..4
  angle: number;          // -90..90 degrees
  rotation: number;       // 0..360 degrees
  scale: number;          // 0.5..1.25
  circlesCount: number;   // 1..8
  margin: number;         // 40..220 (in 1000x1000 artboard units)
  aspectRatio: number;    // 0.6..1.6 (width/height for emblems & monograms)
  includeDiagonals: boolean;
  includeCircles: boolean;
  includeCenterAxes: boolean;
}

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

export type LockupPlacement = 'right' | 'left' | 'bottom' | 'top';
export type LockupRatioPreset = '1:1' | '1:1.618' | '3:2' | '2:1' | '4:3' | '16:9';

export interface LockupTextStyle {
  text: string;
  fontFamily: string;
  fontWeight: number;
  fontSize: number;
  letterSpacing: number;
  uppercase: boolean;
  color: string;
}

export interface LockupConfig {
  placement: LockupPlacement;
  ratioPreset: LockupRatioPreset;
  symbolScale: number;
  gap: number;
  align: 'start' | 'center' | 'end';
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
  activeColor: string;
  showGrid: boolean;
  showSnapNodes: boolean;
  portfolioMode: boolean;
  reference: ReferenceUnderlay | null;
  lockup: LockupConfig;
  snapshots: VariantSnapshot[];
}

export type ExportTarget = 'grid' | 'symbol' | 'fullLogo' | 'portfolio';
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
