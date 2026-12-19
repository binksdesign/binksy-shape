import { snapAxis } from '@/engine/compositions';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Magnet, Minus, Plus } from '@phosphor-icons/react';
import type { Language, LockupConfig, ProjectDocument } from '@/types/project';
import { TRANSLATIONS } from '@/i18n/translations';
import { roundN } from '@/engine/geometry';
import { buildSymbolGeometry, computeLockupLayout } from '@/engine/exportEngine';
import { ensureGoogleFontLoaded } from '@/engine/googleFonts';
import {
  clampNumber,
  inferAssemblyPresetFromLockup,
  LOCKUP_RATIO_BOUNDS,
} from '@/engine/lockupPresets';
import type { PlanarGraph } from '@/engine/planarBuilder';
import { arcadeSynth } from '@/audio/arcadeSynth';
import { useCanvasViewportZoom } from '@/hooks/useCanvasViewportZoom';
import { Tooltip } from './Tooltip';

export type LockupSelectableTarget = 'symbol' | 'brand' | 'baseline';

interface LockupCanvasProps {
  project: ProjectDocument;
  graph: PlanarGraph;
  language: Language;
  inspectorOpen: boolean;
  snapEnabled: boolean;
  onToggleSnap: () => void;
  selectedTarget: LockupSelectableTarget | null;
  onSelectTarget: (target: LockupSelectableTarget | null) => void;
  onUpdateLockup: (patch: Partial<LockupConfig>) => void;
}

interface SelectionBox {
  x: number;
  y: number;
  width: number;
  height: number;
}



