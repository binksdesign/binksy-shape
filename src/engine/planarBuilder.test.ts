import { describe, expect, it } from 'vitest';
import {
  createGridConfig,
  generateGridCurves,
  getActiveGridParams,
  GRID_PRESETS,
  primitivesToCurves,
} from './grids';
import {
  buildPlanarGraph,
  buildUnifiedShapePath,
  deduplicateAndMergeCurves,
  hitTestFace,
  mergeFacesSeamless,
  paintFacesPerCell,
} from './planarBuilder';

describe('BINKSY SHAPE - Grids & Planar Shape Builder Engine', () => {
  it('generates valid planar regions across all 146 presets (131 pack grids + 15 essentials) from all 10 families', () => {
    expect(GRID_PRESETS.length).toBe(146);
    const families = new Set(GRID_PRESETS.map((p) => p.family));
    expect(families.size).toBe(10);
    expect(families.has('emblem')).toBe(true);
    expect(families.has('pin')).toBe(true);
    expect(families.has('diamond')).toBe(true);
    expect(families.has('star')).toBe(true);
    expect(GRID_PRESETS.filter((p) => p.id.startsWith('pack-')).length).toBe(131);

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

  it('supports emblem shield pack styles (faceted, tri-circle, orbits) and legacy aliases', () => {
    for (const id of [
      'pack-shield-01',
      'pack-shield-05',
      'pack-shield-13',
      'shield-angular-chevron',
      'shield-tri-circle',
    ]) {
      const cfg = createGridConfig(id);
      const graph = buildPlanarGraph(generateGridCurves(cfg));
      expect(graph.faces.length, `emblem ${id}`).toBeGreaterThanOrEqual(8);
    }
  });

  it('paints individual grid cells without recoloring the whole merged block, while coalescing same-color neighbors', () => {
    const cfg = createGridConfig('sq-pure-4');
    const graph = buildPlanarGraph(generateGridCurves(cfg));
    const c1 = hitTestFace(graph, { x: 215, y: 215 })!;
    const c2 = hitTestFace(graph, { x: 405, y: 215 })!;
    const c3 = hitTestFace(graph, { x: 595, y: 215 })!;
    const c4 = hitTestFace(graph, { x: 785, y: 215 })!;

    let seq = 0;
    const nextId = () => `s-${++seq}`;

    // Build a 3-cell merged orange block [c1, c2, c3]
    let shapes = mergeFacesSeamless([], graph, [c1.key, c2.key, c3.key], '#EA581D', nextId);
    expect(shapes.length).toBe(1);
    expect(shapes[0].faceKeys.length).toBe(3);

    // Paint ONLY the middle cell c2 black -> must split orange into [c1] and [c3] and create black [c2]
    shapes = paintFacesPerCell(shapes, graph, [c2.key], '#141518', nextId);
    const orangeKeys = shapes.filter((s) => s.fill === '#EA581D').flatMap((s) => s.faceKeys);
    const blackKeys = shapes.filter((s) => s.fill === '#141518').flatMap((s) => s.faceKeys);
    expect(orangeKeys.sort()).toEqual([c1.key, c3.key].sort());
    expect(blackKeys).toEqual([c2.key]);
    // Disconnected orange cells c1 and c3 became 2 clean separate shapes
    expect(shapes.filter((s) => s.fill === '#EA581D').length).toBe(2);

    // Paint neighboring cell c3 black as well -> c2 and c3 coalesce seamlessly into 1 black shape
    shapes = paintFacesPerCell(shapes, graph, [c3.key], '#141518', nextId);
    const blackShapes = shapes.filter((s) => s.fill === '#141518');
    expect(blackShapes.length).toBe(1);
    expect(blackShapes[0].faceKeys.sort()).toEqual([c2.key, c3.key].sort());

    // Paint an empty cell c4 in blue -> only c4 gets blue, existing shapes stay intact
    shapes = paintFacesPerCell(shapes, graph, [c4.key], '#2563EB', nextId);
    expect(shapes.filter((s) => s.fill === '#2563EB').flatMap((s) => s.faceKeys)).toEqual([c4.key]);
    expect(shapes.filter((s) => s.fill === '#EA581D').flatMap((s) => s.faceKeys)).toEqual([c1.key]);
    expect(shapes.filter((s) => s.fill === '#141518').flatMap((s) => s.faceKeys).sort()).toEqual(
      [c2.key, c3.key].sort(),
    );
  });

  it('has zero doubled parallel segments, duplicate circles, or off-center concentric circles across all 146 grids', () => {
    for (const preset of GRID_PRESETS) {
      const cfg = createGridConfig(preset.id);
      const graph = buildPlanarGraph(generateGridCurves(cfg));
      const segs = graph.curves.filter((c) => c.kind === 'segment');
      const arcs = graph.curves.filter((c) => c.kind === 'arc');

      for (let i = 0; i < segs.length; i++) {
        const a = segs[i];
        if (a.kind !== 'segment') continue;
        const adx = a.x2 - a.x1;
        const ady = a.y2 - a.y1;
        const al = Math.hypot(adx, ady);
        const aAng = ((Math.atan2(ady, adx) % Math.PI) + Math.PI) % Math.PI;
        for (let j = i + 1; j < segs.length; j++) {
          const b = segs[j];
          if (b.kind !== 'segment') continue;
          const bdx = b.x2 - b.x1;
          const bdy = b.y2 - b.y1;
          const bl = Math.hypot(bdx, bdy);
          const bAng = ((Math.atan2(bdy, bdx) % Math.PI) + Math.PI) % Math.PI;
          let da = Math.abs(aAng - bAng);
          if (da > Math.PI * 0.5) da = Math.PI - da;
          if (da < (2.5 * Math.PI) / 180) {
            const d1 = Math.abs((b.x1 - a.x1) * ady - (b.y1 - a.y1) * adx) / al;
            const d2 = Math.abs((b.x2 - a.x1) * ady - (b.y2 - a.y1) * adx) / al;
            const ux = adx / al;
            const uy = ady / al;
            const t2a = (b.x1 - a.x1) * ux + (b.y1 - a.y1) * uy;
            const t2b = (b.x2 - a.x1) * ux + (b.y2 - a.y1) * uy;
            const ov = Math.min(al, Math.max(t2a, t2b)) - Math.max(0, Math.min(t2a, t2b));
            expect(
              ov > 10 && Math.min(d1, d2) < 7.5 && (d1 + d2) * 0.5 < 7.5,
              `Preset ${preset.id} has doubled segments (${i}, ${j}) separated by ${((d1 + d2) * 0.5).toFixed(2)}px`,
            ).toBe(false);
          }
        }
      }

      for (let i = 0; i < arcs.length; i++) {
        const a = arcs[i];
        if (a.kind !== 'arc') continue;
        for (let j = i + 1; j < arcs.length; j++) {
          const b = arcs[j];
          if (b.kind !== 'arc') continue;
          const dc = Math.hypot(a.cx - b.cx, a.cy - b.cy);
          const dr = Math.abs(a.r - b.r);
          expect(
            dc < 10 && dr < 10,
            `Preset ${preset.id} has duplicate arcs/circles (${i}, ${j})`,
          ).toBe(false);
          expect(
            dc > 0.3 && dc < 12,
            `Preset ${preset.id} has off-center concentric circles (${i}, ${j}) shifted by ${dc.toFixed(2)}px`,
          ).toBe(false);
        }
      }
    }
  });

  it('deduplicates collinear overlapping segments and duplicate circles cleanly', () => {
    const merged = deduplicateAndMergeCurves([
      { kind: 'segment', x1: 120, y1: 500, x2: 600, y2: 500 },
      { kind: 'segment', x1: 400, y1: 500.2, x2: 880, y2: 500.2 },
      { kind: 'arc', cx: 500, cy: 500, r: 200, startAngle: 0, sweepAngle: Math.PI * 2 },
      { kind: 'arc', cx: 500.1, cy: 499.9, r: 200.1, startAngle: 0, sweepAngle: Math.PI * 2 },
    ]);
    const segs = merged.filter((c) => c.kind === 'segment');
    const arcs = merged.filter((c) => c.kind === 'arc');
    expect(segs.length).toBe(1);
    expect(arcs.length).toBe(1);
    if (segs[0].kind === 'segment') {
      expect(Math.round(Math.min(segs[0].x1, segs[0].x2))).toBe(120);
      expect(Math.round(Math.max(segs[0].x1, segs[0].x2))).toBe(880);
    }
  });
});
