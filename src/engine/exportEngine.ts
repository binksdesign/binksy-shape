import type {
  ExportOptions,
  LockupConfig,
  LockupRatioPreset,
  LockupVariant,
  ProjectDocument,
} from '@/types/project';
import { ARTBOARD_SIZE, roundN } from './geometry';
import { isLocalFontFamily, loadOpentypeFont, textToSvgOutlinePath } from './googleFonts';
import {
  buildPerspectiveHomography,
  isPerspectiveActive,
  warpSvgPathWithHomography,
  type BBox2D,
} from './perspective';
import { buildUnifiedShapePath, curveToSvgPath, type PlanarGraph } from './planarBuilder';
import { buildZipArchive, type ZipFileEntry } from './zipBuilder';

export interface RatioDimensions {
  width: number;
  height: number;
  label: string;
}

export const LOCKUP_RATIO_PRESETS: Record<LockupRatioPreset, RatioDimensions> = {
  '1:1': { width: 1200, height: 1200, label: '1 : 1' },
  '1:1.618': { width: 1456, height: 900, label: '1 : 1.618 (φ)' },
  '3:2': { width: 1350, height: 900, label: '3 : 2' },
  '2:1': { width: 1600, height: 800, label: '2 : 1' },
  '4:3': { width: 1280, height: 960, label: '4 : 3' },
  '16:9': { width: 1600, height: 900, label: '16 : 9' },
};

export interface ComputedLockupLayout {
  frameW: number;
  frameH: number;
  symbolX: number;
  symbolY: number;
  symbolSize: number;
  textAnchorX: number;
  nameY: number;
  nameLines: string[];
  nameLineHeight: number;
  baselineX: number;
  baselineY: number;
  baselineLines: string[];
  baselineLineHeight: number;
  svgTextAnchor: 'start' | 'middle' | 'end';
  align: 'start' | 'center' | 'end';
}

export function splitDisplayLines(text: string, uppercase: boolean): string[] {
  const formatted = uppercase ? text.toUpperCase() : text;
  const lines = formatted.split(/\r?\n/);
  return lines.length > 0 ? lines : [''];
}

/** Raw unwarped bounding box of active sculpted shapes on the flat grid */
export function computeFlatSymbolBBox(project: ProjectDocument, graph: PlanarGraph): BBox2D {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const s of project.shapes) {
    for (const k of s.faceKeys) {
      const f = graph.faceByKey.get(k);
      if (!f) continue;
      if (f.bbox.minX < minX) minX = f.bbox.minX;
      if (f.bbox.minY < minY) minY = f.bbox.minY;
      if (f.bbox.maxX > maxX) maxX = f.bbox.maxX;
      if (f.bbox.maxY > maxY) maxY = f.bbox.maxY;
    }
  }

  if (!Number.isFinite(minX)) {
    return { minX: 160, minY: 160, maxX: 840, maxY: 840, width: 680, height: 680 };
  }
  return {
    minX,
    minY,
    maxX,
    maxY,
    width: Math.max(10, maxX - minX),
    height: Math.max(10, maxY - minY),
  };
}

export interface RenderedSymbolPath {
  id: string;
  d: string;
  fill: string;
  opacity: number;
}

/**
 * Build unified vector SVG paths for the active symbol, optionally applying
 * true 2D projective perspective homography so exports, lockup, and micro-previews stay crisp vectors.
 */
