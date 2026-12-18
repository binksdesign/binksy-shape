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
import { applyPerspectivePreset, isPerspectiveActive, PERSPECTIVE_PRESETS } from './perspective';
import { buildPlanarGraph } from './planarBuilder';
import {
  buildLockupPackZip,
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
    const original = createProjectDocument('Blason Alpha', 'shield-tri-circle', true);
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
    expect(imported!.grid.presetId).toBe('shield-tri-circle');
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

    const baseLayout = computeLockupLayout(proj);
    proj.lockup.symbolOffsetX = -14;
    proj.lockup.symbolOffsetY = 9;
    proj.lockup.baselineOffsetX = 3;
    proj.lockup.baselineOffsetY = -2;

    const nudgedLayout = computeLockupLayout(proj);
    expect(nudgedLayout.symbolX).toBe(baseLayout.symbolX - 14);
    expect(nudgedLayout.symbolY).toBe(baseLayout.symbolY + 9);
    expect(nudgedLayout.baselineX).toBe(baseLayout.baselineX + 3);
    expect(nudgedLayout.baselineY).toBe(baseLayout.baselineY - 2);

    const svgRes = await generateExportSvg(proj, graph, {
      ...BASE_EXPORT_OPTS,
      target: 'fullLogo',
      background: 'light',
    });
    expect(svgRes.svg).toContain(`x="${nudgedLayout.baselineX}"`);
    expect(svgRes.svg).not.toContain('NaN');
  });
});
