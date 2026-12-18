import type { ExportOptions, LockupRatioPreset, ProjectDocument } from '@/types/project';
import { ARTBOARD_SIZE, roundN } from './geometry';
import { loadOpentypeFont, textToSvgOutlinePath } from './googleFonts';
import {
  buildPerspectiveHomography,
  isPerspectiveActive,
  warpSvgPathWithHomography,
  type BBox2D,
} from './perspective';
import { buildUnifiedShapePath, curveToSvgPath, type PlanarGraph } from './planarBuilder';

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
  baselineX: number;
  baselineY: number;
  svgTextAnchor: 'start' | 'middle' | 'end';
  align: 'start' | 'center' | 'end';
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

export function computeLockupLayout(project: ProjectDocument): ComputedLockupLayout {
  const { lockup } = project;
  const ratio = LOCKUP_RATIO_PRESETS[lockup.ratioPreset] ?? LOCKUP_RATIO_PRESETS['1:1.618'];
  const frameW = ratio.width;
  const frameH = ratio.height;
  const baseUnit = Math.min(frameW, frameH);
  const symbolSize = Math.round(baseUnit * 0.34 * lockup.symbolScale);
  const gap = lockup.gap;
  const hasBaseline = lockup.showBaseline && lockup.baseline.text.trim().length > 0;
  const nameSize = lockup.brandName.fontSize;
  const baseSize = lockup.baseline.fontSize;
  const estimatedNameWidth = Math.max(
    120,
    lockup.brandName.text.length * nameSize * 0.62 +
      Math.max(0, lockup.brandName.text.length - 1) * lockup.brandName.letterSpacing,
  );
  const textBlockH = hasBaseline ? nameSize + lockup.baselineGap + baseSize : nameSize;

  let symbolX = frameW / 2 - symbolSize / 2;
  let symbolY = frameH / 2 - symbolSize / 2;
  let textAnchorX = frameW / 2;
  let nameY = frameH / 2;
  let svgTextAnchor: 'start' | 'middle' | 'end' = 'middle';
  let align: 'start' | 'center' | 'end' = 'center';

  if (lockup.placement === 'right') {
    const totalW = symbolSize + gap + estimatedNameWidth;
    const startX = (frameW - totalW) / 2;
    symbolX = startX;
    symbolY = frameH / 2 - symbolSize / 2;
    textAnchorX = startX + symbolSize + gap;
    nameY = frameH / 2 - textBlockH / 2 + nameSize * 0.82;
    svgTextAnchor = 'start';
    align = 'start';
  } else if (lockup.placement === 'left') {
    const totalW = symbolSize + gap + estimatedNameWidth;
    const startX = (frameW - totalW) / 2;
    symbolX = startX + estimatedNameWidth + gap;
    symbolY = frameH / 2 - symbolSize / 2;
    textAnchorX = startX + estimatedNameWidth;
    nameY = frameH / 2 - textBlockH / 2 + nameSize * 0.82;
    svgTextAnchor = 'end';
    align = 'end';
  } else if (lockup.placement === 'bottom') {
    const totalH = symbolSize + gap + textBlockH;
    const startY = (frameH - totalH) / 2;
    symbolX = frameW / 2 - symbolSize / 2;
    symbolY = startY;
    textAnchorX = frameW / 2;
    nameY = startY + symbolSize + gap + nameSize * 0.85;
    svgTextAnchor = 'middle';
    align = 'center';
  } else {
    const totalH = symbolSize + gap + textBlockH;
    const startY = (frameH - totalH) / 2;
    textAnchorX = frameW / 2;
    nameY = startY + nameSize * 0.85;
    symbolX = frameW / 2 - symbolSize / 2;
    symbolY = startY + textBlockH + gap;
    svgTextAnchor = 'middle';
    align = 'center';
  }

  const finalTextX = textAnchorX + lockup.textOffsetX;
  const finalNameY = nameY + lockup.textOffsetY;
  const baselineX = finalTextX + lockup.baselineOffsetX;
  const baselineY = finalNameY + lockup.baselineGap + baseSize + lockup.baselineOffsetY;

  return {
    frameW,
    frameH,
    symbolX: roundN(symbolX),
    symbolY: roundN(symbolY),
    symbolSize: roundN(symbolSize),
    textAnchorX: roundN(finalTextX),
    nameY: roundN(finalNameY),
    baselineX: roundN(baselineX),
    baselineY: roundN(baselineY),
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

/** Generate a clean, Illustrator-ready SVG string for any export target */
export async function generateExportSvg(
  project: ProjectDocument,
  graph: PlanarGraph,
  options: ExportOptions,
): Promise<{ svg: string; width: number; height: number; outlinedFallback?: boolean }> {
  const bgColor = resolveBgColor(options, project.lockup.backgroundColor);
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

  // 4. FULL LOCKUP (SYMBOL + BRAND NAME + BASELINE)
  const layout = computeLockupLayout(project);
  const { lockup } = project;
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

  const nameDisplay = lockup.brandName.uppercase
    ? lockup.brandName.text.toUpperCase()
    : lockup.brandName.text;
  const baseDisplay = lockup.baseline.uppercase
    ? lockup.baseline.text.toUpperCase()
    : lockup.baseline.text;
  const showBase = lockup.showBaseline && baseDisplay.trim().length > 0;

  let textXml = '';
  let defsXml = '';
  let outlinedFallback = false;

  if (options.svgTextMode === 'outlines') {
    const nameFont = await loadOpentypeFont(lockup.brandName.fontFamily, lockup.brandName.fontWeight);
    const baseFont = showBase
      ? await loadOpentypeFont(lockup.baseline.fontFamily, lockup.baseline.fontWeight)
      : null;

    if (nameFont) {
      const nameOutline = textToSvgOutlinePath(
        nameFont,
        nameDisplay,
        lockup.brandName.fontSize,
        lockup.brandName.letterSpacing,
        layout.textAnchorX,
        layout.nameY,
        layout.align,
      );
      textXml += `    <path id="brand-name-outlines" d="${nameOutline.d}" fill="${lockup.brandName.color}" />\n`;
    } else {
      outlinedFallback = true;
      textXml += `    <text x="${layout.textAnchorX}" y="${layout.nameY}" text-anchor="${layout.svgTextAnchor}" font-family="'${escapeXml(lockup.brandName.fontFamily)}', sans-serif" font-weight="${lockup.brandName.fontWeight}" font-size="${lockup.brandName.fontSize}" letter-spacing="${lockup.brandName.letterSpacing}" fill="${lockup.brandName.color}">${escapeXml(nameDisplay)}</text>\n`;
    }

    if (showBase) {
      if (baseFont) {
        const baseOutline = textToSvgOutlinePath(
          baseFont,
          baseDisplay,
          lockup.baseline.fontSize,
          lockup.baseline.letterSpacing,
          layout.baselineX,
          layout.baselineY,
          layout.align,
        );
        textXml += `    <path id="baseline-outlines" d="${baseOutline.d}" fill="${lockup.baseline.color}" />\n`;
      } else {
        outlinedFallback = true;
        textXml += `    <text x="${layout.baselineX}" y="${layout.baselineY}" text-anchor="${layout.svgTextAnchor}" font-family="'${escapeXml(lockup.baseline.fontFamily)}', sans-serif" font-weight="${lockup.baseline.fontWeight}" font-size="${lockup.baseline.fontSize}" letter-spacing="${lockup.baseline.letterSpacing}" fill="${lockup.baseline.color}">${escapeXml(baseDisplay)}</text>\n`;
      }
    }
  } else {
    const families = new Set<string>([
      `${encodeURIComponent(lockup.brandName.fontFamily).replace(/%20/g, '+')}:wght@${lockup.brandName.fontWeight}`,
    ]);
    if (showBase) {
      families.add(
        `${encodeURIComponent(lockup.baseline.fontFamily).replace(/%20/g, '+')}:wght@${lockup.baseline.fontWeight}`,
      );
    }
    const importUrl = `https://fonts.googleapis.com/css2?${Array.from(families)
      .map((f) => `family=${f}`)
      .join('&')}&amp;display=swap`;
    defsXml = `  <defs>\n    <style>@import url('${importUrl}');</style>\n  </defs>\n`;

    textXml += `    <text x="${layout.textAnchorX}" y="${layout.nameY}" text-anchor="${layout.svgTextAnchor}" font-family="'${escapeXml(lockup.brandName.fontFamily)}', sans-serif" font-weight="${lockup.brandName.fontWeight}" font-size="${lockup.brandName.fontSize}" letter-spacing="${lockup.brandName.letterSpacing}" fill="${lockup.brandName.color}">${escapeXml(nameDisplay)}</text>\n`;
    if (showBase) {
      textXml += `    <text x="${layout.baselineX}" y="${layout.baselineY}" text-anchor="${layout.svgTextAnchor}" font-family="'${escapeXml(lockup.baseline.fontFamily)}', sans-serif" font-weight="${lockup.baseline.fontWeight}" font-size="${lockup.baseline.fontSize}" letter-spacing="${lockup.baseline.letterSpacing}" fill="${lockup.baseline.color}">${escapeXml(baseDisplay)}</text>\n`;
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
