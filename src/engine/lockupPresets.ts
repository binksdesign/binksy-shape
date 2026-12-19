import type {
  LockupAssemblyPresetId,
  LockupConfig,
  LockupPlacement,
  LockupProportionalRatios,
  LockupRatioPreset,
  LockupTextStyle,
} from '@/types/project';

export interface LockupAssemblyPresetDefinition {
  id: LockupAssemblyPresetId;
  placement: LockupPlacement;
  defaultFrameRatio: LockupRatioPreset;
  /** Icon width / wordmark text width */
  iconToTextWidth: number;
  /** Icon height / wordmark cap height */
  iconToCapHeight: number;
  /** Icon-to-text gap / icon height */
  gapToIconHeight: number;
  /** Subtle upward optical center lift as fraction of total lockup height */
  opticalVerticalLift: number;
  /** Safe framing occupancy inside the artboard at 100% scale */
  safeMaxWidthFactor: number;
  safeMaxHeightFactor: number;
}

/**
 * Studio-calibrated professional logo lockup presets following a 1 : 1.5 : 2 modular scale:
 * - Horizontal: icon left + wordmark right (1.50x cap height, 0.28 icon/text width, 0.32x icon-height gap)
 * - Stacked (Verticale empilee): icon above wordmark (2.25x cap height, 0.42 icon/text width, 0.30x icon-height gap)
 * - Centered (Centree): monumental centered emblem (3.00x cap height, 0.56 icon/text width, 0.38x icon-height gap)
 */
export const LOCKUP_ASSEMBLY_PRESETS: Record<
  LockupAssemblyPresetId,
  LockupAssemblyPresetDefinition
> = {
  horizontal: {
    id: 'horizontal',
    placement: 'right',
    defaultFrameRatio: '1:1.618',
    iconToTextWidth: 0.28,
    iconToCapHeight: 1.5,
    gapToIconHeight: 0.32,
    opticalVerticalLift: 0,
    safeMaxWidthFactor: 0.64,
    safeMaxHeightFactor: 0.28,
  },
  stacked: {
    id: 'stacked',
    placement: 'bottom',
    defaultFrameRatio: '1:1',
    iconToTextWidth: 0.42,
    iconToCapHeight: 2.25,
    gapToIconHeight: 0.3,
    opticalVerticalLift: 0.015,
    safeMaxWidthFactor: 0.58,
    safeMaxHeightFactor: 0.48,
  },
  centered: {
    id: 'centered',
    placement: 'bottom',
    defaultFrameRatio: '4:3',
    iconToTextWidth: 0.56,
    iconToCapHeight: 3.0,
    gapToIconHeight: 0.38,
    opticalVerticalLift: 0.02,
    safeMaxWidthFactor: 0.54,
    safeMaxHeightFactor: 0.54,
  },
};

export const LOCKUP_ASSEMBLY_PRESET_ORDER: LockupAssemblyPresetId[] = [
  'horizontal',
  'stacked',
  'centered',
];

export const LOCKUP_RATIO_BOUNDS = {
  iconToTextWidth: { min: 0.15, max: 1.1, step: 0.01 },
  iconToCapHeight: { min: 0.8, max: 4.5, step: 0.05 },
  gapToIconHeight: { min: 0.05, max: 0.85, step: 0.01 },
  globalScale: { min: 0.4, max: 1.4, step: 0.02 },
} as const;

