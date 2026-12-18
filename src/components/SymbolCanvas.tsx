import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowsOutSimple, Minus, Plus } from '@phosphor-icons/react';
import type {
  Language,
  Point2D,
  PrimitiveShape,
  ProjectDocument,
  StudioTool,
} from '@/types/project';
import { TRANSLATIONS } from '@/i18n/translations';
import { ARTBOARD_CENTER, ARTBOARD_SIZE, getSymmetricPoints, roundN } from '@/engine/geometry';
import {
  buildUnifiedShapePath,
  collectFacesAlongPolyline,
  curveToSvgPath,
  findNearestSnapNode,
  hitTestFace,
  type PlanarGraph,
} from '@/engine/planarBuilder';
import { computeSymbolBBox } from '@/engine/exportEngine';
import { makeId } from '@/storage/projectStore';

interface SymbolCanvasProps {
  project: ProjectDocument;
  graph: PlanarGraph;
  tool: StudioTool;
  language: Language;
  onMergeFaces: (faceKeys: string[]) => void;
  onSubtractFaces: (faceKeys: string[]) => void;
  onPaintFace: (faceKey: string) => void;
  onAddPrimitive: (prim: PrimitiveShape) => void;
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

  const isPanningRef = useRef(false);
  const panOriginRef = useRef({ clientX: 0, clientY: 0, panX: 0, panY: 0 });
  const activeBuilderDragRef = useRef(false);
  const dragTrailRef = useRef<Point2D[]>([]);
  const dragFaceKeysRef = useRef<string[]>([]);
  const dragIsSubtractRef = useRef(false);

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

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    try {
      (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
    } catch {
      // synthetic or non-captured pointer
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
      const subtract = tool === 'eraser' || e.altKey || altPressed;
      activeBuilderDragRef.current = true;
      dragIsSubtractRef.current = subtract;
      dragTrailRef.current = [pt];
      const initialKeys = face ? expandKeysWithSymmetry([face.key]) : [];
      dragFaceKeysRef.current = initialKeys;
      setDragIsSubtract(subtract);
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

  // Precompute unified SVG paths for every active merged shape
  const renderedShapes = useMemo(() => {
    return project.shapes
      .map((shape) => {
        const radius = shape.cornerRadius > 0 ? shape.cornerRadius : project.globalCornerRadius;
        const d = buildUnifiedShapePath(graph, shape.faceKeys, radius);
        return { ...shape, d };
      })
      .filter((s) => s.d.length > 0);
  }, [graph, project.shapes, project.globalCornerRadius]);

  // Precompute grid SVG paths
  const gridPaths = useMemo(() => graph.curves.map(curveToSvgPath), [graph.curves]);

  // Hovered face (+ live symmetric mirror previews!)
  const hoverKeys = useMemo(() => {
    if (!hoveredFaceKey || activeBuilderDragRef.current || isDrawTool || tool === 'pan') {
      return [];
    }
    return expandKeysWithSymmetry([hoveredFaceKey]);
  }, [hoveredFaceKey, expandKeysWithSymmetry, isDrawTool, tool]);

  const symbolBBox = useMemo(
    () => (project.portfolioMode ? computeSymbolBBox(project, graph) : null),
    [project, graph],
  );

  const cursorClass =
    tool === 'pan' || spacePressed
      ? 'cursor-grab active:cursor-grabbing'
      : isDrawTool
        ? 'cursor-crosshair'
        : 'cursor-pointer';

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  return (
    <div
      ref={containerRef}
      onWheel={handleWheel}
      className="relative flex-1 h-full overflow-hidden bg-[var(--canvas-bg)] select-none"
    >
      {/* Subtle engineering dot matrix background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-45"
        style={{
          backgroundImage: 'radial-gradient(var(--border-strong) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      />

      {/* Interactive pan/zoom stage */}
      <div
        className="w-full h-full flex items-center justify-center p-4 sm:p-8"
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
          className={`w-full h-full max-w-[720px] max-h-[720px] rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-[0_14px_42px_var(--shadow-tint)] touch-none ${cursorClass}`}
        >
          {/* Reference sketch underlay */}
          {project.reference && project.reference.visible && (
            <image
              href={project.reference.dataUrl}
              x={ARTBOARD_CENTER - (420 * project.reference.scale) + project.reference.offsetX}
              y={ARTBOARD_CENTER - (420 * project.reference.scale) + project.reference.offsetY}
              width={840 * project.reference.scale}
              height={840 * project.reference.scale}
              opacity={project.reference.opacity}
              preserveAspectRatio="xMidYMid meet"
              pointerEvents="none"
            />
          )}

          {/* Symmetry guide axes when live symmetry is enabled */}
          {project.symmetry !== 'none' && (
            <g pointerEvents="none" stroke="#EA581D" strokeOpacity="0.45" strokeWidth="1.5" strokeDasharray="8 6">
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

          {/* Sculpted merged shapes */}
          <g id="active-shapes">
            {renderedShapes.map((shape) => (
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
                  strokeOpacity={project.portfolioMode ? 0.34 : 1}
                  strokeWidth={project.portfolioMode ? 1.4 : 1.5}
                />
              ))}
            </g>
          )}

          {/* Portfolio dimension guides & anchors */}
          {project.portfolioMode && symbolBBox && (
            <g pointerEvents="none">
              <rect
                x={symbolBBox.minX}
                y={symbolBBox.minY}
                width={symbolBBox.width}
                height={symbolBBox.height}
                fill="none"
                stroke="#EA581D"
                strokeWidth="1.4"
                strokeDasharray="6 5"
              />
              <text
                x={symbolBBox.minX + symbolBBox.width / 2}
                y={Math.max(28, symbolBBox.minY - 12)}
                textAnchor="middle"
                fill="#EA581D"
                fontSize="16"
                fontFamily="JetBrains Mono, monospace"
              >
                {Math.round(symbolBBox.width)} x {Math.round(symbolBBox.height)} u
              </text>
            </g>
          )}

          {/* Snap / anchor nodes */}
          {(project.showSnapNodes || project.portfolioMode || isDrawTool) && (
            <g pointerEvents="none">
              {graph.snapNodes.slice(0, 180).map((n, idx) => (
                <circle
                  key={idx}
                  cx={n.x}
                  cy={n.y}
                  r={project.portfolioMode ? 3.4 : isDrawTool ? 3.2 : 2.1}
                  fill="var(--surface)"
                  stroke={project.portfolioMode || isDrawTool ? '#EA581D' : 'var(--ink-muted)'}
                  strokeOpacity={project.portfolioMode || isDrawTool ? 0.85 : 0.45}
                  strokeWidth="1.3"
                />
              ))}
            </g>
          )}

          {/* Live hover highlight on planar cells */}
          {hoverKeys.length > 0 && (
            <g pointerEvents="none">
              {hoverKeys.map((k) => {
                const face = graph.faceByKey.get(k);
                if (!face) return null;
                const isSub = tool === 'eraser' || altPressed;
                return (
                  <path
                    key={k}
                    d={face.svgPath}
                    fill={isSub ? '#DC2626' : '#EA581D'}
                    fillOpacity="0.24"
                    stroke={isSub ? '#DC2626' : '#EA581D'}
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
            <circle
              cx={snapPreview.x}
              cy={snapPreview.y}
              r="11"
              fill="none"
              stroke="#EA581D"
              strokeWidth="2.5"
              pointerEvents="none"
            />
          )}
        </svg>
      </div>

      {/* Empty canvas subtle onboarding helper */}
      {project.shapes.length === 0 && (
        <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full bg-[var(--surface)]/92 border border-[var(--border)] text-xs font-medium text-[var(--ink-muted)] shadow-sm whitespace-nowrap">
          {t.studio.emptySymbolHint}
        </div>
      )}

      {/* Bottom canvas telemetry + zoom controls (Toolcraft style) */}
      <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
        <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--surface)]/92 border border-[var(--border)] text-[11px] font-mono-tech text-[var(--ink-muted)] pointer-events-auto">
          <span>
            {graph.faces.length} {t.studio.panels.regionsCount}
          </span>
          <span className="opacity-40">|</span>
          <span>
            {project.shapes.length} {t.studio.panels.shapesCount}
          </span>
        </div>

        <div className="ml-auto flex items-center gap-1 p-1 rounded-full bg-[var(--surface)]/95 border border-[var(--border)] shadow-sm pointer-events-auto">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.45, Number((z / 1.2).toFixed(2))))}
            aria-label="Zoom out"
            className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--ink)] hover:bg-[var(--surface-subtle)] cursor-pointer"
          >
            <Minus size={14} weight="bold" />
          </button>
          <span className="px-2 text-xs font-mono-tech text-[var(--ink)] min-w-[46px] text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(4.5, Number((z * 1.2).toFixed(2))))}
            aria-label="Zoom in"
            className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--ink)] hover:bg-[var(--surface-subtle)] cursor-pointer"
          >
            <Plus size={14} weight="bold" />
          </button>
          <button
            type="button"
            onClick={resetView}
            title={t.studio.zoomFit}
            aria-label={t.studio.zoomFit}
            className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-subtle)] cursor-pointer"
          >
            <ArrowsOutSimple size={14} weight="bold" />
          </button>
        </div>
      </div>
    </div>
  );
}
