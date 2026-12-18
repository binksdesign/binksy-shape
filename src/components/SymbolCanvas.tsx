import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowsOutSimple,
  Cube,
  Eye,
  EyeSlash,
  Minus,
  Plus,
} from '@phosphor-icons/react';
import type {
  Language,
  PerspectiveConfig,
  Point2D,
  PrimitiveShape,
  ProjectDocument,
  StudioTool,
} from '@/types/project';
import { TRANSLATIONS } from '@/i18n/translations';
import { ARTBOARD_CENTER, ARTBOARD_SIZE, getSymmetricPoints, roundN } from '@/engine/geometry';
import {
  collectFacesAlongPolyline,
  curveToSvgPath,
  findNearestSnapNode,
  hitTestFace,
  type PlanarGraph,
} from '@/engine/planarBuilder';
import { buildSymbolGeometry } from '@/engine/exportEngine';
import {
  computeDestinationQuad,
  isPerspectiveActive,
} from '@/engine/perspective';
import { makeId } from '@/storage/projectStore';
import { Tooltip } from './Tooltip';

interface SymbolCanvasProps {
  project: ProjectDocument;
  graph: PlanarGraph;
  tool: StudioTool;
  language: Language;
  onMergeFaces: (faceKeys: string[]) => void;
  onSubtractFaces: (faceKeys: string[]) => void;
  onPaintFace: (faceKey: string) => void;
  onAddPrimitive: (prim: PrimitiveShape) => void;
  onToggleGrid: () => void;
  onUpdatePerspective: (next: PerspectiveConfig, recordHistory?: boolean) => void;
  onSelectPerspectiveTool: () => void;
}

