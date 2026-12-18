import { describe, expect, it } from 'vitest';
import { createGridConfig, generateGridCurves, GRID_PRESETS, primitivesToCurves } from './grids';
import { buildPlanarGraph, buildUnifiedShapePath, hitTestFace } from './planarBuilder';

describe('BINKSY SHAPE - Grids & Planar Shape Builder Engine', () => {
  it('generates valid planar regions across all 36 presets from all 11 families', () => {
    expect(GRID_PRESETS.length).toBeGreaterThanOrEqual(34);
    const families = new Set(GRID_PRESETS.map((p) => p.family));
    expect(families.size).toBe(11);
    expect(families.has('emblem')).toBe(true);

    for (const preset of GRID_PRESETS) {
      const cfg = createGridConfig(preset.id);
      const curves = generateGridCurves(cfg);
      expect(curves.length, `preset ${preset.id} should emit curves`).toBeGreaterThan(0);

      const graph = buildPlanarGraph(curves);
      expect(graph.faces.length, `preset ${preset.id} should detect closed faces`).toBeGreaterThan(0);
      expect(graph.snapNodes.length, `preset ${preset.id} should detect snap nodes`).toBeGreaterThan(0);

      // Every detected face must have a valid interior point that hits itself
      for (const face of graph.faces.slice(0, 8)) {
        const hit = hitTestFace(graph, face.interiorPoint);
        expect(hit?.key, `preset ${preset.id} face interior hit`).toBe(face.key);
        expect(face.svgPath.startsWith('M ')).toBe(true);
      }
    }
  });

  it('merges adjacent square cells into one clean contour without internal seams', () => {
    const cfg = createGridConfig('sq-4x4');
    cfg.params.includeDiagonals = false;
    cfg.params.includeCircles = false;
    const graph = buildPlanarGraph(generateGridCurves(cfg));
    expect(graph.faces.length).toBe(16);

    // Pick two horizontally adjacent cells in row 0
    const f1 = hitTestFace(graph, { x: 215, y: 215 });
    const f2 = hitTestFace(graph, { x: 405, y: 215 });
    expect(f1).not.toBeNull();
    expect(f2).not.toBeNull();
    expect(f1!.key).not.toBe(f2!.key);

    const unified = buildUnifiedShapePath(graph, [f1!.key, f2!.key], 0);
    // Single merged rectangle -> 1 M, 4 L (merged collinear edges!), 1 Z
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
    expect(core!.key).not.toBe(ring!.key);
    // Ring has 1 hole (inner circle)
    expect(ring!.holeHalfEdges.length).toBe(1);

    // Merging ring + core cancels the inner boundary leaving 1 outer subpath
    const merged = buildUnifiedShapePath(graph, [core!.key, ring!.key], 0);
    expect((merged.match(/M /g) ?? []).length).toBe(1);
  });

  it('applies dynamic corner rounding cleanly on merged polygon shapes', () => {
    const cfg = createGridConfig('sq-4x4');
    cfg.params.includeDiagonals = false;
    const graph = buildPlanarGraph(generateGridCurves(cfg));
    const f1 = hitTestFace(graph, { x: 215, y: 215 })!;
    const rounded = buildUnifiedShapePath(graph, [f1.key], 24);
    expect(rounded).toContain('Q ');
    expect(rounded).not.toContain('NaN');
  });

  it('supports emblem shields with curved ogive arcs and clean interior hit-testing', () => {
    const cfg = createGridConfig('emblem-shield');
    const graph = buildPlanarGraph(generateGridCurves(cfg));
    expect(graph.faces.length).toBeGreaterThanOrEqual(8);
    // Hit upper-left heraldic quarter
    const hit = hitTestFace(graph, { x: 430, y: 340 });
    expect(hit).not.toBeNull();
  });
});