export function buildSymbolGeometry(
  project: ProjectDocument,
  graph: PlanarGraph,
  applyPerspective = true,
): { paths: RenderedSymbolPath[]; bbox: BBox2D; flatBBox: BBox2D } {
  const flatBBox = computeFlatSymbolBBox(project, graph);
  const rawPaths: RenderedSymbolPath[] = [];

  for (const s of project.shapes) {
    const r = s.cornerRadius > 0 ? s.cornerRadius : project.globalCornerRadius;
    const d = buildUnifiedShapePath(graph, s.faceKeys, r);
    if (!d) continue;
    rawPaths.push({ id: s.id, d, fill: s.fill, opacity: s.opacity });
  }

  if (!applyPerspective || rawPaths.length === 0 || !isPerspectiveActive(project.perspective)) {
    return { paths: rawPaths, bbox: flatBBox, flatBBox };
  }

  const H = buildPerspectiveHomography(flatBBox, project.perspective);
  if (!H) {
    return { paths: rawPaths, bbox: flatBBox, flatBBox };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const warpedPaths: RenderedSymbolPath[] = [];

  for (const p of rawPaths) {
    const warped = warpSvgPathWithHomography(p.d, H);
    if (!warped.d) continue;
    warpedPaths.push({ ...p, d: warped.d });
    if (warped.bbox.width > 0) {
      if (warped.bbox.minX < minX) minX = warped.bbox.minX;
      if (warped.bbox.minY < minY) minY = warped.bbox.minY;
      if (warped.bbox.maxX > maxX) maxX = warped.bbox.maxX;
      if (warped.bbox.maxY > maxY) maxY = warped.bbox.maxY;
    }
  }

  const warpedBBox: BBox2D = Number.isFinite(minX)
    ? {
        minX,
        minY,
        maxX,
        maxY,
        width: Math.max(10, maxX - minX),
        height: Math.max(10, maxY - minY),
      }
    : flatBBox;

  return { paths: warpedPaths, bbox: warpedBBox, flatBBox };
}

export function computeSymbolBBox(project: ProjectDocument, graph: PlanarGraph): BBox2D {
  return buildSymbolGeometry(project, graph, true).bbox;
}

export function buildSymbolPaths(
  project: ProjectDocument,
  graph: PlanarGraph,
  applyPerspective = true,
): RenderedSymbolPath[] {
  return buildSymbolGeometry(project, graph, applyPerspective).paths;
}

export function computeLockupLayout(
  project: ProjectDocument,
  overrideLockup?: LockupConfig,
): ComputedLockupLayout {
  const lockup = overrideLockup ?? project.lockup;
  const ratio = LOCKUP_RATIO_PRESETS[lockup.ratioPreset] ?? LOCKUP_RATIO_PRESETS['1:1.618'];
  const frameW = ratio.width;
  const frameH = ratio.height;
  const baseUnit = Math.min(frameW, frameH);
  const symbolSize = Math.round(baseUnit * 0.34 * lockup.symbolScale);
  const gap = lockup.gap;

  const hasName = lockup.brandName.text.trim().length > 0;
  const hasBaseline = lockup.showBaseline && lockup.baseline.text.trim().length > 0;
  const nameSize = lockup.brandName.fontSize;
  const baseSize = lockup.baseline.fontSize;
  const nameLineHeight = Math.round(nameSize * (lockup.brandName.lineHeight ?? 1.08));
  const baselineLineHeight = Math.round(baseSize * (lockup.baseline.lineHeight ?? 1.25));

  const nameLines = hasName
    ? splitDisplayLines(lockup.brandName.text, lockup.brandName.uppercase)
    : [];
  const baselineLines = hasBaseline
    ? splitDisplayLines(lockup.baseline.text, lockup.baseline.uppercase)
    : [];

  const maxNameLineW =
    nameLines.length > 0
      ? Math.max(
          120,
          ...nameLines.map(
            (line) =>
              line.length * nameSize * 0.62 +
              Math.max(0, line.length - 1) * lockup.brandName.letterSpacing,
          ),
        )
      : 0;
  const maxBaseLineW =
    baselineLines.length > 0
      ? Math.max(
          80,
          ...baselineLines.map(
            (line) =>
              line.length * baseSize * 0.6 +
              Math.max(0, line.length - 1) * lockup.baseline.letterSpacing,
          ),
        )
      : 0;
  const estimatedTextWidth = Math.max(120, maxNameLineW, maxBaseLineW);

  const nameBlockH = hasName ? nameSize + Math.max(0, nameLines.length - 1) * nameLineHeight : 0;
  const baseBlockH = hasBaseline
    ? baseSize + Math.max(0, baselineLines.length - 1) * baselineLineHeight
    : 0;
  const textBlockH =
    hasName && hasBaseline
      ? nameBlockH + lockup.baselineGap + baseBlockH
      : hasName
        ? nameBlockH
        : hasBaseline
          ? baseBlockH
          : nameSize;

  let symbolX = frameW / 2 - symbolSize / 2;
  let symbolY = frameH / 2 - symbolSize / 2;
  let textAnchorX = frameW / 2;
  let nameY = frameH / 2;
  let svgTextAnchor: 'start' | 'middle' | 'end' = 'middle';
  let align: 'start' | 'center' | 'end' = 'center';

  if (lockup.placement === 'right') {
    const totalW = symbolSize + gap + estimatedTextWidth;
    const startX = (frameW - totalW) / 2;
    symbolX = startX;
    symbolY = frameH / 2 - symbolSize / 2;
    textAnchorX = startX + symbolSize + gap;
    nameY = frameH / 2 - textBlockH / 2 + (hasName ? nameSize * 0.82 : 0);
    svgTextAnchor = 'start';
    align = 'start';
  } else if (lockup.placement === 'left') {
    const totalW = symbolSize + gap + estimatedTextWidth;
    const startX = (frameW - totalW) / 2;
    symbolX = startX + estimatedTextWidth + gap;
    symbolY = frameH / 2 - symbolSize / 2;
    textAnchorX = startX + estimatedTextWidth;
    nameY = frameH / 2 - textBlockH / 2 + (hasName ? nameSize * 0.82 : 0);
    svgTextAnchor = 'end';
    align = 'end';
  } else if (lockup.placement === 'bottom') {
    const totalH = symbolSize + gap + textBlockH;
    const startY = (frameH - totalH) / 2;
    symbolX = frameW / 2 - symbolSize / 2;
    symbolY = startY;
    textAnchorX = frameW / 2;
    nameY = startY + symbolSize + gap + (hasName ? nameSize * 0.85 : 0);
    svgTextAnchor = 'middle';
    align = 'center';
  } else {
    const totalH = symbolSize + gap + textBlockH;
    const startY = (frameH - totalH) / 2;
    textAnchorX = frameW / 2;
    nameY = startY + (hasName ? nameSize * 0.85 : 0);
    symbolX = frameW / 2 - symbolSize / 2;
    symbolY = startY + textBlockH + gap;
    svgTextAnchor = 'middle';
    align = 'center';
  }

  const finalSymbolX = symbolX + (lockup.symbolOffsetX ?? 0);
  const finalSymbolY = symbolY + (lockup.symbolOffsetY ?? 0);
  const finalTextX = textAnchorX + lockup.textOffsetX;
  const finalNameY = nameY + lockup.textOffsetY;
  const lastNameLineY = finalNameY + Math.max(0, nameLines.length - 1) * nameLineHeight;
  const baselineX = finalTextX + lockup.baselineOffsetX;
  const baselineY = hasName
    ? lastNameLineY + lockup.baselineGap + baseSize + lockup.baselineOffsetY
    : finalNameY + lockup.baselineGap + baseSize * 0.85 + lockup.baselineOffsetY;

  return {
    frameW,
    frameH,
    symbolX: roundN(finalSymbolX),
    symbolY: roundN(finalSymbolY),
    symbolSize: roundN(symbolSize),
    textAnchorX: roundN(finalTextX),
    nameY: roundN(finalNameY),
    nameLines,
    nameLineHeight,
    baselineX: roundN(baselineX),
    baselineY: roundN(baselineY),
    baselineLines,
    baselineLineHeight,
    svgTextAnchor,
    align,
  };
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function resolveBgColor(options: ExportOptions, fallbackBg?: string): string | null {
  if (options.format === 'jpeg' && options.background === 'transparent') {
    return '#F1F1ED';
  }
  switch (options.background) {
    case 'transparent':
      return null;
    case 'light':
      return '#F1F1ED';
    case 'dark':
      return '#111111';
    case 'custom':
      return options.customBackground || fallbackBg || '#F1F1ED';
  }
}

function buildMultilineSvgText(
  lines: string[],
  x: number,
  y: number,
  lineHeight: number,
  svgTextAnchor: 'start' | 'middle' | 'end',
  fontFamily: string,
  fontWeight: number,
  fontSize: number,
  letterSpacing: number,
  fill: string,
): string {
  if (lines.length === 0) return '';
  if (lines.length === 1) {
    return `    <text x="${x}" y="${y}" text-anchor="${svgTextAnchor}" font-family="'${escapeXml(fontFamily)}', sans-serif" font-weight="${fontWeight}" font-size="${fontSize}" letter-spacing="${letterSpacing}" fill="${fill}">${escapeXml(lines[0])}</text>\n`;
  }
  const tspans = lines
    .map(
      (line, idx) =>
        `<tspan x="${x}" dy="${idx === 0 ? 0 : lineHeight}">${escapeXml(line.length > 0 ? line : '\u00A0')}</tspan>`,
    )
    .join('');
  return `    <text x="${x}" y="${y}" text-anchor="${svgTextAnchor}" font-family="'${escapeXml(fontFamily)}', sans-serif" font-weight="${fontWeight}" font-size="${fontSize}" letter-spacing="${letterSpacing}" fill="${fill}">${tspans}</text>\n`;
}

/** Resolve the list of lockup variants to include in a multi-variant pack export */
export function resolveExportPackVariants(project: ProjectDocument): LockupVariant[] {
  const saved = Array.isArray(project.lockupVariants) ? project.lockupVariants : [];
  if (saved.length > 0) {
    return saved;
  }
  const now = new Date().toISOString();
  const base = project.lockup;
  return [
    {
      id: 'pack-active',
      name: base.placement === 'bottom' ? 'Empilé (Dessous)' : base.placement === 'left' ? 'Gauche' : base.placement === 'top' ? 'Dessus' : 'Horizontal (Droite)',
      createdAt: now,
      config: JSON.parse(JSON.stringify(base)),
    },
    ...(base.placement !== 'bottom'
      ? [
          {
            id: 'pack-stacked',
            name: 'Empilé (Dessous)',
            createdAt: now,
            config: {
              ...JSON.parse(JSON.stringify(base)),
              placement: 'bottom' as const,
              ratioPreset: '1:1' as const,
              symbolOffsetX: 0,
              symbolOffsetY: 0,
              textOffsetX: 0,
              textOffsetY: 0,
              baselineOffsetX: 0,
              baselineOffsetY: 0,
            },
          },
        ]
      : [
          {
            id: 'pack-horizontal',
            name: 'Horizontal (Droite)',
            createdAt: now,
            config: {
              ...JSON.parse(JSON.stringify(base)),
              placement: 'right' as const,
              ratioPreset: '16:9' as const,
              symbolOffsetX: 0,
              symbolOffsetY: 0,
              textOffsetX: 0,
              textOffsetY: 0,
              baselineOffsetX: 0,
              baselineOffsetY: 0,
            },
          },
        ]),
  ];
}

/** Generate a clean, Illustrator-ready SVG string for any export target */
export async function generateExportSvg(
  project: ProjectDocument,
  graph: PlanarGraph,
  options: ExportOptions,
  overrideLockup?: LockupConfig,
): Promise<{ svg: string; width: number; height: number; outlinedFallback?: boolean }> {
  const effectiveLockup = overrideLockup ?? project.lockup;
  const bgColor = resolveBgColor(options, effectiveLockup.backgroundColor);
  const { paths: symbolPaths, bbox } = buildSymbolGeometry(project, graph, true);

  // 1. GRID ONLY
  if (options.target === 'grid') {
    const w = ARTBOARD_SIZE;
    const h = ARTBOARD_SIZE;
    const stroke = options.gridStrokeColor || (bgColor === '#111111' ? '#52525B' : '#96969C');
    const gridLines = graph.curves
      .map((c) => `    <path d="${curveToSvgPath(c)}" fill="none" stroke="${stroke}" stroke-width="1.5" />`)
      .join('\n');
    const bgRect = bgColor ? `  <rect width="${w}" height="${h}" fill="${bgColor}" />\n` : '';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
${bgRect}  <g id="binksy-grid" stroke-linecap="round" stroke-linejoin="round">
${gridLines}
  </g>
</svg>`;
    return { svg, width: w, height: h };
  }

  // 2. SYMBOL ONLY (cropped cleanly with balanced padding)
  if (options.target === 'symbol') {
    const pad = Math.round(Math.max(bbox.width, bbox.height) * 0.14);
    const vx = roundN(bbox.minX - pad);
    const vy = roundN(bbox.minY - pad);
    const vw = roundN(bbox.width + pad * 2);
    const vh = roundN(bbox.height + pad * 2);

    const bgRect = bgColor ? `  <rect x="0" y="0" width="${vw}" height="${vh}" fill="${bgColor}" />\n` : '';
    const pathsXml = symbolPaths
      .map(
        (p) =>
          `    <path d="${p.d}" fill="${p.fill}"${p.opacity < 1 ? ` fill-opacity="${roundN(p.opacity)}"` : ''} fill-rule="evenodd" />`,
      )
      .join('\n');

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw} ${vh}" width="${vw}" height="${vh}">
${bgRect}  <g id="binksy-symbol" transform="translate(${roundN(-vx)} ${roundN(-vy)})">
${pathsXml}
  </g>
</svg>`;
    return { svg, width: vw, height: vh };
  }

  // 3. PORTFOLIO CONSTRUCTION SHEET
  if (options.target === 'portfolio') {
    const w = 1400;
    const h = 1000;
    const sheetBg = bgColor ?? '#F1F1ED';
    const isDark = sheetBg.toLowerCase() === '#111111' || sheetBg.toLowerCase() === '#0c0c0d';
    const ink = isDark ? '#F4F4F0' : '#111111';
    const gridStroke = isDark ? 'rgba(255,255,255,0.22)' : 'rgba(17,17,17,0.22)';
    const accent = '#EA581D';
    const offsetX = 200;

    const gridLines = graph.curves
      .map((c) => `      <path d="${curveToSvgPath(c)}" fill="none" stroke="${gridStroke}" stroke-width="1.25" />`)
      .join('\n');

    const anchorDots = graph.snapNodes
      .slice(0, 140)
      .map(
        (pt) =>
          `      <circle cx="${roundN(pt.x)}" cy="${roundN(pt.y)}" r="2.6" fill="${sheetBg}" stroke="${accent}" stroke-width="1.2" />`,
      )
      .join('\n');

    const pathsXml = symbolPaths
      .map(
        (p) =>
          `      <path d="${p.d}" fill="${p.fill}" fill-opacity="${roundN(p.opacity * 0.92)}" fill-rule="evenodd" />`,
      )
      .join('\n');

    const perspTag = isPerspectiveActive(project.perspective) ? ' / PERSPECTIVE' : '';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
  <rect width="${w}" height="${h}" fill="${sheetBg}" />
  <g id="portfolio-frame" stroke="${gridStroke}" stroke-width="1" fill="none">
    <rect x="44" y="44" width="${w - 88}" height="${h - 88}" />
    <line x1="44" y1="108" x2="${w - 44}" y2="108" />
    <line x1="44" y1="${h - 92}" x2="${w - 44}" y2="${h - 92}" />
  </g>
  <g id="portfolio-header" font-family="JetBrains Mono, monospace" font-size="14" fill="${ink}">
    <text x="72" y="82" font-weight="600">${escapeXml(project.name.toUpperCase())}</text>
    <text x="${w - 72}" y="82" text-anchor="end" fill="${accent}">CONSTRUCTION GRID / BINKSY SHAPE${perspTag}</text>
  </g>
  <g id="construction-stage" transform="translate(${offsetX} 40) scale(0.92)">
    <g id="grid-lines">
${gridLines}
    </g>
    <g id="symbol-shapes">
${pathsXml}
    </g>
    <g id="dimension-guides" stroke="${accent}" stroke-width="1" stroke-dasharray="5 5" fill="none">
      <rect x="${roundN(bbox.minX)}" y="${roundN(bbox.minY)}" width="${roundN(bbox.width)}" height="${roundN(bbox.height)}" />
    </g>
    <g id="anchor-nodes">
${anchorDots}
    </g>
  </g>
  <g id="portfolio-footer" font-family="JetBrains Mono, monospace" font-size="13" fill="${ink}" fill-opacity="0.7">
    <text x="72" y="${h - 62}">GRID: ${escapeXml(project.grid.presetId.toUpperCase())} / SHAPES: ${symbolPaths.length}</text>
    <text x="${w - 72}" y="${h - 62}" text-anchor="end">BOUNDS: ${Math.round(bbox.width)} x ${Math.round(bbox.height)} U</text>
  </g>
</svg>`;
    return { svg, width: w, height: h };
  }

  // 4. FULL LOCKUP (SYMBOL + BRAND NAME + BASELINE, WITH FULL MULTILINE SUPPORT)
  const layout = computeLockupLayout(project, effectiveLockup);
  const lockup = effectiveLockup;
  const symScale = layout.symbolSize / Math.max(bbox.width, bbox.height, 1);
  const symCenterOffsetX = (layout.symbolSize - bbox.width * symScale) / 2;
  const symCenterOffsetY = (layout.symbolSize - bbox.height * symScale) / 2;

  const symTransform = `translate(${roundN(layout.symbolX + symCenterOffsetX)} ${roundN(layout.symbolY + symCenterOffsetY)}) scale(${roundN(symScale, 4)}) translate(${roundN(-bbox.minX)} ${roundN(-bbox.minY)})`;

  const symbolXml = symbolPaths
    .map(
      (p) =>
        `    <path d="${p.d}" fill="${p.fill}"${p.opacity < 1 ? ` fill-opacity="${roundN(p.opacity)}"` : ''} fill-rule="evenodd" />`,
    )
    .join('\n');

  const showName = layout.nameLines.length > 0;
  const showBase = layout.baselineLines.length > 0;

  let textXml = '';
  let defsXml = '';
  let outlinedFallback = false;

  if (options.svgTextMode === 'outlines') {
    const nameFont = showName
      ? await loadOpentypeFont(lockup.brandName.fontFamily, lockup.brandName.fontWeight)
      : null;
    const baseFont = showBase
      ? await loadOpentypeFont(lockup.baseline.fontFamily, lockup.baseline.fontWeight)
      : null;

    if (showName) {
      if (nameFont) {
        const linePaths = layout.nameLines
          .map((line, idx) =>
            line.trim().length === 0
              ? ''
              : textToSvgOutlinePath(
                  nameFont,
                  line,
                  lockup.brandName.fontSize,
                  lockup.brandName.letterSpacing,
                  layout.textAnchorX,
                  layout.nameY + idx * layout.nameLineHeight,
                  layout.align,
                ).d,
          )
          .filter(Boolean)
          .join(' ');
        if (linePaths) {
          textXml += `    <path id="brand-name-outlines" d="${linePaths}" fill="${lockup.brandName.color}" />\n`;
        }
      } else {
        outlinedFallback = true;
        textXml += buildMultilineSvgText(
          layout.nameLines,
          layout.textAnchorX,
          layout.nameY,
          layout.nameLineHeight,
          layout.svgTextAnchor,
          lockup.brandName.fontFamily,
          lockup.brandName.fontWeight,
          lockup.brandName.fontSize,
          lockup.brandName.letterSpacing,
          lockup.brandName.color,
        );
      }
    }

    if (showBase) {
      if (baseFont) {
        const linePaths = layout.baselineLines
          .map((line, idx) =>
            line.trim().length === 0
              ? ''
              : textToSvgOutlinePath(
                  baseFont,
                  line,
                  lockup.baseline.fontSize,
                  lockup.baseline.letterSpacing,
                  layout.baselineX,
                  layout.baselineY + idx * layout.baselineLineHeight,
                  layout.align,
                ).d,
          )
          .filter(Boolean)
          .join(' ');
        if (linePaths) {
          textXml += `    <path id="baseline-outlines" d="${linePaths}" fill="${lockup.baseline.color}" />\n`;
        }
      } else {
        outlinedFallback = true;
        textXml += buildMultilineSvgText(
          layout.baselineLines,
          layout.baselineX,
          layout.baselineY,
          layout.baselineLineHeight,
          layout.svgTextAnchor,
          lockup.baseline.fontFamily,
          lockup.baseline.fontWeight,
          lockup.baseline.fontSize,
          lockup.baseline.letterSpacing,
          lockup.baseline.color,
        );
      }
    }
  } else {
    const families = new Set<string>();
    if (showName && !isLocalFontFamily(lockup.brandName.fontFamily)) {
      families.add(
        `${encodeURIComponent(lockup.brandName.fontFamily).replace(/%20/g, '+')}:wght@${lockup.brandName.fontWeight}`,
      );
    }
    if (showBase && !isLocalFontFamily(lockup.baseline.fontFamily)) {
      families.add(
        `${encodeURIComponent(lockup.baseline.fontFamily).replace(/%20/g, '+')}:wght@${lockup.baseline.fontWeight}`,
      );
    }
    if (families.size > 0) {
      const importUrl = `https://fonts.googleapis.com/css2?${Array.from(families)
        .map((f) => `family=${f}`)
        .join('&')}&amp;display=swap`;
      defsXml = `  <defs>\n    <style>@import url('${importUrl}');</style>\n  </defs>\n`;
    }

    if (showName) {
      textXml += buildMultilineSvgText(
        layout.nameLines,
        layout.textAnchorX,
        layout.nameY,
        layout.nameLineHeight,
        layout.svgTextAnchor,
        lockup.brandName.fontFamily,
        lockup.brandName.fontWeight,
        lockup.brandName.fontSize,
        lockup.brandName.letterSpacing,
        lockup.brandName.color,
      );
    }
    if (showBase) {
      textXml += buildMultilineSvgText(
        layout.baselineLines,
        layout.baselineX,
        layout.baselineY,
        layout.baselineLineHeight,
        layout.svgTextAnchor,
        lockup.baseline.fontFamily,
        lockup.baseline.fontWeight,
        lockup.baseline.fontSize,
        lockup.baseline.letterSpacing,
        lockup.baseline.color,
      );
    }
  }

  const bgRect = bgColor
    ? `  <rect width="${layout.frameW}" height="${layout.frameH}" fill="${bgColor}" />\n`
    : '';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${layout.frameW} ${layout.frameH}" width="${layout.frameW}" height="${layout.frameH}">
${defsXml}${bgRect}  <g id="binksy-symbol" transform="${symTransform}">
${symbolXml}
  </g>
  <g id="binksy-typography">
${textXml}  </g>
</svg>`;

  return { svg, width: layout.frameW, height: layout.frameH, outlinedFallback };
}

function slugifyName(str: string, fallback = 'item'): string {
  const s = str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return s || fallback;
}

/** Export the symbol + all lockup variants as a single clean .zip archive (SVG, PNG, or JPEG) */
export async function buildLockupPackZip(
  project: ProjectDocument,
  graph: PlanarGraph,
  options: ExportOptions,
): Promise<{ blob: Blob; fileCount: number }> {
  const encoder = new TextEncoder();
  const entries: ZipFileEntry[] = [];
  const baseSlug = slugifyName(project.name, 'binksy-logo');
  const ext = options.format === 'jpeg' ? 'jpg' : options.format;
  const bgFallback =
    options.background === 'dark'
      ? '#141518'
      : options.background === 'custom'
        ? options.customBackground
        : '#FFFFFF';

  const packFile = async (filename: string, svg: string, width: number, height: number) => {
    if (options.format === 'svg') {
      entries.push({ name: filename, data: encoder.encode(svg) });
    } else {
      const blob = await rasterizeSvg(
        svg,
        width,
        height,
        options.format,
        options.scale,
        options.jpegQuality,
        bgFallback,
      );
      const buf = new Uint8Array(await blob.arrayBuffer());
      entries.push({ name: filename, data: buf });
    }
  };

  // 00: Symbol alone (if shapes exist)
  if (project.shapes.length > 0) {
    const symRes = await generateExportSvg(project, graph, { ...options, target: 'symbol' });
    await packFile(`00-${baseSlug}-symbole.${ext}`, symRes.svg, symRes.width, symRes.height);
  }

  // 01..N: Every Lockup variant
  const variants = resolveExportPackVariants(project);
  const usedNames = new Set<string>();
  for (let i = 0; i < variants.length; i++) {
    const v = variants[i];
    const idx = String(i + 1).padStart(2, '0');
    let vSlug = slugifyName(v.name, `variante-${idx}`);
    if (usedNames.has(vSlug)) vSlug = `${vSlug}-${idx}`;
    usedNames.add(vSlug);

    const res = await generateExportSvg(
      project,
      graph,
      { ...options, target: 'fullLogo' },
      v.config,
    );
    await packFile(`${idx}-${baseSlug}-${vSlug}.${ext}`, res.svg, res.width, res.height);
  }

  const zipBytes = buildZipArchive(entries);
  const copy = new Uint8Array(zipBytes.length);
  copy.set(zipBytes);
  return {
    blob: new Blob([copy.buffer], { type: 'application/zip' }),
    fileCount: entries.length,
  };
}

/** Rasterize an SVG string to PNG or JPEG Blob at target scale (capped cleanly at 4096px max edge) */
export async function rasterizeSvg(
  svg: string,
  width: number,
  height: number,
  format: 'png' | 'jpeg',
  scale: 1 | 2 | 4,
  jpegQuality = 0.94,
  fallbackBg = '#F1F1ED',
): Promise<Blob> {
  const maxEdge = 4096;
  let outW = Math.round(width * scale);
  let outH = Math.round(height * scale);
  if (Math.max(outW, outH) > maxEdge) {
    const k = maxEdge / Math.max(outW, outH);
    outW = Math.round(outW * k);
    outH = Math.round(outH * k);
  }

  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = (err) => reject(err);
      el.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');

    if (format === 'jpeg') {
      ctx.fillStyle = fallbackBg;
      ctx.fillRect(0, 0, outW, outH);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, outW, outH);

    const mime = format === 'png' ? 'image/png' : 'image/jpeg';
    const outBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, mime, format === 'jpeg' ? jpegQuality : undefined),
    );
    if (!outBlob) throw new Error('Failed to encode raster image');
    return outBlob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function triggerFileDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/** Generate compact inline SVG thumbnail for project cards & variant snapshots */
export function buildMiniatureSvg(project: ProjectDocument, graph: PlanarGraph): string {
  const paths = buildSymbolPaths(project, graph, true);
  const gridLines = graph.curves
    .slice(0, 48)
    .map((c) => `<path d="${curveToSvgPath(c)}" fill="none" stroke="currentColor" stroke-opacity="0.22" stroke-width="4" />`)
    .join('');
  const shapesXml = paths
    .map((p) => `<path d="${p.d}" fill="${p.fill}" fill-opacity="${roundN(p.opacity)}" fill-rule="evenodd" />`)
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000">${gridLines}${shapesXml}</svg>`;
}
