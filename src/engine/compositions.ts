import type { LockupConfig, LockupAssemblyPresetId } from '@/types/project';
import type { buildSymbolGeometry } from './exportEngine';
import { buildAdjustedRatiosPatch, clampNumber, createRatiosForAssemblyPreset } from './lockupPresets';

export type Artwork = ReturnType<typeof buildSymbolGeometry>;
export const balances = {
  classic: ['Original', 'Original', 1, 1],
  balanced: ['Équilibre', 'Balanced', 1, 1],
  icon: ['Icône', 'Icon', 1.33, 0.88],
  type: ['Texte', 'Type', 0.74, 1.14],
  compact: ['Compact', 'Compact', 0.92, 0.54],
  airy: ['Aéré', 'Airy', 1.05, 1.55],
} as const;
export type Balance = keyof typeof balances;

// Sample the composited alpha, including cutouts and overlapping paths.
// Edge transitions distinguish intricate outlines from solid silhouettes.
export function sampleInk({paths, bbox}: Artwork) {
  if (!paths.length || typeof document === 'undefined' || !bbox.width || !bbox.height) return null;
  const canvas = document.createElement('canvas');
  const n = 64;
  canvas.width = canvas.height = n;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.scale(n / bbox.width, n / bbox.height);
  ctx.translate(-bbox.minX, -bbox.minY);
  for (const p of paths) {
    ctx.globalAlpha = p.opacity;
    ctx.fill(new Path2D(p.d), 'evenodd');
  }
  const pixels = ctx.getImageData(0, 0, n, n).data;
  let ink = 0, edges = 0, diskError = 0;
  for (let i = 0; i < n*n; i++) {
    const x = i % n, y = Math.floor(i / n);
    const a = pixels[4*i+3] / 255;
    ink += a;
    if (x) edges += Math.abs(a - pixels[4*i-1] / 255);
    if (y) edges += Math.abs(a - pixels[4*(i-n)+3] / 255);
    const inside = Math.hypot(x+0.5-n/2, y+0.5-n/2) <= n/2;
    diskError += Math.abs(a - Number(inside));
  }
  return { density: ink / (n*n), detail: edges / n, round: diskError / (n*n) < 0.075 };
}

export function compositionRatios(config: LockupConfig, preset: LockupAssemblyPresetId,
  balance: Balance, aspect: number, ink: ReturnType<typeof sampleInk>) {
  const base = createRatiosForAssemblyPreset(preset);
  if (balance === 'classic') return base;
  const [, , size, space] = balances[balance];
  const horizontal = preset === 'horizontal';
  const a = clampNumber(aspect, 0.2, 5);
  const detail = clampNumber(((ink?.detail ?? 0) - 5) / 30, 0, 0.1);
  const weight = ink?.round ? 1.05 : clampNumber(1 + (0.65 - (ink?.density ?? 0.65))*0.36 + detail, 0.88, 1.24);
  // Compensate for apparent area without stretching the mark. Use the actual
  // word length to moderate the cap-height target, especially when stacked.
  const reference = buildAdjustedRatiosPatch(config, a, 'iconToTextWidth', base.iconToTextWidth * Math.sqrt(a));
  const cap = base.iconToCapHeight / Math.pow(a, horizontal ? 0.38 : 0.48);
  const adjustment = clampNumber(reference.iconToCapHeight / cap, 0.65, 1.5);
  const target = cap * Math.pow(adjustment, horizontal ? 0.22 : 0.55) * weight * size;
  const result = buildAdjustedRatiosPatch(config, a, 'iconToCapHeight', Math.round(target*20)/20);
  result.gapToIconHeight = clampNumber(Math.round(100 * base.gapToIconHeight * space *
    Math.pow(a, 0.26) * (ink?.round ? 0.9 : 1 + detail)) / 100, 0.05, 0.85);
  return result;
}

// Coordinates are in artboard units. Threshold is converted from screen pixels.
export function snapAxis(value: number, previous: number, start: number, size: number,
  frame: number, targets: number[][], threshold: number) {
  const origin = start - previous;
  if (Math.abs(value) <= threshold) return {offset: 0, guide: origin + size/2};
  let distance = threshold, offset = value, guide: number | null = null;
  const lines = [[40, frame/2, frame-40], ...targets];
  for (const line of lines) {
    for (const i of [0,1,2]) {
      const delta = line[i] - (origin + value + size*i/2);
      if (Math.abs(delta) < distance) {
        distance = Math.abs(delta);
        offset = Math.round(value + delta);
        guide = line[i];
      }
    }
  }
  return {offset, guide};
}
