import { describe, expect, it } from 'vitest';
import type { ExportOptions, LockupPlacement, LockupRatioPreset } from '@/types/project';
import {
  createProjectDocument,
  duplicateProjectDocument,
  parseProjectJson,
  serializeProjectJson,
} from '@/storage/projectStore';
import { generateGridCurves } from './grids';
import { buildPlanarGraph } from './planarBuilder';
import { generateExportSvg, LOCKUP_RATIO_PRESETS } from './exportEngine';

const BASE_EXPORT_OPTS: ExportOptions = {
  target: 'symbol',
  format: 'svg',
  svgTextMode: 'editable',
  scale: 2,
  background: 'transparent',
  customBackground: '#F4F4F2',
  includeGridInSymbol: false,
  gridStrokeColor: '#8E8E93',
  jpegQuality: 0.94,
};

describe('BINKSY SHAPE - Export & Project Persistence Conformance', () => {
  it('exports valid Grid, Symbol, Portfolio Sheet, and Full Lockup SVGs without NaN', async () => {
    const proj = createProjectDocument('Atelier Solaris', 'sq-4x4', true);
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

  it('computes all 6 lockup ratio presets and 4 placements cleanly', async () => {
    const proj = createProjectDocument('Kinetik', 'emblem-shield', true);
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

  it('duplicates projects independently and round-trips .binksyshape.json cleanly', () => {
    const original = createProjectDocument('Blason Alpha', 'emblem-crest', true);
    const copy = duplicateProjectDocument(original, 'Copie');
    expect(copy.id).not.toBe(original.id);
    expect(copy.name).toBe('Blason Alpha (Copie)');
    expect(copy.shapes.length).toBe(original.shapes.length);

    // Mutating the clone must never mutate original
    copy.shapes.pop();
    expect(original.shapes.length).toBeGreaterThan(copy.shapes.length);

    // JSON round-trip
    const raw = serializeProjectJson(original);
    const imported = parseProjectJson(raw);
    expect(imported).not.toBeNull();
    expect(imported!.name).toBe('Blason Alpha');
    expect(imported!.grid.presetId).toBe('emblem-crest');
    expect(imported!.shapes.length).toBe(original.shapes.length);
  });
});
