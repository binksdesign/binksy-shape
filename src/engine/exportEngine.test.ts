import { describe, expect, it } from 'vitest';
import type { ExportOptions, LockupPlacement, LockupRatioPreset } from '@/types/project';
import {
  createProjectDocument,
  duplicateProjectDocument,
  normalizeProjectDocument,
  parseProjectJson,
  serializeProjectJson,
} from '@/storage/projectStore';
import { generateGridCurves } from './grids';
import {
  buildAdjustedRatiosPatch,
  buildAssemblyPresetPatch,
  LOCKUP_ASSEMBLY_PRESET_ORDER,
  LOCKUP_ASSEMBLY_PRESETS,
} from './lockupPresets';
import { applyPerspectivePreset, isPerspectiveActive, PERSPECTIVE_PRESETS } from './perspective';
import { buildPlanarGraph } from './planarBuilder';
import {
  buildLockupPackZip,
  buildSymbolGeometry,
  buildSymbolPaths,
  computeLockupLayout,
  generateExportSvg,
  LOCKUP_RATIO_PRESETS,
} from './exportEngine';

const BASE_EXPORT_OPTS: ExportOptions = {
  target: 'symbol',
  format: 'svg',
  svgTextMode: 'editable',
  scale: 2,
  background: 'transparent',
  customBackground: '#F1F1ED',
  includeGridInSymbol: false,
  gridStrokeColor: '#8E8E93',
  jpegQuality: 0.94,
};

