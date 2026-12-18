import { describe, expect, it } from 'vitest';
import {
  createGridConfig,
  generateGridCurves,
  getActiveGridParams,
  GRID_PRESETS,
  primitivesToCurves,
} from './grids';
import { buildPlanarGraph, buildUnifiedShapePath, hitTestFace } from './planarBuilder';

describe('BINKSY SHAPE - Grids & Planar Shape Builder Engine', () => {
  it('generates valid planar regions across all 50 presets from all 11 families', () => {
    expect(GRID_PRESETS.length).toBeGreaterThanOrEqual(48);
    const families = new Set(GRID_PRESETS.map((p) => p.family));
    expect(families.size).toBe(11);
    expect(families.has('emblem')).toBe(true);
    expect(families.has('pin')).toBe(true);
    expect(families.has('diamond')).toBe(true);
    expect(families.has('star')).toBe(true);

    for (const preset of GRID_PRESETS) {
      const cfg = createGridConfig(preset.id);
      const curves = generateGridCurves(cfg);
      expect(curves.length, `preset ${preset.id} should emit curves`).toBeGreaterThan(0);

      const graph = buildPlanarGraph(curves);
      expect(graph.faces.length, `preset ${preset.id} should detect closed faces`).toBeGreaterThan(0);
      expect(graph.snapNodes.length, `preset ${preset.id} should detect snap nodes`).toBeGreaterThan(0);

      for (const face of graph.faces.slice(0, 6)) {
        const hit = hitTestFace(graph, face.interiorPoint);
        expect(hit?.key, `preset ${preset.id} face interior hit`).toBe(face.key);
        expect(face.svgPath.startsWith('M ')).toBe(true);
      }
    }
  });

  it('truthfully reports active grid params and greys out inactive ones on every preset', () => {
    for (const preset of GRID_PRESETS) {
      const baseCfg = createGridConfig(preset.id);
      // Enable optional circles when testing circlesCount so conditional activation is exercised
      if (preset.supportedParams.includes('includeCircles')) {
        baseCfg.params.includeCircles = true;
      }
      const baseSig = JSON.stringify(generateGridCurves(baseCfg));
      const active = getActiveGridParams(baseCfg);

      for (const paramKey of active) {
        const mutated = createGridConfig(preset.id);
        if (preset.supportedParams.includes('includeCircles')) {
          mutated.params.includeCircles = true;
        }
        if (paramKey === 'density') mutated.params.density = baseCfg.params.density === 4 ? 6 : 4;
        else if (paramKey === 'circlesCount') mutated.params.circlesCount = baseCfg.params.circlesCount === 3 ? 5 : 3;
        else if (paramKey === 'angle') mutated.params.angle = baseCfg.params.angle === 30 ? 45 : 30;
        else if (paramKey === 'aspectRatio') mutated.params.aspectRatio = baseCfg.params.aspectRatio > 0.85 ? 0.7 : 0.98;
        else if (paramKey === 'rotation') mutated.params.rotation = 30;
        else if (paramKey === 'scale') mutated.params.scale = 0.8;
        else if (paramKey === 'includeDiagonals') mutated.params.includeDiagonals = !baseCfg.params.includeDiagonals;
        else if (paramKey === 'includeCircles') mutated.params.includeCircles = !baseCfg.params.includeCircles;
        else if (paramKey === 'includeCenterAxes') mutated.params.includeCenterAxes = !baseCfg.params.includeCenterAxes;
        else continue;

        const nextSig = JSON.stringify(generateGridCurves(mutated));
        expect(
          nextSig,
          `Preset ${preset.id} declares '${paramKey}' supported so changing it must alter grid curves`,
        ).not.toBe(baseSig);
      }

      // Check conditional greying: if circles are optional and OFF, circlesCount must be disabled
      if (
        preset.supportedParams.includes('includeCircles') &&
        preset.supportedParams.includes('circlesCount')
      ) {
        const offCfg = createGridConfig(preset.id);
        offCfg.params.includeCircles = false;
        expect(getActiveGridParams(offCfg).has('circlesCount')).toBe(false);
      }
    }
  });

  it('merges adjacent pure square cells into one clean contour without internal seams', () => {
    const cfg = createGridConfig('sq-pure-4');
    const graph = buildPlanarGraph(generateGridCurves(cfg));
    expect(graph.faces.length).toBe(16);

    const f1 = hitTestFace(graph, { x: 215, y: 215 });
    const f2 = hitTestFace(graph, { x: 405, y: 215 });
    expect(f1).not.toBeNull();
    expect(f2).not.toBeNull();
    expect(f1!.key).not.toBe(f2!.key);

    const unified = buildUnifiedShapePath(graph, [f1!.key, f2!.key], 0);
    const mCount = (unified.match(/M /g) ?? []).length;
    const lCount = (unified.match(/L /g) ?? []).length;
    expect(mCount).toBe(1);
    expect(lCount).toBe(4);
  });

  it('supports concentric circles as hollow rings and merges ring + core cleanly', () => {
    const curves = primitivesToCurves([
      { id: 'c1', kind: 'circle', cx: 500, cy: 500, r: 220 },
      { id: 'c2', kind: 'circle', cx: 500, cy: 500, r: 110 },
    ]);
    const graph = buildPlanarGraph(curves);
    expect(graph.faces.length).toBe(2);

    const core = hitTestFace(graph, { x: 500, y: 500 });
    const ring = hitTestFace(graph, { x: 660, y: 500 });
    expect(core).not.toBeNull();
    expect(ring).not.toBeNull();
    expect(ring!.holeHalfEdges.length).toBe(1);

    const merged = buildUnifiedShapePath(graph, [core!.key, ring!.key], 0);
    expect((merged.match(/M /g) ?? []).length).toBe(1);
  });

  it('applies dynamic corner rounding cleanly on merged polygon shapes', () => {
    const cfg = createGridConfig('sq-pure-4');
    const graph = buildPlanarGraph(generateGridCurves(cfg));
    const f1 = hitTestFace(graph, { x: 215, y: 215 })!;
    const rounded = buildUnifiedShapePath(graph, [f1.key], 24);
    expect(rounded).toContain('Q ');
    expect(rounded).not.toContain('NaN');
  });

  it('supports new emblem shield styles (chevron, tri-circle, orbits, ogive)', () => {
    for (const id of [
      'shield-angular-chevron',
      'shield-tri-circle',
      'shield-orbit-wings',
      'emblem-shield-ogive',
    ]) {
      const cfg = createGridConfig(id);
      const graph = buildPlanarGraph(generateGridCurves(cfg));
      expect(graph.faces.length, `emblem ${id}`).toBeGreaterThanOrEqual(8);
    }
  });
});