export function clampNumber(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

export function createRatiosForAssemblyPreset(
  presetId: LockupAssemblyPresetId,
): LockupProportionalRatios {
  const def = LOCKUP_ASSEMBLY_PRESETS[presetId];
  return {
    enabled: true,
    iconToTextWidth: def.iconToTextWidth,
    iconToCapHeight: def.iconToCapHeight,
    gapToIconHeight: def.gapToIconHeight,
    priority: 'balanced',
  };
}

export function inferAssemblyPresetFromLockup(
  lockup: Partial<LockupConfig>,
): LockupAssemblyPresetId {
  if (
    lockup.assemblyPreset === 'horizontal' ||
    lockup.assemblyPreset === 'stacked' ||
    lockup.assemblyPreset === 'centered'
  ) {
    return lockup.assemblyPreset;
  }
  if (lockup.placement === 'bottom' || lockup.placement === 'top') {
    return 'stacked';
  }
  return 'horizontal';
}

export function resolveLockupRatios(lockup: Partial<LockupConfig>): LockupProportionalRatios {
  const presetId = inferAssemblyPresetFromLockup(lockup);
  const defaults = createRatiosForAssemblyPreset(presetId);
  if (!lockup.ratios) {
    return defaults;
  }
  return {
    enabled: typeof lockup.ratios.enabled === 'boolean' ? lockup.ratios.enabled : true,
    iconToTextWidth: clampNumber(
      lockup.ratios.iconToTextWidth ?? defaults.iconToTextWidth,
      LOCKUP_RATIO_BOUNDS.iconToTextWidth.min,
      LOCKUP_RATIO_BOUNDS.iconToTextWidth.max,
    ),
    iconToCapHeight: clampNumber(
      lockup.ratios.iconToCapHeight ?? defaults.iconToCapHeight,
      LOCKUP_RATIO_BOUNDS.iconToCapHeight.min,
      LOCKUP_RATIO_BOUNDS.iconToCapHeight.max,
    ),
    gapToIconHeight: clampNumber(
      lockup.ratios.gapToIconHeight ?? defaults.gapToIconHeight,
      LOCKUP_RATIO_BOUNDS.gapToIconHeight.min,
      LOCKUP_RATIO_BOUNDS.gapToIconHeight.max,
    ),
    priority:
      lockup.ratios.priority === 'capHeight' ||
      lockup.ratios.priority === 'width' ||
      lockup.ratios.priority === 'balanced'
        ? lockup.ratios.priority
        : 'balanced',
  };
}

/** Build a clean LockupConfig patch when selecting one of the 3 professional assembly presets */
export function buildAssemblyPresetPatch(
  presetId: LockupAssemblyPresetId,
  keepFrameRatio = false,
): Partial<LockupConfig> {
  const def = LOCKUP_ASSEMBLY_PRESETS[presetId];
  const patch: Partial<LockupConfig> = {
    assemblyPreset: presetId,
    placement: def.placement,
    align: def.placement === 'right' ? 'start' : def.placement === 'left' ? 'end' : 'center',
    ratios: createRatiosForAssemblyPreset(presetId),
    symbolScale: 1,
    symbolOffsetX: 0,
    symbolOffsetY: 0,
    textOffsetX: 0,
    textOffsetY: 0,
    baselineOffsetX: 0,
    baselineOffsetY: 0,
  };
  if (!keepFrameRatio) {
    patch.ratioPreset = def.defaultFrameRatio;
  }
  return patch;
}

export function isLockupMatchingPresetDefaults(lockup: LockupConfig): boolean {
  const presetId = inferAssemblyPresetFromLockup(lockup);
  const def = LOCKUP_ASSEMBLY_PRESETS[presetId];
  const ratios = resolveLockupRatios(lockup);
  return (
    ratios.enabled &&
    ratios.priority === 'balanced' &&
    Math.abs(ratios.iconToTextWidth - def.iconToTextWidth) < 0.005 &&
    Math.abs(ratios.iconToCapHeight - def.iconToCapHeight) < 0.02 &&
    Math.abs(ratios.gapToIconHeight - def.gapToIconHeight) < 0.005 &&
    Math.abs(lockup.symbolScale - 1) < 0.01
  );
}

/** Character-width fallback estimator for headless/Node environments (calibrated to Inter/Helvetica) */
function estimateFallbackLineWidthEm(line: string): number {
  let sum = 0;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === ' ') sum += 0.28;
    else if ('Iilj1!|.,:;\'"'.includes(ch)) sum += 0.28;
    else if ('frtJ-()[]'.includes(ch)) sum += 0.38;
    else if ('MW@%'.includes(ch)) sum += 0.86;
    else if ('mw'.includes(ch)) sum += 0.78;
    else if ('OQGDHUCN'.includes(ch)) sum += 0.72;
    else if (ch >= 'A' && ch <= 'Z') sum += 0.62;
    else if (ch >= 'a' && ch <= 'z') sum += 0.53;
    else if (ch >= '0' && ch <= '9') sum += 0.58;
    else sum += 0.6;
  }
  return Math.max(0.4, sum);
}

let measureCtx: CanvasRenderingContext2D | null = null;
function getMeasureContext(): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  if (!measureCtx) {
    try {
      const canvas = document.createElement('canvas');
      measureCtx = canvas.getContext('2d');
    } catch {
      return null;
    }
  }
  return measureCtx;
}

export interface TextLineMetrics {
  /** Cap height divided by fontSize (typically ~0.70–0.74 for geometric/grotesk sans) */
  capHeightRatio: number;
  /** Max line width divided by fontSize (including normalized letterSpacing in em) */
  maxLineWidthEm: number;
  /** Optical case classification for subtle horizontal vertical-centering compensation */
  caseKind: 'upper' | 'lower' | 'mixed';
}

/**
 * Measure exact typographic cap-height and line-width ratios using Canvas 2D in the browser,
 * with a clean typographic fallback in headless/test environments.
 */
