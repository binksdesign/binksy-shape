import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Cube, Minus, Plus } from '@phosphor-icons/react';
import type {
  Language,
  PerspectiveConfig,
  Point2D,
  PrimitiveShape,
  ProjectDocument,
  StudioTool,
  ThemeMode,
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
import { computeDestinationQuad, isPerspectiveActive } from '@/engine/perspective';
import { makeId } from '@/storage/projectStore';
import { useCanvasViewportZoom } from '@/hooks/useCanvasViewportZoom';
import { Tooltip } from './Tooltip';

interface SymbolCanvasProps {
  project: ProjectDocument;
  graph: PlanarGraph;
  tool: StudioTool;
  language: Language;
  theme: ThemeMode;
  inspectorOpen: boolean;
  onMergeFaces: (faceKeys: string[]) => void;
  onSubtractFaces: (faceKeys: string[]) => void;
  onPaintFaces: (faceKeys: string[]) => void;
  onAddPrimitive: (prim: PrimitiveShape) => void;
  onUpdatePerspective: (next: PerspectiveConfig, recordHistory?: boolean) => void;
  onSelectPerspectiveTool: () => void;
}

export function SymbolCanvas({
  project,
  graph,
  tool,
  language,
  theme,
  inspectorOpen,
  onMergeFaces,
  onSubtractFaces,
  onPaintFaces,
  onAddPrimitive,
  onUpdatePerspective,
  onSelectPerspectiveTool,
}: SymbolCanvasProps) {
  const t = TRANSLATIONS[language];
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const { zoom, pan, setPan, zoomByFactor, resetView } = useCanvasViewportZoom({
    containerRef,
    stageRef,
    minZoom: 0.35,
    maxZoom: 8,
  });
  const [spacePressed, setSpacePressed] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [altPressed, setAltPressed] = useState(false);

  const [hoveredFaceKey, setHoveredFaceKey] = useState<string | null>(null);
  const [snapPreview, setSnapPreview] = useState<Point2D | null>(null);
  const [dragTrail, setDragTrail] = useState<Point2D[]>([]);
  const [dragFaceKeys, setDragFaceKeys] = useState<string[]>([]);
  const [dragIsSubtract, setDragIsSubtract] = useState(false);

  const [drawStart, setDrawStart] = useState<Point2D | null>(null);
  const [drawCurrent, setDrawCurrent] = useState<Point2D | null>(null);

  const [draggingCornerIdx, setDraggingCornerIdx] = useState<number | null>(null);
  const cornerDragOriginRef = useRef<{
    startPt: Point2D;
    origCorner: Point2D;
    hw: number;
    hh: number;
  } | null>(null);

  const spacePressedRef = useRef(false);
  const isPanningRef = useRef(false);
  const panOriginRef = useRef({ clientX: 0, clientY: 0, panX: 0, panY: 0 });
  const activeBuilderDragRef = useRef(false);
  const activePaintDragRef = useRef(false);
  const dragTrailRef = useRef<Point2D[]>([]);
  const dragFaceKeysRef = useRef<string[]>([]);
  const dragIsSubtractRef = useRef(false);
  const dragStartFaceKeyRef = useRef<string | null>(null);
  const dragStartWasFilledRef = useRef(false);
  const dragCrossedMultipleRef = useRef(false);

  useEffect(() => {
    const isTextEditableTarget = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      if (target.isContentEditable) return true;
      if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true;
      if (target instanceof HTMLInputElement) {
        const nonTextTypes = new Set(['button', 'submit', 'reset', 'checkbox', 'radio', 'range', 'color', 'file']);
        return !nonTextTypes.has(target.type);
      }
      return false;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !isTextEditableTarget(e.target)) {
        e.preventDefault();
        if (!spacePressedRef.current) {
          spacePressedRef.current = true;
          setSpacePressed(true);
          setHoveredFaceKey(null);
        }
      }
      if (e.key === 'Alt') setAltPressed(true);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        if (!isTextEditableTarget(e.target)) {
          e.preventDefault();
        }
        spacePressedRef.current = false;
        setSpacePressed(false);
      }
      if (e.key === 'Alt') setAltPressed(false);
    };

    const onWindowBlur = () => {
      spacePressedRef.current = false;
      setSpacePressed(false);
      setAltPressed(false);
      if (isPanningRef.current) {
        isPanningRef.current = false;
        setIsPanning(false);
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('blur', onWindowBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, []);

  const filledFaceKeys = useMemo(() => {
    const set = new Set<string>();
    for (const s of project.shapes) {
      for (const k of s.faceKeys) set.add(k);
    }
    return set;
  }, [project.shapes]);

  const perspActive = isPerspectiveActive(project.perspective);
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

  const beginPan = useCallback(
    (clientX: number, clientY: number, targetEl?: HTMLElement | SVGElement | null, pointerId?: number) => {
      if (targetEl && pointerId !== undefined) {
        try {
          targetEl.setPointerCapture(pointerId);
        } catch {
          // ignore synthetic events
        }
      }
      isPanningRef.current = true;
      setIsPanning(true);
      panOriginRef.current = {
        clientX,
        clientY,
        panX: pan.x,
        panY: pan.y,
      };
    },
    [pan.x, pan.y],
  );

  const handleContainerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, input, select, textarea, a')) return;
    if (tool === 'pan' || spacePressedRef.current || spacePressed || e.button === 1) {
      e.preventDefault();
      beginPan(e.clientX, e.clientY, e.currentTarget, e.pointerId);
    }
  };

  const handleContainerPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isPanningRef.current) return;
    const dx = e.clientX - panOriginRef.current.clientX;
    const dy = e.clientY - panOriginRef.current.clientY;
    setPan({ x: panOriginRef.current.panX + dx, y: panOriginRef.current.panY + dy });
  };

  const handleContainerPointerUp = () => {
    if (isPanningRef.current) {
      isPanningRef.current = false;
      setIsPanning(false);
    }
  };

  const handleCornerPointerDown = (cornerIdx: number, e: React.PointerEvent) => {
    if (tool === 'pan' || spacePressedRef.current || spacePressed || e.button === 1) {
      return;
    }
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
    if (tool === 'pan' || spacePressedRef.current || spacePressed || e.button === 1) {
      e.preventDefault();
      e.stopPropagation();
      beginPan(e.clientX, e.clientY, e.currentTarget, e.pointerId);
      return;
    }

    try {
      (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }

    if (tool === 'perspective') return;

    const pt = clientToArtboard(e.clientX, e.clientY);

    if (isDrawTool) {
      const snapped = getSnappedPoint(pt);
      setDrawStart(snapped);
      setDrawCurrent(snapped);
      return;
    }

    const face = hitTestFace(graph, pt);
    if (tool === 'livePaint') {
      activePaintDragRef.current = true;
      dragIsSubtractRef.current = false;
      dragTrailRef.current = [pt];
      const initialKeys = face ? expandKeysWithSymmetry([face.key]) : [];
      dragFaceKeysRef.current = initialKeys;
      setDragIsSubtract(false);
      setDragTrail([pt]);
      setDragFaceKeys(initialKeys);
      return;
    }

    if (tool === 'shapeBuilder' || tool === 'eraser') {
      const explicitSubtract = tool === 'eraser' || e.altKey || altPressed;
      const startWasFilled = !!(face && filledFaceKeys.has(face.key));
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

    if (activePaintDragRef.current) {
      const nextTrail = [...dragTrailRef.current, pt];
      dragTrailRef.current = nextTrail;
      const crossed = collectFacesAlongPolyline(graph, nextTrail).map((f) => f.key);
      const expanded = expandKeysWithSymmetry(crossed);
      dragFaceKeysRef.current = expanded;
      setDragTrail(nextTrail);
      setDragFaceKeys(expanded);
      return;
    }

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
      setIsPanning(false);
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

    if (activePaintDragRef.current) {
      activePaintDragRef.current = false;
      const keysToCommit = dragFaceKeysRef.current;
      dragTrailRef.current = [];
      dragFaceKeysRef.current = [];
      setDragTrail([]);
      setDragFaceKeys([]);
      if (keysToCommit.length > 0) {
        onPaintFaces(keysToCommit);
      }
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
        if (isSub) onSubtractFaces(keysToCommit);
        else onMergeFaces(keysToCommit);
      }
    }
  };

  const gridPaths = useMemo(() => graph.curves.map(curveToSvgPath), [graph.curves]);

  const hoverKeys = useMemo(() => {
    if (
      !hoveredFaceKey ||
      activeBuilderDragRef.current ||
      activePaintDragRef.current ||
      isDrawTool ||
      tool === 'pan' ||
      spacePressed ||
      isPanning ||
      tool === 'perspective'
    ) {
      return [];
    }
    return expandKeysWithSymmetry([hoveredFaceKey]);
  }, [hoveredFaceKey, expandKeysWithSymmetry, isDrawTool, tool, spacePressed, isPanning]);

  const hoverIsDelete =
    tool === 'eraser' ||
    altPressed ||
    (tool === 'shapeBuilder' && hoveredFaceKey !== null && filledFaceKeys.has(hoveredFaceKey));

  const isLightActiveColor =
    project.activeColor.toLowerCase() === '#ffffff' ||
    project.activeColor.toLowerCase() === '#f4f4f2' ||
    project.activeColor.toLowerCase() === '#f1f1ed';
  const paintStrokeColor = isLightActiveColor ? '#EA581D' : project.activeColor;

  const panModeActive = tool === 'pan' || spacePressed;
  const cursorClass = isPanning
    ? 'cursor-grabbing'
    : panModeActive
      ? 'cursor-grab active:cursor-grabbing'
      : isDrawTool
        ? 'cursor-crosshair'
        : tool === 'perspective'
          ? 'cursor-default'
          : 'cursor-pointer';

  const containerCursorClass = isPanning
    ? 'cursor-grabbing'
    : panModeActive
      ? 'cursor-grab'
      : '';

  // Keep grid strokes and snap node dots crisp at high zoom levels (up to 800%)
  const zoomStrokeScale = 1 / Math.pow(Math.max(1, zoom), 0.55);
  // Thin dense construction lines at overview scale and reveal detail on zoom.
  const gridClarity = Math.min(1, Math.max(0.68, Math.sqrt(100 * zoom / Math.max(1, graph.snapNodes.length))));
  const gridStrokeWidth = roundN((project.portfolioMode ? 1.3 : 1.4 * gridClarity) * zoomStrokeScale, 2);
  const snapDotRadius = roundN((project.portfolioMode || isDrawTool ? 3.2 : 1.8 * gridClarity) * zoomStrokeScale, 2);
  const snapDotStrokeWidth = roundN(1.2 * zoomStrokeScale, 2);

  return (
    <div
      ref={containerRef}
      onPointerDown={handleContainerPointerDown}
      onPointerMove={handleContainerPointerMove}
      onPointerUp={handleContainerPointerUp}
      onPointerCancel={handleContainerPointerUp}
      className={`relative flex-1 h-full overflow-hidden bg-[var(--canvas-bg)] select-none touch-none ${containerCursorClass}`}
    >
      {/* Untransformed centering stage (provides exact zoom-around-cursor origin) */}
      <div
        ref={stageRef}
        className={`w-full h-full flex items-center justify-center pt-16 pb-16 px-6 sm:px-20 transition-[padding] duration-200 ${
          inspectorOpen ? 'lg:pr-[332px]' : 'lg:pr-20'
        }`}
      >
        {/* Only this inner canvas layer transforms — UI chrome is completely locked */}
        <div
          className="w-full h-full flex items-center justify-center will-change-transform"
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
          className={`w-full h-full max-w-[660px] max-h-[660px] rounded-[28px] surface-card touch-none ${cursorClass}`}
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

          {/* Symmetry guide axes */}
          {project.symmetry !== 'none' && project.showGrid && tool !== 'perspective' && (
            <g pointerEvents="none" stroke="#EA581D" strokeOpacity="0.4" strokeWidth="1.4" strokeDasharray="8 6">
              {(project.symmetry === 'mirrorX' || project.symmetry === 'quad' || project.symmetry === 'radial4') && (
                <line x1={ARTBOARD_CENTER} y1={28} x2={ARTBOARD_CENTER} y2={ARTBOARD_SIZE - 28} />
              )}
              {(project.symmetry === 'mirrorY' || project.symmetry === 'quad' || project.symmetry === 'radial4') && (
                <line x1={28} y1={ARTBOARD_CENTER} x2={ARTBOARD_SIZE - 28} y2={ARTBOARD_CENTER} />
              )}
              {(project.symmetry === 'radial6' || project.symmetry === 'radial8') &&
                Array.from({ length: project.symmetry === 'radial6' ? 3 : 4 }).map((_, i, arr) => {
                  const a = (Math.PI * i) / arr.length;
                  return (
                    <line
                      key={i}
                      x1={ARTBOARD_CENTER - Math.cos(a) * 465}
                      y1={ARTBOARD_CENTER - Math.sin(a) * 465}
                      x2={ARTBOARD_CENTER + Math.cos(a) * 465}
                      y2={ARTBOARD_CENTER + Math.sin(a) * 465}
                    />
                  );
                })}
            </g>
          )}

          {/* Sculpted merged shapes (dark monochrome adapts cleanly on dark artboard for legibility) */}
          <g id="active-shapes">
            {symbolGeom.paths.map((shape) => {
              const lc = shape.fill.toLowerCase();
              const displayFill =
                theme === 'dark' &&
                (lc === '#000000' || lc === '#111111' || lc === '#141518' || lc === '#161618')
                  ? '#F3F4F6'
                  : shape.fill;
              return (
                <path
                  key={shape.id}
                  d={shape.d}
                  fill={displayFill}
                  fillOpacity={project.portfolioMode ? shape.opacity * 0.88 : shape.opacity}
                  fillRule="evenodd"
                />
              );
            })}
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
                  strokeOpacity={tool === 'perspective' ? 0.12 : project.portfolioMode ? 0.3 : 1}
                  strokeWidth={gridStrokeWidth}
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
                strokeWidth="1.4"
                strokeDasharray="6 5"
              />
              <text
                x={symbolGeom.bbox.minX + symbolGeom.bbox.width / 2}
                y={Math.max(28, symbolGeom.bbox.minY - 12)}
                textAnchor="middle"
                fill="#EA581D"
                fontSize="15"
                fontFamily="Inter, sans-serif"
                fontWeight="500"
              >
                {Math.round(symbolGeom.bbox.width)} × {Math.round(symbolGeom.bbox.height)}
              </text>
            </g>
          )}

          {/* Snap / anchor nodes */}
          {((project.showGrid && project.showSnapNodes) || project.portfolioMode || isDrawTool) &&
            tool !== 'perspective' && (
              <g pointerEvents="none">
                {graph.snapNodes.map((n, idx) => (
                  <circle
                    key={idx}
                    cx={n.x}
                    cy={n.y}
                    r={snapDotRadius}
                    fill="var(--surface)"
                    stroke={project.portfolioMode || isDrawTool ? '#EA581D' : 'var(--ink-muted)'}
                    strokeOpacity={project.portfolioMode || isDrawTool ? 0.85 : 0.38}
                    strokeWidth={snapDotStrokeWidth}
                  />
                ))}
              </g>
            )}

          {/* Live hover highlight (per-cell active color for Paint Bucket, red = delete, orange = add/merge) */}
          {hoverKeys.length > 0 && (
            <g pointerEvents="none">
              {hoverKeys.map((k) => {
                const face = graph.faceByKey.get(k);
                if (!face) return null;
                const fillCol =
                  tool === 'livePaint'
                    ? project.activeColor
                    : hoverIsDelete
                      ? '#E5484D'
                      : '#EA581D';
                const strokeCol =
                  tool === 'livePaint'
                    ? paintStrokeColor
                    : hoverIsDelete
                      ? '#E5484D'
                      : '#EA581D';
                return (
                  <path
                    key={k}
                    d={face.svgPath}
                    fill={fillCol}
                    fillOpacity={tool === 'livePaint' ? '0.45' : hoverIsDelete ? '0.24' : '0.18'}
                    stroke={strokeCol}
                    strokeWidth="2.4"
                    fillRule="evenodd"
                  />
                );
              })}
            </g>
          )}

          {/* Live Shape Builder / Per-Cell Paint Bucket drag selection preview */}
          {dragFaceKeys.length > 0 && (
            <g pointerEvents="none">
              {dragFaceKeys.map((k) => {
                const face = graph.faceByKey.get(k);
                if (!face) return null;
                const fillCol =
                  tool === 'livePaint'
                    ? project.activeColor
                    : dragIsSubtract
                      ? '#E5484D'
                      : '#EA581D';
                const strokeCol =
                  tool === 'livePaint'
                    ? paintStrokeColor
                    : dragIsSubtract
                      ? '#E5484D'
                      : '#EA581D';
                return (
                  <path
                    key={k}
                    d={face.svgPath}
                    fill={fillCol}
                    fillOpacity={tool === 'livePaint' ? '0.68' : '0.34'}
                    stroke={strokeCol}
                    strokeWidth="2.6"
                    fillRule="evenodd"
                  />
                );
              })}
            </g>
          )}

          {/* Shape Builder / Paint Bucket swipe trail */}
          {dragTrail.length > 1 && (
            <polyline
              points={dragTrail.map((p) => `${roundN(p.x)},${roundN(p.y)}`).join(' ')}
              fill="none"
              stroke={
                tool === 'livePaint'
                  ? paintStrokeColor
                  : dragIsSubtract
                    ? '#E5484D'
                    : '#EA581D'
              }
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="9 8"
              pointerEvents="none"
            />
          )}

          {/* Live magnetic primitive drawing preview */}
          {drawStart && drawCurrent && (
            <g pointerEvents="none" stroke="#EA581D" strokeWidth="2.2" fill="rgba(234,88,29,0.07)">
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

          {/* Soft circular magnetic snap ring */}
          {snapPreview && (
            <circle
              cx={snapPreview.x}
              cy={snapPreview.y}
              r="8"
              fill="rgba(234,88,29,0.12)"
              stroke="#EA581D"
              strokeWidth="2.2"
              pointerEvents="none"
            />
          )}

          {/* Clean 4-corner Perspective Cage with soft circular handles */}
          {tool === 'perspective' && project.shapes.length > 0 && (
            <g id="perspective-cage">
              <polygon
                points={perspQuad.map((p) => `${roundN(p.x)},${roundN(p.y)}`).join(' ')}
                fill="none"
                stroke="#EA581D"
                strokeWidth="2"
                strokeDasharray="7 6"
                pointerEvents="none"
              />
              <line
                x1={perspQuad[0].x}
                y1={perspQuad[0].y}
                x2={perspQuad[2].x}
                y2={perspQuad[2].y}
                stroke="#EA581D"
                strokeOpacity="0.22"
                strokeWidth="1.2"
                pointerEvents="none"
              />
              <line
                x1={perspQuad[1].x}
                y1={perspQuad[1].y}
                x2={perspQuad[3].x}
                y2={perspQuad[3].y}
                stroke="#EA581D"
                strokeOpacity="0.22"
                strokeWidth="1.2"
                pointerEvents="none"
              />
              {perspQuad.map((pt, idx) => (
                <g
                  key={idx}
                  onPointerDown={(e) => handleCornerPointerDown(idx, e)}
                  className="cursor-move"
                >
                  <circle cx={pt.x} cy={pt.y} r="18" fill="transparent" />
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r="8.5"
                    fill={draggingCornerIdx === idx ? '#EA581D' : '#FFFFFF'}
                    stroke="#EA581D"
                    strokeWidth="2.6"
                  />
                </g>
              ))}
            </g>
          )}
        </svg>
        </div>
      </div>

      {/* Whisper-quiet empty hint (no border, no box, disappears as soon as you draw) */}
      {project.shapes.length === 0 ? (
        <p
          className={`pointer-events-none absolute bottom-5 left-1/2 -translate-x-1/2 text-[12px] text-[var(--ink-muted)]/80 whitespace-nowrap transition-[margin] duration-200 ${
            inspectorOpen ? 'lg:-ml-[148px]' : ''
          }`}
        >
          {t.studio.emptySymbolHint}
        </p>
      ) : (
        perspActive &&
        tool !== 'perspective' &&
        project.showGrid && (
          <button
            type="button"
            onClick={onSelectPerspectiveTool}
            className={`btn-soft absolute bottom-5 left-1/2 -translate-x-1/2 h-8 px-3.5 rounded-full surface-float text-[12px] font-medium text-[var(--ink)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-[margin] duration-200 ${
              inspectorOpen ? 'lg:-ml-[148px]' : ''
            }`}
          >
            <Cube size={14} weight="regular" className="text-[var(--accent)]" />
            <span>{t.studio.perspective.activeBanner}</span>
          </button>
        )
      )}

      {/* Compact borderless floating Zoom pill */}
      <div
        className={`absolute bottom-5 z-20 flex items-center gap-0.5 p-1 rounded-full surface-float transition-[right] duration-200 ${
          inspectorOpen ? 'right-5 lg:right-[336px]' : 'right-5'
        }`}
      >
        <Tooltip label={t.studio.zoomOut} placement="top">
          <button
            type="button"
            onClick={() => zoomByFactor(1 / 1.25)}
            aria-label={t.studio.zoomOut}
            className="btn-soft w-7 h-7 rounded-full flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-subtle)] cursor-pointer"
          >
            <Minus size={13} weight="regular" />
          </button>
        </Tooltip>

        <Tooltip label={t.studio.zoomFit} placement="top">
          <button
            type="button"
            onClick={resetView}
            aria-label={t.studio.zoomFit}
            className="btn-soft h-7 px-2 rounded-full num-tabular text-[11.5px] font-medium text-[var(--ink)] hover:bg-[var(--surface-subtle)] cursor-pointer min-w-[44px]"
          >
            {Math.round(zoom * 100)}%
          </button>
        </Tooltip>

        <Tooltip label={t.studio.zoomIn} placement="top">
          <button
            type="button"
            onClick={() => zoomByFactor(1.25)}
            aria-label={t.studio.zoomIn}
            className="btn-soft w-7 h-7 rounded-full flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-subtle)] cursor-pointer"
          >
            <Plus size={13} weight="regular" />
          </button>
        </Tooltip>
      </div>
    </div>
  );
}