export function SymbolCanvas({
  project,
  graph,
  tool,
  language,
  onMergeFaces,
  onSubtractFaces,
  onPaintFace,
  onAddPrimitive,
  onToggleGrid,
  onUpdatePerspective,
  onSelectPerspectiveTool,
}: SymbolCanvasProps) {
  const t = TRANSLATIONS[language];
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [spacePressed, setSpacePressed] = useState(false);
  const [altPressed, setAltPressed] = useState(false);

  const [hoveredFaceKey, setHoveredFaceKey] = useState<string | null>(null);
  const [snapPreview, setSnapPreview] = useState<Point2D | null>(null);
  const [dragTrail, setDragTrail] = useState<Point2D[]>([]);
  const [dragFaceKeys, setDragFaceKeys] = useState<string[]>([]);
  const [dragIsSubtract, setDragIsSubtract] = useState(false);

  const [drawStart, setDrawStart] = useState<Point2D | null>(null);
  const [drawCurrent, setDrawCurrent] = useState<Point2D | null>(null);

  // Active corner handle being dragged in Perspective tool (0: TL, 1: TR, 2: BR, 3: BL)
  const [draggingCornerIdx, setDraggingCornerIdx] = useState<number | null>(null);
  const cornerDragOriginRef = useRef<{
    startPt: Point2D;
    origCorner: Point2D;
    hw: number;
    hh: number;
  } | null>(null);

  const isPanningRef = useRef(false);
  const panOriginRef = useRef({ clientX: 0, clientY: 0, panX: 0, panY: 0 });
  const activeBuilderDragRef = useRef(false);
  const dragTrailRef = useRef<Point2D[]>([]);
  const dragFaceKeysRef = useRef<string[]>([]);
  const dragIsSubtractRef = useRef(false);
  const dragStartFaceKeyRef = useRef<string | null>(null);
  const dragStartWasFilledRef = useRef(false);
  const dragCrossedMultipleRef = useRef(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
        e.preventDefault();
        setSpacePressed(true);
      }
      if (e.key === 'Alt') setAltPressed(true);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
      if (e.key === 'Alt') setAltPressed(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  /** All planar face keys currently occupied by any active shape */
  const filledFaceKeys = useMemo(() => {
    const set = new Set<string>();
    for (const s of project.shapes) {
      for (const k of s.faceKeys) set.add(k);
    }
    return set;
  }, [project.shapes]);

  const perspActive = isPerspectiveActive(project.perspective);
  /** Show warped perspective on canvas when in Perspective tool OR when inspecting with grid hidden */
  const renderWithPerspective =
    tool === 'perspective' || (!project.showGrid && perspActive);

  const symbolGeom = useMemo(
    () => buildSymbolGeometry(project, graph, renderWithPerspective),
    [project, graph, renderWithPerspective],
  );

  const perspQuad = useMemo(
    () => computeDestinationQuad(symbolGeom.flatBBox, project.perspective),
    [symbolGeom.flatBBox, project.perspective],
  );

  const expandKeysWithSymmetry = useCallback(
    (keys: string[]): string[] => {
      if (project.symmetry === 'none') return keys;
      const out = new Set<string>(keys);
      for (const k of keys) {
        const face = graph.faceByKey.get(k);
        if (!face) continue;
        const symPoints = getSymmetricPoints(face.interiorPoint, project.symmetry);
        for (const sp of symPoints) {
          const hit = hitTestFace(graph, sp);
          if (hit) out.add(hit.key);
        }
      }
      return Array.from(out);
    },
    [graph, project.symmetry],
  );

  const clientToArtboard = useCallback(
    (clientX: number, clientY: number): Point2D => {
      const svg = svgRef.current;
      if (!svg) return { x: ARTBOARD_CENTER, y: ARTBOARD_CENTER };
      const rect = svg.getBoundingClientRect();
      const scale = Math.min(rect.width, rect.height) / ARTBOARD_SIZE;
      const offsetX = rect.left + (rect.width - ARTBOARD_SIZE * scale) / 2;
      const offsetY = rect.top + (rect.height - ARTBOARD_SIZE * scale) / 2;
      return {
        x: (clientX - offsetX) / Math.max(0.01, scale),
        y: (clientY - offsetY) / Math.max(0.01, scale),
      };
    },
    [],
  );

  const getSnappedPoint = useCallback(
    (raw: Point2D): Point2D => {
      const snap = findNearestSnapNode(graph.snapNodes, raw, 22 / Math.max(0.5, zoom));
      return snap ?? { x: roundN(raw.x), y: roundN(raw.y) };
    },
    [graph.snapNodes, zoom],
  );

  const isDrawTool =
    tool === 'drawCircle' ||
    tool === 'drawTangentCircle' ||
    tool === 'drawLine' ||
    tool === 'drawRect' ||
    tool === 'drawPolygon';

  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    setZoom((z) => Math.max(0.45, Math.min(4.5, Number((z * factor).toFixed(3)))));
  }, []);

  const handleCornerPointerDown = (cornerIdx: number, e: React.PointerEvent) => {
    e.stopPropagation();
    try {
      svgRef.current?.setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic events
    }
    const pt = clientToArtboard(e.clientX, e.clientY);
    const hw = Math.max(40, symbolGeom.flatBBox.width * 0.5);
    const hh = Math.max(40, symbolGeom.flatBBox.height * 0.5);
    cornerDragOriginRef.current = {
      startPt: pt,
      origCorner: { ...project.perspective.corners[cornerIdx] },
      hw,
      hh,
    };
    setDraggingCornerIdx(cornerIdx);
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    try {
      (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }

    if (tool === 'pan' || spacePressed || e.button === 1) {
      isPanningRef.current = true;
      panOriginRef.current = {
        clientX: e.clientX,
        clientY: e.clientY,
        panX: pan.x,
        panY: pan.y,
      };
      return;
    }

    if (tool === 'perspective') {
      // Corner handles capture their own pointerDown; clicking empty area in perspective does nothing
      return;
    }

    const pt = clientToArtboard(e.clientX, e.clientY);

    if (isDrawTool) {
      const snapped = getSnappedPoint(pt);
      setDrawStart(snapped);
      setDrawCurrent(snapped);
      return;
    }

    const face = hitTestFace(graph, pt);
    if (tool === 'livePaint') {
      if (face) {
        onPaintFace(face.key);
      }
      return;
    }

    if (tool === 'shapeBuilder' || tool === 'eraser') {
      const explicitSubtract = tool === 'eraser' || e.altKey || altPressed;
      const startWasFilled = !!(face && filledFaceKeys.has(face.key));
      // Single click on an already filled cell in Shape Builder previews & executes delete;
      // dragging across 2+ cells switches cleanly to merge (unless Alt/Eraser is active)!
      const initialSubtract = explicitSubtract || (tool === 'shapeBuilder' && startWasFilled);

      activeBuilderDragRef.current = true;
      dragIsSubtractRef.current = initialSubtract;
      dragStartFaceKeyRef.current = face?.key ?? null;
      dragStartWasFilledRef.current = startWasFilled;
      dragCrossedMultipleRef.current = false;
      dragTrailRef.current = [pt];

      const initialKeys = face ? expandKeysWithSymmetry([face.key]) : [];
      dragFaceKeysRef.current = initialKeys;
      setDragIsSubtract(initialSubtract);
      setDragTrail([pt]);
      setDragFaceKeys(initialKeys);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (isPanningRef.current) {
      const dx = e.clientX - panOriginRef.current.clientX;
      const dy = e.clientY - panOriginRef.current.clientY;
      setPan({ x: panOriginRef.current.panX + dx, y: panOriginRef.current.panY + dy });
      return;
    }

    const pt = clientToArtboard(e.clientX, e.clientY);

    if (draggingCornerIdx !== null && cornerDragOriginRef.current) {
      const { startPt, origCorner, hw, hh } = cornerDragOriginRef.current;
      const dxNorm = (pt.x - startPt.x) / (hw * 2);
      const dyNorm = (pt.y - startPt.y) / (hh * 2);
      const clampedX = Math.max(-0.48, Math.min(0.48, roundN(origCorner.x + dxNorm, 3)));
      const clampedY = Math.max(-0.48, Math.min(0.48, roundN(origCorner.y + dyNorm, 3)));
      const nextCorners = project.perspective.corners.map((c, idx) =>
        idx === draggingCornerIdx ? { x: clampedX, y: clampedY } : c,
      ) as [Point2D, Point2D, Point2D, Point2D];

      onUpdatePerspective(
        {
          ...project.perspective,
          enabled: true,
          preset: 'custom',
          corners: nextCorners,
        },
        false,
      );
      return;
    }

    if (tool === 'perspective') {
      setHoveredFaceKey(null);
      setSnapPreview(null);
      return;
    }

    if (isDrawTool) {
      const snap = findNearestSnapNode(graph.snapNodes, pt, 22 / Math.max(0.5, zoom));
      setSnapPreview(snap);
      if (drawStart) {
        setDrawCurrent(snap ?? { x: roundN(pt.x), y: roundN(pt.y) });
      }
      return;
    }

    setSnapPreview(null);
    const face = hitTestFace(graph, pt);
    setHoveredFaceKey(face?.key ?? null);

    if (activeBuilderDragRef.current) {
      const nextTrail = [...dragTrailRef.current, pt];
      dragTrailRef.current = nextTrail;
      const crossed = collectFacesAlongPolyline(graph, nextTrail).map((f) => f.key);

      const crossedDifferentFace =
        crossed.length > 1 ||
        (crossed.length === 1 && dragStartFaceKeyRef.current !== null && crossed[0] !== dragStartFaceKeyRef.current);

      if (crossedDifferentFace) {
        dragCrossedMultipleRef.current = true;
      }

      const explicitSubtract = tool === 'eraser' || e.altKey || altPressed;
      const isSub = explicitSubtract || (!dragCrossedMultipleRef.current && dragStartWasFilledRef.current);
      dragIsSubtractRef.current = isSub;
      setDragIsSubtract(isSub);

      const expanded = expandKeysWithSymmetry(crossed);
      dragFaceKeysRef.current = expanded;
      setDragTrail(nextTrail);
      setDragFaceKeys(expanded);
    }
  };

  const finishInteraction = () => {
    if (isPanningRef.current) {
      isPanningRef.current = false;
      return;
    }

    if (draggingCornerIdx !== null) {
      setDraggingCornerIdx(null);
      cornerDragOriginRef.current = null;
      return;
    }

    if (isDrawTool && drawStart && drawCurrent) {
      const dx = drawCurrent.x - drawStart.x;
      const dy = drawCurrent.y - drawStart.y;
      const distVal = Math.hypot(dx, dy);

      if (distVal >= 12) {
        if (tool === 'drawCircle') {
          onAddPrimitive({
            id: makeId('prim'),
            kind: 'circle',
            cx: drawStart.x,
            cy: drawStart.y,
            r: roundN(distVal),
          });
        } else if (tool === 'drawTangentCircle') {
          onAddPrimitive({
            id: makeId('prim'),
            kind: 'circle',
            cx: roundN((drawStart.x + drawCurrent.x) * 0.5),
            cy: roundN((drawStart.y + drawCurrent.y) * 0.5),
            r: roundN(distVal * 0.5),
          });
        } else if (tool === 'drawLine') {
          onAddPrimitive({
            id: makeId('prim'),
            kind: 'line',
            x1: drawStart.x,
            y1: drawStart.y,
            x2: drawCurrent.x,
            y2: drawCurrent.y,
          });
        } else if (tool === 'drawRect') {
          const x = Math.min(drawStart.x, drawCurrent.x);
          const y = Math.min(drawStart.y, drawCurrent.y);
          const w = Math.abs(dx);
          const h = Math.abs(dy);
          if (w >= 8 && h >= 8) {
            onAddPrimitive({
              id: makeId('prim'),
              kind: 'rect',
              x: roundN(x),
              y: roundN(y),
              w: roundN(w),
              h: roundN(h),
            });
          }
        } else if (tool === 'drawPolygon') {
          onAddPrimitive({
            id: makeId('prim'),
            kind: 'polygon',
            cx: drawStart.x,
            cy: drawStart.y,
            r: roundN(distVal),
            sides: 6,
            rotation: Math.atan2(dy, dx),
          });
        }
      }
      setDrawStart(null);
      setDrawCurrent(null);
      return;
    }

    if (activeBuilderDragRef.current) {
      activeBuilderDragRef.current = false;
      const keysToCommit = dragFaceKeysRef.current;
      const isSub = dragIsSubtractRef.current;
      dragTrailRef.current = [];
      dragFaceKeysRef.current = [];
      dragStartFaceKeyRef.current = null;
      dragStartWasFilledRef.current = false;
      dragCrossedMultipleRef.current = false;
      setDragTrail([]);
      setDragFaceKeys([]);

      if (keysToCommit.length > 0) {
        if (isSub) {
          onSubtractFaces(keysToCommit);
        } else {
          onMergeFaces(keysToCommit);
        }
      }
    }
  };

  const gridPaths = useMemo(() => graph.curves.map(curveToSvgPath), [graph.curves]);

  // Hovered face (+ live symmetric mirror previews!)
  const hoverKeys = useMemo(() => {
    if (
      !hoveredFaceKey ||
      activeBuilderDragRef.current ||
      isDrawTool ||
      tool === 'pan' ||
      tool === 'perspective'
    ) {
      return [];
    }
    return expandKeysWithSymmetry([hoveredFaceKey]);
  }, [hoveredFaceKey, expandKeysWithSymmetry, isDrawTool, tool]);

  const hoverIsDelete =
    tool === 'eraser' ||
    altPressed ||
    (tool === 'shapeBuilder' && hoveredFaceKey !== null && filledFaceKeys.has(hoveredFaceKey));

  const cursorClass =
    tool === 'pan' || spacePressed
      ? 'cursor-grab active:cursor-grabbing'
      : isDrawTool
        ? 'cursor-crosshair'
        : tool === 'perspective'
          ? 'cursor-default'
          : 'cursor-pointer';

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const cornerLabels = ['TL', 'TR', 'BR', 'BL'];

  return (
    <div
      ref={containerRef}
      onWheel={handleWheel}
      className="relative flex-1 h-full overflow-hidden bg-[var(--canvas-bg)] select-none"
    >
      {/* Subtle architectural engineering dot grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          backgroundImage: 'radial-gradient(var(--border) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      />

      {/* Interactive pan/zoom stage */}
      <div
        className="w-full h-full flex items-center justify-center p-4 sm:p-7"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: 'center center',
        }}
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${ARTBOARD_SIZE} ${ARTBOARD_SIZE}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishInteraction}
          onPointerCancel={finishInteraction}
          onPointerLeave={() => {
            setHoveredFaceKey(null);
            setSnapPreview(null);
          }}
          className={`w-full h-full max-w-[700px] max-h-[700px] border border-[var(--border-strong)] bg-[var(--surface)] touch-none ${cursorClass}`}
        >
          {/* Reference sketch underlay */}
          {project.reference && project.reference.visible && (
            <image
              href={project.reference.dataUrl}
              x={ARTBOARD_CENTER - 420 * project.reference.scale + project.reference.offsetX}
              y={ARTBOARD_CENTER - 420 * project.reference.scale + project.reference.offsetY}
              width={840 * project.reference.scale}
              height={840 * project.reference.scale}
              opacity={project.reference.opacity}
              preserveAspectRatio="xMidYMid meet"
              pointerEvents="none"
            />
          )}

          {/* Symmetry guide axes when live symmetry is enabled */}
          {project.symmetry !== 'none' && project.showGrid && tool !== 'perspective' && (
            <g pointerEvents="none" stroke="#EA581D" strokeOpacity="0.48" strokeWidth="1.5" strokeDasharray="8 6">
              {(project.symmetry === 'mirrorX' || project.symmetry === 'quad' || project.symmetry === 'radial4') && (
                <line x1={ARTBOARD_CENTER} y1={24} x2={ARTBOARD_CENTER} y2={ARTBOARD_SIZE - 24} />
              )}
              {(project.symmetry === 'mirrorY' || project.symmetry === 'quad' || project.symmetry === 'radial4') && (
                <line x1={24} y1={ARTBOARD_CENTER} x2={ARTBOARD_SIZE - 24} y2={ARTBOARD_CENTER} />
              )}
              {(project.symmetry === 'radial6' || project.symmetry === 'radial8') &&
                Array.from({ length: project.symmetry === 'radial6' ? 3 : 4 }).map((_, i, arr) => {
                  const a = (Math.PI * i) / arr.length;
                  return (
                    <line
                      key={i}
                      x1={ARTBOARD_CENTER - Math.cos(a) * 470}
                      y1={ARTBOARD_CENTER - Math.sin(a) * 470}
                      x2={ARTBOARD_CENTER + Math.cos(a) * 470}
                      y2={ARTBOARD_CENTER + Math.sin(a) * 470}
                    />
                  );
                })}
            </g>
          )}

          {/* Sculpted merged shapes (flat during cell editing, warped in Perspective tool or Grid-Hidden preview) */}
          <g id="active-shapes">
            {symbolGeom.paths.map((shape) => (
              <path
                key={shape.id}
                d={shape.d}
                fill={shape.fill}
                fillOpacity={project.portfolioMode ? shape.opacity * 0.88 : shape.opacity}
                fillRule="evenodd"
              />
            ))}
          </g>

          {/* Grid & primitive construction lines */}
          {(project.showGrid || project.portfolioMode) && (
            <g pointerEvents="none">
              {gridPaths.map((d, i) => (
                <path
                  key={i}
                  d={d}
                  fill="none"
                  stroke={project.portfolioMode ? 'var(--ink)' : 'var(--grid-stroke)'}
                  strokeOpacity={tool === 'perspective' ? 0.12 : project.portfolioMode ? 0.34 : 1}
                  strokeWidth={project.portfolioMode ? 1.4 : 1.5}
                />
              ))}
            </g>
          )}

          {/* Portfolio dimension guides */}
          {project.portfolioMode && project.shapes.length > 0 && (
            <g pointerEvents="none">
              <rect
                x={symbolGeom.bbox.minX}
                y={symbolGeom.bbox.minY}
                width={symbolGeom.bbox.width}
                height={symbolGeom.bbox.height}
                fill="none"
                stroke="#EA581D"
                strokeWidth="1.5"
                strokeDasharray="6 5"
              />
              <text
                x={symbolGeom.bbox.minX + symbolGeom.bbox.width / 2}
                y={Math.max(28, symbolGeom.bbox.minY - 12)}
                textAnchor="middle"
                fill="#EA581D"
                fontSize="16"
                fontFamily="JetBrains Mono, monospace"
              >
                {Math.round(symbolGeom.bbox.width)} × {Math.round(symbolGeom.bbox.height)} u
              </text>
            </g>
          )}

          {/* Snap / anchor nodes (hidden automatically when grid is hidden so pure preview stays spotless) */}
          {((project.showGrid && project.showSnapNodes) || project.portfolioMode || isDrawTool) &&
            tool !== 'perspective' && (
              <g pointerEvents="none">
                {graph.snapNodes.slice(0, 180).map((n, idx) => (
                  <circle
                    key={idx}
                    cx={n.x}
                    cy={n.y}
                    r={project.portfolioMode ? 3.2 : isDrawTool ? 3.2 : 2.0}
                    fill="var(--surface)"
                    stroke={project.portfolioMode || isDrawTool ? '#EA581D' : 'var(--ink-muted)'}
                    strokeOpacity={project.portfolioMode || isDrawTool ? 0.85 : 0.42}
                    strokeWidth="1.25"
                  />
                ))}
              </g>
            )}

          {/* Live hover highlight on planar cells (Red = single click deletes filled cell, Orange = add/merge) */}
          {hoverKeys.length > 0 && (
            <g pointerEvents="none">
              {hoverKeys.map((k) => {
                const face = graph.faceByKey.get(k);
                if (!face) return null;
                return (
                  <path
                    key={k}
                    d={face.svgPath}
                    fill={hoverIsDelete ? '#DC2626' : '#EA581D'}
                    fillOpacity={hoverIsDelete ? '0.28' : '0.22'}
                    stroke={hoverIsDelete ? '#DC2626' : '#EA581D'}
                    strokeWidth="2.5"
                    fillRule="evenodd"
                  />
                );
              })}
            </g>
          )}

          {/* Live Shape Builder drag selection preview */}
          {dragFaceKeys.length > 0 && (
            <g pointerEvents="none">
              {dragFaceKeys.map((k) => {
                const face = graph.faceByKey.get(k);
                if (!face) return null;
                return (
                  <path
                    key={k}
                    d={face.svgPath}
                    fill={dragIsSubtract ? '#DC2626' : '#EA581D'}
                    fillOpacity="0.38"
                    stroke={dragIsSubtract ? '#DC2626' : '#EA581D'}
                    strokeWidth="3"
                    fillRule="evenodd"
                  />
                );
              })}
            </g>
          )}

          {/* Shape Builder swipe trail */}
          {dragTrail.length > 1 && (
            <polyline
              points={dragTrail.map((p) => `${roundN(p.x)},${roundN(p.y)}`).join(' ')}
              fill="none"
              stroke={dragIsSubtract ? '#DC2626' : '#EA581D'}
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="10 8"
              pointerEvents="none"
            />
          )}

          {/* Live magnetic primitive drawing preview */}
          {drawStart && drawCurrent && (
            <g pointerEvents="none" stroke="#EA581D" strokeWidth="2.5" fill="rgba(234,88,29,0.08)">
              {tool === 'drawCircle' && (
                <circle
                  cx={drawStart.x}
                  cy={drawStart.y}
                  r={Math.hypot(drawCurrent.x - drawStart.x, drawCurrent.y - drawStart.y)}
                />
              )}
              {tool === 'drawTangentCircle' && (
                <>
                  <line x1={drawStart.x} y1={drawStart.y} x2={drawCurrent.x} y2={drawCurrent.y} strokeDasharray="6 5" />
                  <circle
                    cx={(drawStart.x + drawCurrent.x) * 0.5}
                    cy={(drawStart.y + drawCurrent.y) * 0.5}
                    r={Math.hypot(drawCurrent.x - drawStart.x, drawCurrent.y - drawStart.y) * 0.5}
                  />
                </>
              )}
              {tool === 'drawLine' && (
                <line x1={drawStart.x} y1={drawStart.y} x2={drawCurrent.x} y2={drawCurrent.y} />
              )}
              {tool === 'drawRect' && (
                <rect
                  x={Math.min(drawStart.x, drawCurrent.x)}
                  y={Math.min(drawStart.y, drawCurrent.y)}
                  width={Math.abs(drawCurrent.x - drawStart.x)}
                  height={Math.abs(drawCurrent.y - drawStart.y)}
                />
              )}
              {tool === 'drawPolygon' && (
                <polygon
                  points={Array.from({ length: 6 })
                    .map((_, i) => {
                      const r = Math.hypot(drawCurrent.x - drawStart.x, drawCurrent.y - drawStart.y);
                      const a = Math.atan2(drawCurrent.y - drawStart.y, drawCurrent.x - drawStart.x) + (Math.PI * 2 * i) / 6;
                      return `${roundN(drawStart.x + Math.cos(a) * r)},${roundN(drawStart.y + Math.sin(a) * r)}`;
                    })
                    .join(' ')}
                />
              )}
            </g>
          )}

          {/* Magnetic snap indicator ring */}
          {snapPreview && (
            <rect
              x={snapPreview.x - 8}
              y={snapPreview.y - 8}
              width="16"
              height="16"
              fill="none"
              stroke="#EA581D"
              strokeWidth="2.5"
              pointerEvents="none"
            />
          )}

          {/* Interactive 4-Corner Perspective Cage (visible whenever Perspective tool W is active) */}
          {tool === 'perspective' && project.shapes.length > 0 && (
            <g id="perspective-cage">
              <polygon
                points={perspQuad.map((p) => `${roundN(p.x)},${roundN(p.y)}`).join(' ')}
                fill="none"
                stroke="#EA581D"
                strokeWidth="2.2"
                strokeDasharray="8 6"
                pointerEvents="none"
              />
              {/* Internal perspective crosshairs */}
              <line
                x1={perspQuad[0].x}
                y1={perspQuad[0].y}
                x2={perspQuad[2].x}
                y2={perspQuad[2].y}
                stroke="#EA581D"
                strokeOpacity="0.32"
                strokeWidth="1.2"
                pointerEvents="none"
              />
              <line
                x1={perspQuad[1].x}
                y1={perspQuad[1].y}
                x2={perspQuad[3].x}
                y2={perspQuad[3].y}
                stroke="#EA581D"
                strokeOpacity="0.32"
                strokeWidth="1.2"
                pointerEvents="none"
              />
              {/* 4 draggable brutalist square handles */}
              {perspQuad.map((pt, idx) => (
                <g
                  key={idx}
                  onPointerDown={(e) => handleCornerPointerDown(idx, e)}
                  className="cursor-move"
                >
                  <rect
                    x={pt.x - 14}
                    y={pt.y - 14}
                    width="28"
                    height="28"
                    fill="transparent"
                  />
                  <rect
                    x={pt.x - 8}
                    y={pt.y - 8}
                    width="16"
                    height="16"
                    fill={draggingCornerIdx === idx ? '#EA581D' : '#FFFFFF'}
                    stroke="#111111"
                    strokeWidth="2.5"
                  />
                  <text
                    x={pt.x}
                    y={pt.y - 16}
                    textAnchor="middle"
                    fill="#EA581D"
                    fontSize="13"
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                    pointerEvents="none"
                  >
                    {cornerLabels[idx]}
                  </text>
                </g>
              ))}
            </g>
          )}
        </svg>
      </div>

      {/* Top contextual banner: Empty hint OR Perspective active jump button */}
      {project.shapes.length === 0 ? (
        <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 px-3.5 py-1 bg-[var(--surface)] border border-[var(--border-strong)] text-[11px] font-mono-tech uppercase tracking-wide text-[var(--ink)] whitespace-nowrap">
          {t.studio.emptySymbolHint}
        </div>
      ) : (
        perspActive &&
        tool !== 'perspective' &&
        project.showGrid && (
          <button
            type="button"
            onClick={onSelectPerspectiveTool}
            className="btn-tactile absolute top-3 left-1/2 -translate-x-1/2 px-3 py-1 bg-[#111111] text-[#F4F4F0] border border-[#EA581D] text-[11px] font-mono-tech uppercase tracking-wide inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#EA581D] hover:text-white whitespace-nowrap"
          >
            <Cube size={13} weight="bold" />
            <span>{t.studio.perspective.activeBanner}</span>
          </button>
        )
      )}

      {/* Bottom editorial brutalist canvas controls */}
      <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
        <div className="hidden md:flex items-center gap-2.5 px-3 py-1.5 bg-[var(--surface)] border border-[var(--border-strong)] text-[11px] font-mono-tech text-[var(--ink)] pointer-events-auto">
          <span>
            {graph.faces.length} {t.studio.panels.regionsCount}
          </span>
          <span className="text-[var(--ink-muted)]">/</span>
          <span>
            {symbolGeom.paths.length} {t.studio.panels.shapesCount}
          </span>
        </div>

        <div className="ml-auto flex items-center gap-1.5 pointer-events-auto">
          {/* Quick Hide/Show Grid button right on canvas bar */}
          <Tooltip
            label={project.showGrid ? t.studio.hideGrid : t.studio.showGridBtn}
            shortcut="G"
            placement="top"
          >
            <button
              type="button"
              onClick={onToggleGrid}
              aria-label={project.showGrid ? t.studio.hideGrid : t.studio.showGridBtn}
              className={`btn-tactile h-8 px-2.5 border text-[11px] font-mono-tech font-semibold uppercase inline-flex items-center gap-1.5 cursor-pointer ${
                project.showGrid
                  ? 'border-[var(--border-strong)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--surface-subtle)]'
                  : 'border-[var(--accent)] bg-[var(--accent)] text-white'
              }`}
            >
              {project.showGrid ? <Eye size={14} weight="bold" /> : <EyeSlash size={14} weight="bold" />}
              <span className="hidden sm:inline">
                {project.showGrid ? t.studio.hideGrid : t.studio.showGridBtn}
              </span>
            </button>
          </Tooltip>

          {/* Zoom controls */}
          <div className="flex items-center border border-[var(--border-strong)] bg-[var(--surface)] divide-x divide-[var(--border)]">
            <Tooltip label={t.studio.zoomOut} placement="top">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.45, Number((z / 1.2).toFixed(2))))}
                aria-label={t.studio.zoomOut}
                className="w-8 h-8 flex items-center justify-center text-[var(--ink)] hover:bg-[var(--surface-subtle)] cursor-pointer"
              >
                <Minus size={13} weight="bold" />
              </button>
            </Tooltip>
            <span className="px-2.5 text-[11px] font-mono-tech font-semibold text-[var(--ink)] min-w-[48px] text-center">
              {Math.round(zoom * 100)}%
            </span>
            <Tooltip label={t.studio.zoomIn} placement="top">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(4.5, Number((z * 1.2).toFixed(2))))}
                aria-label={t.studio.zoomIn}
                className="w-8 h-8 flex items-center justify-center text-[var(--ink)] hover:bg-[var(--surface-subtle)] cursor-pointer"
              >
                <Plus size={13} weight="bold" />
              </button>
            </Tooltip>
            <Tooltip label={t.studio.zoomFit} placement="top">
              <button
                type="button"
                onClick={resetView}
                aria-label={t.studio.zoomFit}
                className="w-8 h-8 flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-subtle)] cursor-pointer"
              >
                <ArrowsOutSimple size={13} weight="bold" />
              </button>
            </Tooltip>
          </div>
        </div>
      </div>
    </div>
  );
}