export function LockupCanvas({
  project,
  graph,
  language,
  inspectorOpen,
  snapEnabled,
  onToggleSnap,
  selectedTarget,
  onSelectTarget,
  onUpdateLockup,
}: LockupCanvasProps) {
  const t = TRANSLATIONS[language];
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const brandTextRef = useRef<SVGTextElement>(null);
  const baselineTextRef = useRef<SVGTextElement>(null);

  const [draggingTarget, setDraggingTarget] = useState<LockupSelectableTarget | null>(null);
  const [resizingLockup, setResizingLockup] = useState(false);
  const [fontMetricsTick, setFontMetricsTick] = useState(0);
  const [snapGuideX, setSnapGuideX] = useState<number | null>(null);
  const [snapGuideY, setSnapGuideY] = useState<number | null>(null);
  const [selectionBox, setSelectionBox] = useState<SelectionBox | null>(null);
  const { zoom, pan, setPan, zoomByFactor, resetView } = useCanvasViewportZoom({
    containerRef,
    stageRef,
    minZoom: 0.35,
    maxZoom: 6,
  });
  const [spacePressed, setSpacePressed] = useState(false);
  const [isPanning, setIsPanning] = useState(false);

  const spacePressedRef = useRef(false);
  const isPanningRef = useRef(false);
  const panOriginRef = useRef({ clientX: 0, clientY: 0, panX: 0, panY: 0 });

  const dragStartRef = useRef({
    clientX: 0,
    clientY: 0,
    origX: 0,
    origY: 0,
  });

  const resizeStartRef = useRef({
    centerX: 0,
    centerY: 0,
    startDist: 1,
    origScale: 1,
  });

  const { lockup } = project;
  const lockupRef = useRef(lockup);
  lockupRef.current = lockup;
  const selectedTargetRef = useRef(selectedTarget);
  selectedTargetRef.current = selectedTarget;

  useEffect(() => {
    const isTextEditableTarget = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      if (target.isContentEditable) return true;
      if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true;
      if (target instanceof HTMLInputElement) {
        const nonTextTypes = new Set(['button', 'submit', 'reset', 'checkbox', 'radio', 'color', 'file']);
        return !nonTextTypes.has(target.type);
      }
      return false;
    };

    const isFontPickerTarget = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      return Boolean(target.closest('[data-font-list]'));
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !isTextEditableTarget(e.target)) {
        e.preventDefault();
        if (!spacePressedRef.current) {
          spacePressedRef.current = true;
          setSpacePressed(true);
        }
        return;
      }

      if (e.key === 'Escape' && !isTextEditableTarget(e.target) && selectedTargetRef.current !== null) {
        onSelectTarget(null);
        return;
      }

      if (
        (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowDown') &&
        selectedTargetRef.current !== null &&
        !isTextEditableTarget(e.target) &&
        !isFontPickerTarget(e.target)
      ) {
        // Also ignore if focus is on a range slider so slider adjustments stay untouched
        if (e.target instanceof HTMLInputElement && e.target.type === 'range') return;

        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        const cur = lockupRef.current;
        const target = selectedTargetRef.current;

        if (target === 'symbol') {
          onUpdateLockup({
            symbolOffsetX: (cur.symbolOffsetX ?? 0) + dx,
            symbolOffsetY: (cur.symbolOffsetY ?? 0) + dy,
          });
        } else if (target === 'brand') {
          onUpdateLockup({
            textOffsetX: cur.textOffsetX + dx,
            textOffsetY: cur.textOffsetY + dy,
          });
        } else if (target === 'baseline') {
          onUpdateLockup({
            baselineOffsetX: cur.baselineOffsetX + dx,
            baselineOffsetY: cur.baselineOffsetY + dy,
          });
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        if (!isTextEditableTarget(e.target)) {
          e.preventDefault();
        }
        spacePressedRef.current = false;
        setSpacePressed(false);
      }
    };

    const onWindowBlur = () => {
      spacePressedRef.current = false;
      setSpacePressed(false);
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
  }, [onSelectTarget, onUpdateLockup]);

  const handleContainerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, input, select, textarea, a')) return;
    if (spacePressedRef.current || spacePressed || e.button === 1) {
      e.preventDefault();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      isPanningRef.current = true;
      setIsPanning(true);
      panOriginRef.current = {
        clientX: e.clientX,
        clientY: e.clientY,
        panX: pan.x,
        panY: pan.y,
      };
      return;
    }

    // Clicking empty background outside SVG elements deselects
    if (!target?.closest('[data-lockup-item]')) {
      onSelectTarget(null);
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

  useEffect(() => {
    ensureGoogleFontLoaded(lockup.brandName.fontFamily, [300, 400, 500, 600, 700, 800, 900]);
  }, [lockup.brandName.fontFamily]);

  useEffect(() => {
    if (lockup.showBaseline) {
      ensureGoogleFontLoaded(lockup.baseline.fontFamily, [300, 400, 500, 600, 700, 800, 900]);
    }
  }, [lockup.baseline.fontFamily, lockup.showBaseline]);

  // Re-measure exact font cap-height & advance widths as soon as newly loaded web/local fonts settle
  useEffect(() => {
    if (typeof document === 'undefined' || !('fonts' in document)) return;
    let active = true;
    const bump = () => {
      if (active) setFontMetricsTick((n) => n + 1);
    };
    document.fonts.ready.then(bump).catch(() => {});
    document.fonts.addEventListener?.('loadingdone', bump);
    return () => {
      active = false;
      document.fonts.removeEventListener?.('loadingdone', bump);
    };
  }, [lockup.brandName.fontFamily, lockup.brandName.fontWeight, lockup.baseline.fontFamily]);

  const { paths: symbolPaths, bbox } = useMemo(
    () => buildSymbolGeometry(project, graph, true),
    [project, graph],
  );
  const layout = useMemo(
    () => computeLockupLayout(project, undefined, bbox),
    [project, bbox, fontMetricsTick],
  );

  const symScale = Math.min(
    layout.symbolWidth / Math.max(bbox.width, 1),
    layout.symbolHeight / Math.max(bbox.height, 1),
  );
  const symCenterOffsetX = (layout.symbolWidth - bbox.width * symScale) / 2;
  const symCenterOffsetY = (layout.symbolHeight - bbox.height * symScale) / 2;
  const symTransform = `translate(${roundN(layout.symbolX + symCenterOffsetX)} ${roundN(layout.symbolY + symCenterOffsetY)}) scale(${roundN(symScale, 4)}) translate(${roundN(-bbox.minX)} ${roundN(-bbox.minY)})`;
  const activeAssemblyPreset = inferAssemblyPresetFromLockup(lockup);
  const isHorizontalLayout = lockup.placement === 'right' || lockup.placement === 'left';

  const showName = layout.nameLines.length > 0;
  const showBase = layout.baselineLines.length > 0;

  // Clear selection if baseline was hidden while selected
  useEffect(() => {
    if (selectedTarget === 'baseline' && !showBase) {
      onSelectTarget(null);
    }
  }, [selectedTarget, showBase, onSelectTarget]);

  // Measure tight selection bounding box in SVG coordinates
  useLayoutEffect(() => {
    if (!selectedTarget) {
      setSelectionBox(null);
      return;
    }
    if (selectedTarget === 'symbol') {
      const w = symbolPaths.length > 0 ? bbox.width * symScale : layout.symbolWidth;
      const h = symbolPaths.length > 0 ? bbox.height * symScale : layout.symbolHeight;
      const x = symbolPaths.length > 0 ? layout.symbolX + symCenterOffsetX : layout.symbolX;
      const y = symbolPaths.length > 0 ? layout.symbolY + symCenterOffsetY : layout.symbolY;
      setSelectionBox({ x: x - 12, y: y - 12, width: w + 24, height: h + 24 });
      return;
    }

    const el = selectedTarget === 'brand' ? brandTextRef.current : baselineTextRef.current;
    if (!el) {
      setSelectionBox(null);
      return;
    }
    try {
      const box = el.getBBox();
      if (box.width > 0 || box.height > 0) {
        setSelectionBox({
          x: box.x - 12,
          y: box.y - 8,
          width: box.width + 24,
          height: box.height + 16,
        });
      }
    } catch {
      setSelectionBox(null);
    }
  }, [
    selectedTarget,
    layout,
    symbolPaths.length,
    bbox,
    symScale,
    symCenterOffsetX,
    symCenterOffsetY,
    lockup.brandName,
    lockup.baseline,
  ]);

  const startProportionalResize = (e: React.PointerEvent) => {
    if (spacePressedRef.current || spacePressed || e.button === 1 || !svgRef.current) {
      return;
    }
    e.stopPropagation();
    const matrix = svgRef.current.getScreenCTM();
    if (!matrix) return;
    const { x: pointerSvgX, y: pointerSvgY } = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
    const cx = layout.lockupBounds.x + layout.lockupBounds.width / 2;
    const cy = layout.lockupBounds.y + layout.lockupBounds.height / 2;
    const startDist = Math.max(24, Math.hypot(pointerSvgX - cx, pointerSvgY - cy));

    try {
      svgRef.current.setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic events
    }

    setResizingLockup(true);
    resizeStartRef.current = {
      centerX: cx,
      centerY: cy,
      startDist,
      origScale: lockup.symbolScale || 1,
    };
  };

  const startDrag = (target: LockupSelectableTarget, e: React.PointerEvent) => {
    if (spacePressedRef.current || spacePressed || e.button === 1) {
      return;
    }
    e.stopPropagation();

    // Blur any sidebar input / font list so arrow keys immediately nudge this element
    const activeEl = document.activeElement as HTMLElement | null;
    if (activeEl && typeof activeEl.blur === 'function') {
      activeEl.blur();
    }

    onSelectTarget(target);

    try {
      svgRef.current?.setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic events
    }
    setDraggingTarget(target);
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      origX:
        target === 'symbol'
          ? (lockup.symbolOffsetX ?? 0)
          : target === 'brand'
            ? lockup.textOffsetX
            : lockup.baselineOffsetX,
      origY:
        target === 'symbol'
          ? (lockup.symbolOffsetY ?? 0)
          : target === 'brand'
            ? lockup.textOffsetY
            : lockup.baselineOffsetY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (resizingLockup && svgRef.current) {
      const matrix = svgRef.current.getScreenCTM();
      if (!matrix) return;
      const { x: pointerSvgX, y: pointerSvgY } = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
      const dist = Math.max(
        16,
        Math.hypot(
          pointerSvgX - resizeStartRef.current.centerX,
          pointerSvgY - resizeStartRef.current.centerY,
        ),
      );
      const factor = dist / Math.max(1, resizeStartRef.current.startDist);
      const nextScale = clampNumber(
        Math.round(resizeStartRef.current.origScale * factor * 50) / 50,
        LOCKUP_RATIO_BOUNDS.globalScale.min,
        LOCKUP_RATIO_BOUNDS.globalScale.max,
      );
      onUpdateLockup({ symbolScale: nextScale });
      return;
    }

    if (!draggingTarget || !svgRef.current) return;
    // The SVG viewport can include letterboxing. Use its rendered transform.
    const matrix = svgRef.current.getScreenCTM();
    if (!matrix) return;
    const scaleX = 1 / matrix.a;
    const scaleY = 1 / matrix.d;
    let nextX = Math.round(dragStartRef.current.origX + (e.clientX - dragStartRef.current.clientX) * scaleX);
    let nextY = Math.round(dragStartRef.current.origY + (e.clientY - dragStartRef.current.clientY) * scaleY);

    let guideX: number | null = null;
    let guideY: number | null = null;
    const activeSnap = snapEnabled && !e.altKey;

    if (activeSnap) {
      const anchor = layout.align === 'start' ? 0 : layout.align === 'end' ? 1 : 0.5;
      const boxes = {
        symbol: { x: layout.symbolX, y: layout.symbolY, w: layout.symbolWidth, h: layout.symbolHeight,
          dx: lockup.symbolOffsetX ?? 0, dy: lockup.symbolOffsetY ?? 0 },
        brand: { x: layout.textAnchorX - anchor * layout.nameWidth, y: layout.nameY - layout.effectiveNameCapHeight,
          w: layout.nameWidth, h: layout.effectiveNameCapHeight + (layout.nameLines.length - 1) * layout.nameLineHeight,
          dx: lockup.textOffsetX, dy: lockup.textOffsetY },
        baseline: { x: layout.baselineX - anchor * layout.baselineWidth, y: layout.baselineY - layout.effectiveBaselineCapHeight,
          w: layout.baselineWidth, h: layout.effectiveBaselineCapHeight + (layout.baselineLines.length - 1) * layout.baselineLineHeight,
          dx: lockup.baselineOffsetX, dy: lockup.baselineOffsetY },
      };
      const box = boxes[draggingTarget];
      // The tagline moves with the name, so it cannot be its snap target.
      const refs = Object.entries(boxes).filter(([id, b]) =>
        id !== draggingTarget && b.w > 0 && !(id === 'baseline' && draggingTarget === 'brand'));
      const x = snapAxis(nextX, box.dx, box.x, box.w, layout.frameW,
        refs.map(([, b]) => [b.x, b.x + b.w/2, b.x + b.w]), 5 * scaleX);
      const y = snapAxis(nextY, box.dy, box.y, box.h, layout.frameH,
        refs.map(([, b]) => [b.y, b.y + b.h/2, b.y + b.h]), 5 * scaleY);
      nextX = x.offset;
      nextY = y.offset;
      guideX = x.guide;
      guideY = y.guide;
    }

    setSnapGuideX(guideX);
    setSnapGuideY(guideY);

    if (draggingTarget === 'symbol') {
      onUpdateLockup({ symbolOffsetX: nextX, symbolOffsetY: nextY });
    } else if (draggingTarget === 'brand') {
      onUpdateLockup({ textOffsetX: nextX, textOffsetY: nextY });
    } else {
      onUpdateLockup({ baselineOffsetX: nextX, baselineOffsetY: nextY });
    }
  };

  const endDrag = () => {
    setDraggingTarget(null);
    setResizingLockup(false);
    setSnapGuideX(null);
    setSnapGuideY(null);
  };

  const bounds = layout.lockupBounds;
  const outsideMargin = bounds.x < 40 || bounds.y < 40 ||
    bounds.x + bounds.width > layout.frameW - 40 || bounds.y + bounds.height > layout.frameH - 40;
  const selectedLabel =
    selectedTarget === 'symbol'
      ? t.studio.lockup.selectedSymbol
      : selectedTarget === 'brand'
        ? t.studio.lockup.selectedBrand
        : selectedTarget === 'baseline'
          ? t.studio.lockup.selectedBaseline
          : null;

  const selectedOffsets =
    selectedTarget === 'symbol'
      ? { x: lockup.symbolOffsetX ?? 0, y: lockup.symbolOffsetY ?? 0 }
      : selectedTarget === 'brand'
        ? { x: lockup.textOffsetX, y: lockup.textOffsetY }
        : selectedTarget === 'baseline'
          ? { x: lockup.baselineOffsetX, y: lockup.baselineOffsetY }
          : null;

  return (
    <div
      ref={containerRef}
      onPointerDown={handleContainerPointerDown}
      onPointerMove={handleContainerPointerMove}
      onPointerUp={handleContainerPointerUp}
      onPointerCancel={handleContainerPointerUp}
      className={`relative flex-1 h-full overflow-hidden bg-[var(--canvas-bg)] select-none touch-none ${
        isPanning ? 'cursor-grabbing' : spacePressed ? 'cursor-grab' : ''
      }`}
    >
      <div
        ref={stageRef}
        className={`w-full h-full flex flex-col items-center justify-center pt-16 pb-16 px-6 sm:px-14 transition-[padding] duration-200 ${
          inspectorOpen ? 'lg:pr-[332px]' : 'lg:pr-14'
        }`}
      >
      <div
        className="relative z-10 w-full max-w-[860px] flex flex-col items-center will-change-transform"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: 'center center',
        }}
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${layout.frameW} ${layout.frameH}`}
          onPointerDown={(e) => {
            if (spacePressedRef.current || spacePressed || e.button === 1) return;
            if (!(e.target as Element)?.closest?.('[data-lockup-item]')) {
              onSelectTarget(null);
            }
          }}
          onPointerMove={handlePointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          className={`w-full max-h-[68dvh] rounded-[28px] surface-card touch-none ${
            isPanning ? 'cursor-grabbing' : spacePressed ? 'cursor-grab' : ''
          }`}
          style={{ backgroundColor: lockup.backgroundColor }}
        >
          {lockup.showRatioFrame && (
            <g pointerEvents="none" stroke="#EA581D" strokeOpacity="0.24" strokeWidth="1.4" fill="none">
              <rect
                strokeOpacity={outsideMargin ? 0.9 : 0.24}
                strokeWidth={outsideMargin ? 3 : 1.4}
                x="40"
                y="40"
                width={layout.frameW - 80}
                height={layout.frameH - 80}
                rx="16"
                strokeDasharray="8 8"
              />
              <line x1={layout.frameW / 2} y1="24" x2={layout.frameW / 2} y2={layout.frameH - 24} strokeOpacity="0.14" />
              <line x1="24" y1={layout.frameH / 2} x2={layout.frameW - 24} y2={layout.frameH / 2} strokeOpacity="0.14" />
              {/* Subtle optical alignment & spacing guides */}
              {layout.proportionalEnabled && showName && (
                <g stroke="#EA581D" strokeOpacity="0.22" strokeWidth="1">
                  {/* Cap-height & baseline band for brand name */}
                  <line
                    x1={Math.max(48, layout.lockupBounds.x - 16)}
                    y1={layout.nameY - layout.effectiveNameCapHeight}
                    x2={Math.min(layout.frameW - 48, layout.lockupBounds.x + layout.lockupBounds.width + 16)}
                    y2={layout.nameY - layout.effectiveNameCapHeight}
                    strokeDasharray="3 5"
                  />
                  <line
                    x1={Math.max(48, layout.lockupBounds.x - 16)}
                    y1={layout.nameY}
                    x2={Math.min(layout.frameW - 48, layout.lockupBounds.x + layout.lockupBounds.width + 16)}
                    y2={layout.nameY}
                    strokeDasharray="3 5"
                  />
                  {/* Icon-to-text gap callout */}
                  {isHorizontalLayout ? (
                    <rect
                      x={
                        lockup.placement === 'right'
                          ? layout.symbolX + layout.symbolWidth
                          : layout.symbolX - Math.max(0, layout.visualGap)
                      }
                      y={layout.symbolY}
                      width={Math.max(0, layout.visualGap)}
                      height={layout.symbolHeight}
                      fill="#EA581D"
                      fillOpacity="0.06"
                      stroke="none"
                    />
                  ) : (
                    <rect
                      x={layout.symbolX}
                      y={
                        lockup.placement === 'bottom'
                          ? layout.symbolY + layout.symbolHeight
                          : layout.symbolY - Math.max(0, layout.visualGap)
                      }
                      width={layout.symbolWidth}
                      height={Math.max(0, layout.visualGap)}
                      fill="#EA581D"
                      fillOpacity="0.06"
                      stroke="none"
                    />
                  )}
                </g>
              )}
              <text
                x="56"
                y="70"
                fill="#EA581D"
                fillOpacity="0.7"
                fontFamily="Inter, sans-serif"
                fontWeight="500"
                fontSize="15"
                stroke="none"
              >
                {t.studio.lockup.assemblyPresetFull[activeAssemblyPreset].toUpperCase()} · {lockup.ratioPreset} ·{' '}
                W {layout.measuredRatios.iconToTextWidth.toFixed(2)} · H {layout.measuredRatios.iconToCapHeight.toFixed(2)}× ·{' '}
                {outsideMargin && (language === 'fr' ? 'HORS MARGE · ' : 'OUTSIDE MARGIN · ')}
                GAP {Math.round(layout.measuredRatios.gapToIconHeight * 100)}%
              </text>
            </g>
          )}

          {snapGuideX !== null && (
            <line
              x1={snapGuideX}
              y1="0"
              x2={snapGuideX}
              y2={layout.frameH}
              stroke="#EA581D"
              strokeWidth="1.8"
              strokeDasharray="6 6"
              pointerEvents="none"
            />
          )}
          {snapGuideY !== null && (
            <line
              x1="0"
              y1={snapGuideY}
              x2={layout.frameW}
              y2={snapGuideY}
              stroke="#EA581D"
              strokeWidth="1.8"
              strokeDasharray="6 6"
              pointerEvents="none"
            />
          )}

          {/* Selectable & draggable symbol */}
          <g
            id="lockup-symbol"
            data-lockup-item="symbol"
            onPointerDown={(e) => startDrag('symbol', e)}
            className={`${spacePressed ? 'cursor-grab' : 'cursor-move hover:opacity-85'} transition-opacity`}
          >
            {/* Generous transparent hit area so negative space inside rings/cubes is easy to grab */}
            <rect
              x={layout.symbolX}
              y={layout.symbolY}
              width={layout.symbolWidth}
              height={layout.symbolHeight}
              fill="transparent"
            />
            {symbolPaths.length > 0 ? (
              <g transform={symTransform}>
                {symbolPaths.map((p) => (
                  <path
                    key={p.id}
                    d={p.d}
                    fill={p.fill}
                    fillOpacity={p.opacity}
                    fillRule="evenodd"
                  />
                ))}
              </g>
            ) : (
              <g>
                <rect
                  x={layout.symbolX}
                  y={layout.symbolY}
                  width={layout.symbolWidth}
                  height={layout.symbolHeight}
                  rx="24"
                  fill="none"
                  stroke="#EA581D"
                  strokeOpacity="0.45"
                  strokeWidth="2.5"
                  strokeDasharray="10 8"
                />
                <text
                  x={layout.symbolX + layout.symbolWidth / 2}
                  y={layout.symbolY + layout.symbolHeight / 2 + 6}
                  textAnchor="middle"
                  fill="#EA581D"
                  fillOpacity="0.7"
                  fontFamily="Inter, sans-serif"
                  fontWeight="500"
                  fontSize="20"
                >
                  Symbole
                </text>
              </g>
            )}
          </g>

          {showName && (
            <text
              id="lockup-brand-text"
              ref={brandTextRef}
              data-lockup-item="brand"
              x={layout.textAnchorX}
              y={layout.nameY}
              textAnchor={layout.svgTextAnchor}
              fill={lockup.brandName.color}
              fontFamily={`'${lockup.brandName.fontFamily}', sans-serif`}
              fontWeight={lockup.brandName.fontWeight}
              fontSize={layout.effectiveNameFontSize}
              letterSpacing={layout.effectiveNameLetterSpacing}
              onPointerDown={(e) => startDrag('brand', e)}
              className={`${spacePressed ? 'cursor-grab' : 'cursor-move hover:opacity-80'} transition-opacity`}
            >
              {layout.nameLines.map((line, idx) => (
                <tspan
                  key={idx}
                  x={layout.textAnchorX}
                  dy={idx === 0 ? 0 : layout.nameLineHeight}
                >
                  {line.length > 0 ? line : '\u00A0'}
                </tspan>
              ))}
            </text>
          )}

          {showBase && (
            <text
              id="lockup-baseline-text"
              ref={baselineTextRef}
              data-lockup-item="baseline"
              x={layout.baselineX}
              y={layout.baselineY}
              textAnchor={layout.svgTextAnchor}
              fill={lockup.baseline.color}
              fontFamily={`'${lockup.baseline.fontFamily}', sans-serif`}
              fontWeight={lockup.baseline.fontWeight}
              fontSize={layout.effectiveBaselineFontSize}
              letterSpacing={layout.effectiveBaselineLetterSpacing}
              onPointerDown={(e) => startDrag('baseline', e)}
              className={`${spacePressed ? 'cursor-grab' : 'cursor-move hover:opacity-80'} transition-opacity`}
            >
              {layout.baselineLines.map((line, idx) => (
                <tspan
                  key={idx}
                  x={layout.baselineX}
                  dy={idx === 0 ? 0 : layout.baselineLineHeight}
                >
                  {line.length > 0 ? line : '\u00A0'}
                </tspan>
              ))}
            </text>
          )}

          {/* Crisp subtle selection outline for arrow-key nudging & proportional corner scaling */}
          {selectionBox && (
            <g id="lockup-selection-box">
              <rect
                x={selectionBox.x}
                y={selectionBox.y}
                width={selectionBox.width}
                height={selectionBox.height}
                rx="10"
                fill="none"
                stroke="#EA581D"
                strokeWidth="1.8"
                strokeDasharray="6 5"
                pointerEvents="none"
              />
              {(
                [
                  [selectionBox.x, selectionBox.y, 'cursor-nwse-resize'],
                  [selectionBox.x + selectionBox.width, selectionBox.y, 'cursor-nesw-resize'],
                  [selectionBox.x + selectionBox.width, selectionBox.y + selectionBox.height, 'cursor-nwse-resize'],
                  [selectionBox.x, selectionBox.y + selectionBox.height, 'cursor-nesw-resize'],
                ] as const
              ).map(([cx, cy, cursorCls], idx) => (
                <g
                  key={idx}
                  data-lockup-item="resize-handle"
                  data-resize-handle="true"
                  onPointerDown={layout.proportionalEnabled ? startProportionalResize : undefined}
                  className={layout.proportionalEnabled ? cursorCls : undefined}
                  pointerEvents={layout.proportionalEnabled ? 'all' : 'none'}
                >
                  {layout.proportionalEnabled && (
                    <circle cx={cx} cy={cy} r="11" fill="transparent" />
                  )}
                  <circle
                    cx={cx}
                    cy={cy}
                    r="4.5"
                    fill="#FFFFFF"
                    stroke="#EA581D"
                    strokeWidth="1.8"
                  />
                </g>
              ))}
            </g>
          )}
        </svg>

        {selectedLabel && selectedOffsets ? (
          <div className="mt-4 inline-flex items-center gap-2 h-7 px-3 rounded-full surface-float text-[11.5px] text-[var(--ink)]">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />
            <span className="font-medium">{selectedLabel}</span>
            <span className="text-[var(--ink-muted)]">·</span>
            <span className="hidden xl:inline text-[var(--ink-muted)]">{t.studio.lockup.arrowNudgeHint}</span>
            {layout.proportionalEnabled && (
              <>
                <span className="text-[var(--ink-muted)]">·</span>
                <span className="hidden xl:inline text-[var(--ink-muted)]">{t.studio.lockup.resizeCornerHint}</span>
              </>
            )}
            {(['x','y'] as const).map(axis => {
              const key = (selectedTarget === 'symbol' ? 'symbol' : selectedTarget === 'brand' ? 'text' : 'baseline')
                + 'Offset' + axis.toUpperCase();
              return <label key={key} className="flex items-center gap-1">
                {axis.toUpperCase()}
                <input type="number" className="w-14 num-tabular bg-transparent" step={1}
                  aria-label={selectedLabel + ' ' + axis.toUpperCase()}
                  key={selectedOffsets[axis]} defaultValue={selectedOffsets[axis]}
                  onKeyDown={e => {
                    if (e.key === 'Enter') e.currentTarget.blur();
                    if (e.key === 'Escape') {
                      e.currentTarget.value = String(selectedOffsets[axis]);
                      e.currentTarget.blur();
                    }
                  }}
                  onBlur={e => {
                    const value = e.currentTarget.valueAsNumber;
                    if (Number.isFinite(value) && value !== selectedOffsets[axis]) onUpdateLockup({[key]: value});
                    else e.currentTarget.value = String(selectedOffsets[axis]);
                  }} />
              </label>;
            })}
          </div>
        ) : (
          <p className="mt-4 text-[12px] text-[var(--ink-muted)]/80 text-center">
            {t.studio.lockup.dragHint}
          </p>
        )}
      </div>
      </div>

      {/* Bottom-right floating controls: 1-click Magnetism toggle + Zoom pill */}
      <div
        className={`absolute bottom-5 z-20 flex items-center gap-2 transition-[right] duration-200 ${
          inspectorOpen ? 'right-5 lg:right-[336px]' : 'right-5'
        }`}
      >
        <Tooltip
          label={snapEnabled ? t.studio.lockup.snapOnTooltip : t.studio.lockup.snapOffTooltip}
          placement="top"
        >
          <button
            type="button"
            onClick={() => {
              arcadeSynth.playClick();
              onToggleSnap();
            }}
            aria-label={snapEnabled ? t.studio.lockup.snapOnTooltip : t.studio.lockup.snapOffTooltip}
            aria-pressed={snapEnabled}
            className={`btn-soft h-9 px-3 rounded-full text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer ${
              snapEnabled
                ? 'surface-float text-[var(--ink)] hover:bg-[var(--surface-hover)]'
                : 'bg-[var(--accent)] text-white shadow-[0_6px_18px_rgba(234,88,29,0.28)] hover:opacity-95'
            }`}
          >
            <Magnet size={14} weight={snapEnabled ? 'fill' : 'regular'} />
            <span>{snapEnabled ? t.studio.lockup.snapOnLabel : t.studio.lockup.snapOffLabel}</span>
          </button>
        </Tooltip>

        <div className="flex items-center gap-0.5 p-1 rounded-full surface-float">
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
    </div>
  );
}