describe('BINKSY SHAPE - Export, Perspective & Project Persistence Conformance', () => {
  it('exports valid Grid, Symbol, Portfolio Sheet, and Full Lockup SVGs without NaN', async () => {
    const proj = createProjectDocument('Atelier Solaris', 'sq-pure-4', true);
    const graph = buildPlanarGraph(generateGridCurves(proj.grid));
    expect(proj.shapes.length).toBeGreaterThan(0);

    for (const target of ['grid', 'symbol', 'fullLogo', 'portfolio'] as const) {
      const res = await generateExportSvg(proj, graph, {
        ...BASE_EXPORT_OPTS,
        target,
        background: target === 'portfolio' ? 'light' : 'transparent',
      });
      expect(res.svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
      expect(res.svg.endsWith('</svg>')).toBe(true);
      expect(res.svg).not.toContain('NaN');
      expect(res.svg).not.toContain('undefined');
      expect(res.width).toBeGreaterThan(0);
      expect(res.height).toBeGreaterThan(0);
    }
  });

  it('warps vector symbol paths cleanly across all perspective presets & exports', async () => {
    const proj = createProjectDocument('Persp Test', 'circ-square-matrix', true);
    proj.globalCornerRadius = 12;
    const graph = buildPlanarGraph(generateGridCurves(proj.grid));
    const flatPaths = buildSymbolPaths(proj, graph, false);
    expect(flatPaths.length).toBeGreaterThan(0);

    for (const preset of PERSPECTIVE_PRESETS) {
      if (preset.id === 'flat') continue;
      proj.perspective = applyPerspectivePreset(preset.id);
      expect(isPerspectiveActive(proj.perspective)).toBe(true);

      const warpedPaths = buildSymbolPaths(proj, graph, true);
      expect(warpedPaths.length).toBe(flatPaths.length);
      expect(warpedPaths[0].d).not.toBe(flatPaths[0].d);
      expect(warpedPaths[0].d).not.toContain('NaN');

      const svgRes = await generateExportSvg(proj, graph, {
        ...BASE_EXPORT_OPTS,
        target: 'symbol',
      });
      expect(svgRes.svg).not.toContain('NaN');
      expect(svgRes.width).toBeGreaterThan(10);
      expect(svgRes.height).toBeGreaterThan(10);
    }
  });

  it('computes all 6 lockup ratio presets and 4 placements cleanly', async () => {
    const proj = createProjectDocument('Kinetik', 'emblem-shield-ogive', true);
    const graph = buildPlanarGraph(generateGridCurves(proj.grid));
    const ratios: LockupRatioPreset[] = ['1:1', '1:1.618', '3:2', '2:1', '4:3', '16:9'];
    const placements: LockupPlacement[] = ['right', 'left', 'bottom', 'top'];

    for (const ratioPreset of ratios) {
      for (const placement of placements) {
        proj.lockup.ratioPreset = ratioPreset;
        proj.lockup.placement = placement;
        const res = await generateExportSvg(proj, graph, {
          ...BASE_EXPORT_OPTS,
          target: 'fullLogo',
          background: 'light',
        });
        expect(res.width).toBe(LOCKUP_RATIO_PRESETS[ratioPreset].width);
        expect(res.height).toBe(LOCKUP_RATIO_PRESETS[ratioPreset].height);
        expect(res.svg).toContain('KINETIK');
        expect(res.svg).not.toContain('NaN');
      }
    }
  });

  it('duplicates projects independently, migrates legacy presets, and round-trips .binksyshape.json cleanly', () => {
    const original = createProjectDocument('Blason Alpha', 'pack-shield-05', true);
    original.perspective = applyPerspectivePreset('wallLeft');
    const copy = duplicateProjectDocument(original, 'Copie');
    expect(copy.id).not.toBe(original.id);
    expect(copy.name).toBe('Blason Alpha (Copie)');
    expect(copy.shapes.length).toBe(original.shapes.length);
    expect(copy.perspective.preset).toBe('wallLeft');

    copy.shapes.pop();
    expect(original.shapes.length).toBeGreaterThan(copy.shapes.length);

    const raw = serializeProjectJson(original);
    const imported = parseProjectJson(raw);
    expect(imported).not.toBeNull();
    expect(imported!.name).toBe('Blason Alpha');
    expect(imported!.grid.presetId).toBe('pack-shield-05');
    expect(imported!.perspective.preset).toBe('wallLeft');

    // Legacy saved project migration (old preset ID & no perspective field)
    const legacy = normalizeProjectDocument({
      name: 'Ancien Projet',
      grid: { family: 'square', presetId: 'sq-4x4', params: original.grid.params },
    });
    expect(legacy.grid.presetId).toBe('sq-pure-4');
    expect(legacy.perspective.enabled).toBe(false);
    expect(legacy.lockupVariants).toEqual([]);
  });

  it('supports multiline brand name & baseline, baselineGap spacing, and valid multi-variant ZIP export', async () => {
    const proj = createProjectDocument('Binksy Studio', 'sq-pure-4', true);
    const graph = buildPlanarGraph(generateGridCurves(proj.grid));

    proj.lockup.brandName.text = 'BINKSY\nSHAPE';
    proj.lockup.baseline.text = 'LOGO GRIDS\nPARIS';
    proj.lockup.showBaseline = true;
    proj.lockup.baselineGap = 24;

    const layoutA = computeLockupLayout(proj);
    expect(layoutA.nameLines).toEqual(['BINKSY', 'SHAPE']);
    expect(layoutA.baselineLines).toEqual(['LOGO GRIDS', 'PARIS']);
    // Baseline sits strictly below the 2nd line of brand name + baselineGap
    expect(layoutA.baselineY).toBeGreaterThan(layoutA.nameY + layoutA.nameLineHeight + 20);

    // Increasing baselineGap shifts baselineY cleanly downward
    proj.lockup.baselineGap = 64;
    const layoutB = computeLockupLayout(proj);
    expect(layoutB.baselineY - layoutA.baselineY).toBeGreaterThan(15);

    const svgRes = await generateExportSvg(proj, graph, {
      ...BASE_EXPORT_OPTS,
      target: 'fullLogo',
      background: 'light',
    });
    expect(svgRes.svg).toContain('<tspan');
    expect(svgRes.svg).toContain('BINKSY');
    expect(svgRes.svg).toContain('SHAPE');
    expect(svgRes.svg).toContain('LOGO GRIDS');
    expect(svgRes.svg).toContain('PARIS');

    // Add multiple lockup variants and pack them into a real ZIP archive
    proj.lockupVariants = [
      {
        id: 'v-right',
        name: 'Horizontal (Droite)',
        createdAt: new Date().toISOString(),
        config: { ...JSON.parse(JSON.stringify(proj.lockup)), placement: 'right', ratioPreset: '16:9' },
      },
      {
        id: 'v-bottom',
        name: 'Empilé (Dessous)',
        createdAt: new Date().toISOString(),
        config: { ...JSON.parse(JSON.stringify(proj.lockup)), placement: 'bottom', ratioPreset: '1:1' },
      },
    ];

    const pack = await buildLockupPackZip(proj, graph, {
      ...BASE_EXPORT_OPTS,
      target: 'lockupPack',
      format: 'svg',
    });
    // 1 symbol + 2 lockup variants = 3 files
    expect(pack.fileCount).toBe(3);
    const bytes = new Uint8Array(await pack.blob.arrayBuffer());
    // PK\x03\x04 local file header magic
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);
    expect(bytes[2]).toBe(0x03);
    expect(bytes[3]).toBe(0x04);
    // Archive contains filenames for symbol + both variants
    const textPreview = new TextDecoder('latin1').decode(bytes);
    expect(textPreview).toContain('00-binksy-studio-symbole.svg');
    expect(textPreview).toContain('01-binksy-studio-horizontal-droite.svg');
    expect(textPreview).toContain('02-binksy-studio-empile-dessous.svg');
  });

  it('applies fine symbolOffsetX/Y and baselineOffsetX/Y (for optical calibration & arrow nudging) accurately in layout and SVG export', async () => {
    const proj = createProjectDocument('Optical Check', 'sq-pure-4', true);
    const graph = buildPlanarGraph(generateGridCurves(proj.grid));
    const { bbox } = buildSymbolGeometry(proj, graph, true);

    const baseLayout = computeLockupLayout(proj, undefined, bbox);
    proj.lockup.symbolOffsetX = -14;
    proj.lockup.symbolOffsetY = 9;
    proj.lockup.baselineOffsetX = 3;
    proj.lockup.baselineOffsetY = -2;

    const nudgedLayout = computeLockupLayout(proj, undefined, bbox);
    expect(nudgedLayout.symbolX).toBeCloseTo(baseLayout.symbolX - 14, 2);
    expect(nudgedLayout.symbolY).toBeCloseTo(baseLayout.symbolY + 9, 2);
    expect(nudgedLayout.baselineX).toBeCloseTo(baseLayout.baselineX + 3, 2);
    expect(nudgedLayout.baselineY).toBeCloseTo(baseLayout.baselineY - 2, 2);

    const svgRes = await generateExportSvg(proj, graph, {
      ...BASE_EXPORT_OPTS,
      target: 'fullLogo',
      background: 'light',
    });
    expect(svgRes.svg).toContain(`x="${nudgedLayout.baselineX}"`);
    expect(svgRes.svg).not.toContain('NaN');
  });

  it('applies professional horizontal, stacked & centered assembly presets by default and strictly preserves ratios on resize', async () => {
    const proj = createProjectDocument('SOLARIS', 'sq-pure-4', true);
    const graph = buildPlanarGraph(generateGridCurves(proj.grid));

    // Default project starts with horizontal preset & proportional ratios active
    expect(proj.lockup.assemblyPreset).toBe('horizontal');
    expect(proj.lockup.ratios?.enabled).toBe(true);
    expect(proj.lockup.ratios?.iconToTextWidth).toBe(LOCKUP_ASSEMBLY_PRESETS.horizontal.iconToTextWidth);
    expect(proj.lockup.ratios?.iconToCapHeight).toBe(LOCKUP_ASSEMBLY_PRESETS.horizontal.iconToCapHeight);
    expect(proj.lockup.ratios?.gapToIconHeight).toBe(LOCKUP_ASSEMBLY_PRESETS.horizontal.gapToIconHeight);

    const frameRatios: LockupRatioPreset[] = ['1:1', '1:1.618', '3:2', '2:1', '4:3', '16:9'];
    const scales = [0.5, 0.85, 1.0, 1.3];

    for (const presetId of LOCKUP_ASSEMBLY_PRESET_ORDER) {
      const def = LOCKUP_ASSEMBLY_PRESETS[presetId];
      proj.lockup = { ...proj.lockup, ...buildAssemblyPresetPatch(presetId) };
      const refLayout = computeLockupLayout(proj);

      // Gap proportion matches preset strictly
      expect(refLayout.measuredRatios.gapToIconHeight).toBeCloseTo(def.gapToIconHeight, 2);
      // Cap-height and icon/text width ratios sit tightly around professional preset targets
      expect(refLayout.measuredRatios.iconToCapHeight).toBeCloseTo(def.iconToCapHeight, 1);
      expect(refLayout.measuredRatios.iconToTextWidth).toBeCloseTo(def.iconToTextWidth, 1);

      // Strict ratio invariance across global scale resizes
      for (const sc of scales) {
        proj.lockup.symbolScale = sc;
        const resized = computeLockupLayout(proj);
        expect(resized.measuredRatios.iconToTextWidth).toBeCloseTo(refLayout.measuredRatios.iconToTextWidth, 3);
        expect(resized.measuredRatios.iconToCapHeight).toBeCloseTo(refLayout.measuredRatios.iconToCapHeight, 3);
        expect(resized.measuredRatios.gapToIconHeight).toBeCloseTo(refLayout.measuredRatios.gapToIconHeight, 3);
        expect(resized.effectiveNameFontSize / resized.symbolHeight).toBeCloseTo(
          refLayout.effectiveNameFontSize / refLayout.symbolHeight,
          3,
        );
      }

      // Strict ratio invariance across all frame aspect ratios (no clipping at scale=1)
      proj.lockup.symbolScale = 1;
      for (const frameRatio of frameRatios) {
        proj.lockup.ratioPreset = frameRatio;
        const framed = computeLockupLayout(proj);
        expect(framed.measuredRatios.iconToTextWidth).toBeCloseTo(refLayout.measuredRatios.iconToTextWidth, 3);
        expect(framed.measuredRatios.iconToCapHeight).toBeCloseTo(refLayout.measuredRatios.iconToCapHeight, 3);
        expect(framed.measuredRatios.gapToIconHeight).toBeCloseTo(refLayout.measuredRatios.gapToIconHeight, 3);
        expect(framed.lockupBounds.x).toBeGreaterThanOrEqual(20);
        expect(framed.lockupBounds.y).toBeGreaterThanOrEqual(20);
        expect(framed.lockupBounds.x + framed.lockupBounds.width).toBeLessThanOrEqual(framed.frameW - 20);
        expect(framed.lockupBounds.y + framed.lockupBounds.height).toBeLessThanOrEqual(framed.frameH - 20);
      }

      // Exported SVG uses exact computed proportional font sizes without NaN
      const svgRes = await generateExportSvg(proj, graph, {
        ...BASE_EXPORT_OPTS,
        target: 'fullLogo',
        background: 'light',
      });
      expect(svgRes.svg).not.toContain('NaN');
      expect(svgRes.svg).toContain('SOLARIS');
    }
  });

  it('allows direct adjustment of each ratio independently, handles non-square symbols & extreme brand lengths, and persists in JSON', () => {
    const proj = createProjectDocument('SOLARIS', 'sq-pure-4', true);
    const wideBBox = { minX: 100, minY: 250, maxX: 900, maxY: 750, width: 800, height: 500 }; // aspect 1.6

    // 1. Direct adjustment of iconToCapHeight
    proj.lockup.ratios = buildAdjustedRatiosPatch(proj.lockup, 1.6, 'iconToCapHeight', 2.0);
    const capLayout = computeLockupLayout(proj, undefined, wideBBox);
    expect(capLayout.measuredRatios.iconToCapHeight).toBeCloseTo(2.0, 2);
    expect(capLayout.symbolWidth / capLayout.symbolHeight).toBeCloseTo(1.6, 2);

    // 2. Direct adjustment of iconToTextWidth
    proj.lockup.ratios = buildAdjustedRatiosPatch(proj.lockup, 1.6, 'iconToTextWidth', 0.55);
    const widthLayout = computeLockupLayout(proj, undefined, wideBBox);
    expect(widthLayout.measuredRatios.iconToTextWidth).toBeCloseTo(0.55, 2);

    // 3. Direct adjustment of gapToIconHeight (independent)
    proj.lockup.ratios = buildAdjustedRatiosPatch(proj.lockup, 1.6, 'gapToIconHeight', 0.44);
    const gapLayout = computeLockupLayout(proj, undefined, wideBBox);
    expect(gapLayout.measuredRatios.gapToIconHeight).toBeCloseTo(0.44, 2);
    expect(gapLayout.textAnchorX - (gapLayout.symbolX + gapLayout.symbolWidth)).toBeCloseTo(
      gapLayout.symbolHeight * 0.44,
      1,
    );

    // 4. Short & long brand names stay balanced inside frame across all presets
    for (const label of ['AI', 'ATELIER SOLARIS INTERNATIONAL']) {
      proj.lockup.brandName.text = label;
      for (const presetId of LOCKUP_ASSEMBLY_PRESET_ORDER) {
        proj.lockup = { ...proj.lockup, ...buildAssemblyPresetPatch(presetId) };
        const layout = computeLockupLayout(proj, undefined, wideBBox);
        expect(layout.lockupBounds.x).toBeGreaterThanOrEqual(20);
        expect(layout.lockupBounds.y).toBeGreaterThanOrEqual(20);
        expect(layout.lockupBounds.x + layout.lockupBounds.width).toBeLessThanOrEqual(layout.frameW - 20);
        expect(layout.lockupBounds.y + layout.lockupBounds.height).toBeLessThanOrEqual(layout.frameH - 20);
      }
    }

    // 5. JSON round-trip preserves assemblyPreset and custom ratios
    proj.lockup = {
      ...proj.lockup,
      ...buildAssemblyPresetPatch('centered'),
      ratios: {
        enabled: true,
        iconToTextWidth: 0.58,
        iconToCapHeight: 2.8,
        gapToIconHeight: 0.42,
        priority: 'capHeight',
      },
    };
    const roundTrip = parseProjectJson(serializeProjectJson(proj));
    expect(roundTrip).not.toBeNull();
    expect(roundTrip!.lockup.assemblyPreset).toBe('centered');
    expect(roundTrip!.lockup.ratios?.iconToCapHeight).toBe(2.8);
    expect(roundTrip!.lockup.ratios?.gapToIconHeight).toBe(0.42);
  });
});