export function measureLockupTextMetrics(
  lines: string[],
  style: LockupTextStyle,
): TextLineMetrics {
  const nonEmpty = lines.filter((l) => l.length > 0);
  const sampleText = nonEmpty.join('');
  let caseKind: 'upper' | 'lower' | 'mixed' = 'upper';
  if (sampleText.length > 0) {
    const hasLower = /[a-zà-öø-ÿ]/.test(sampleText);
    const hasUpper = /[A-ZÀ-ÖØ-Þ]/.test(sampleText);
    if (style.uppercase || (hasUpper && !hasLower)) caseKind = 'upper';
    else if (hasLower && !hasUpper) caseKind = 'lower';
    else caseKind = 'mixed';
  }

  const baseSize = Math.max(10, style.fontSize || 80);
  const trackingEm = (style.letterSpacing || 0) / baseSize;
  const ctx = getMeasureContext();

  let capHeightRatio = 0.72;
  let maxLineWidthEm = 0;

  if (ctx) {
    const refPx = 100;
    ctx.font = `${style.fontWeight} ${refPx}px '${style.fontFamily}', sans-serif`;

    const hMetrics = ctx.measureText('H');
    if (
      typeof hMetrics.actualBoundingBoxAscent === 'number' &&
      Number.isFinite(hMetrics.actualBoundingBoxAscent) &&
      hMetrics.actualBoundingBoxAscent >= 42 &&
      hMetrics.actualBoundingBoxAscent <= 96
    ) {
      capHeightRatio = hMetrics.actualBoundingBoxAscent / refPx;
    }

    for (const line of nonEmpty) {
      const rawW = ctx.measureText(line).width / refPx;
      const trackW = Math.max(0, line.length - 1) * trackingEm;
      const totalEm = Math.max(0.5, rawW + trackW);
      if (totalEm > maxLineWidthEm) maxLineWidthEm = totalEm;
    }
  } else {
    for (const line of nonEmpty) {
      const rawW = estimateFallbackLineWidthEm(line);
      const trackW = Math.max(0, line.length - 1) * trackingEm;
      const totalEm = Math.max(0.5, rawW + trackW);
      if (totalEm > maxLineWidthEm) maxLineWidthEm = totalEm;
    }
  }

  if (maxLineWidthEm <= 0) {
    maxLineWidthEm = 3.6;
  }

  return {
    capHeightRatio,
    maxLineWidthEm,
    caseKind,
  };
}

/**
 * Given a user adjustment to one of the 3 proportional lockup ratios,
 * returns an updated LockupProportionalRatios object with coupled live sync
 * between iconToTextWidth and iconToCapHeight (since glyph aspect is never distorted).
 */
export function buildAdjustedRatiosPatch(
  lockup: LockupConfig,
  symbolAspect: number,
  field: 'iconToTextWidth' | 'iconToCapHeight' | 'gapToIconHeight',
  rawValue: number,
): LockupProportionalRatios {
  const current = resolveLockupRatios(lockup);
  const safeSymAspect = clampNumber(symbolAspect || 1, 0.2, 5.0);

  if (field === 'gapToIconHeight') {
    return {
      ...current,
      enabled: true,
      gapToIconHeight: clampNumber(
        rawValue,
        LOCKUP_RATIO_BOUNDS.gapToIconHeight.min,
        LOCKUP_RATIO_BOUNDS.gapToIconHeight.max,
      ),
    };
  }

  const formatted = lockup.brandName.uppercase
    ? lockup.brandName.text.toUpperCase()
    : lockup.brandName.text;
  const lines = formatted.split(/\r?\n/);
  const metrics = measureLockupTextMetrics(lines, lockup.brandName);
  const textAspect = Math.max(0.5, metrics.maxLineWidthEm / Math.max(0.3, metrics.capHeightRatio));

  if (field === 'iconToCapHeight') {
    const nextCap = clampNumber(
      rawValue,
      LOCKUP_RATIO_BOUNDS.iconToCapHeight.min,
      LOCKUP_RATIO_BOUNDS.iconToCapHeight.max,
    );
    const impliedWidth = clampNumber(
      Math.round((nextCap * (safeSymAspect / textAspect)) * 100) / 100,
      LOCKUP_RATIO_BOUNDS.iconToTextWidth.min,
      LOCKUP_RATIO_BOUNDS.iconToTextWidth.max,
    );
    return {
      ...current,
      enabled: true,
      iconToCapHeight: nextCap,
      iconToTextWidth: impliedWidth,
      priority: 'capHeight',
    };
  }

  const nextWidth = clampNumber(
    rawValue,
    LOCKUP_RATIO_BOUNDS.iconToTextWidth.min,
    LOCKUP_RATIO_BOUNDS.iconToTextWidth.max,
  );
  const impliedCap = clampNumber(
    Math.round((nextWidth * (textAspect / safeSymAspect)) * 20) / 20,
    LOCKUP_RATIO_BOUNDS.iconToCapHeight.min,
    LOCKUP_RATIO_BOUNDS.iconToCapHeight.max,
  );
  return {
    ...current,
    enabled: true,
    iconToTextWidth: nextWidth,
    iconToCapHeight: impliedCap,
    priority: 'width',
  };
}
