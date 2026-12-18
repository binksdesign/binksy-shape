import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Magnet, Minus, Plus } from '@phosphor-icons/react';
import type { Language, LockupConfig, ProjectDocument } from '@/types/project';
import { TRANSLATIONS } from '@/i18n/translations';
import { roundN } from '@/engine/geometry';
import { buildSymbolGeometry, computeLockupLayout } from '@/engine/exportEngine';
import { ensureGoogleFontLoaded } from '@/engine/googleFonts';
import type { PlanarGraph } from '@/engine/planarBuilder';
import { arcadeSynth } from '@/audio/arcadeSynth';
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

const SNAP_THRESHOLD = 8;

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
  const svgRef = useRef<SVGSVGElement>(null);
  const brandTextRef = useRef<SVGTextElement>(null);
  const baselineTextRef = useRef<SVGTextElement>(null);

  const [draggingTarget, setDraggingTarget] = useState<LockupSelectableTarget | null>(null);
  const [snapGuideX, setSnapGuideX] = useState<number | null>(null);
  const [snapGuideY, setSnapGuideY] = useState<number | null>(null);
  const [selectionBox, setSelectionBox] = useState<SelectionBox | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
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
        const nonTextTypes = new Set(['button', 'submit', 'reset', 'checkbox', 'radio', 'range', 'color', 'file']);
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

      if (e.key === 'Escape' && selectedTargetRef.current !== null) {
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

  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.1 : 0.91;
    setZoom((z) => Math.max(0.45, Math.min(3.5, Number((z * factor).toFixed(3)))));
  }, []);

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

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  useEffect(() => {
    ensureGoogleFontLoaded(lockup.brandName.fontFamily, [300, 400, 500, 600, 700, 800, 900]);
  }, [lockup.brandName.fontFamily]);

  useEffect(() => {
    if (lockup.showBaseline) {
      ensureGoogleFontLoaded(lockup.baseline.fontFamily, [300, 400, 500, 600, 700, 800, 900]);
    }
  }, [lockup.baseline.fontFamily, lockup.showBaseline]);

  const layout = useMemo(() => computeLockupLayout(project), [project]);
  const { paths: symbolPaths, bbox } = useMemo(
    () => buildSymbolGeometry(project, graph, true),
    [project, graph],
  );

  const symScale = layout.symbolSize / Math.max(bbox.width, bbox.height, 1);
  const symCenterOffsetX = (layout.symbolSize - bbox.width * symScale) / 2;
  const symCenterOffsetY = (layout.symbolSize - bbox.height * symScale) / 2;
  const symTransform = `translate(${roundN(layout.symbolX + symCenterOffsetX)} ${roundN(layout.symbolY + symCenterOffsetY)}) scale(${roundN(symScale, 4)}) translate(${roundN(-bbox.minX)} ${roundN(-bbox.minY)})`;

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
      const w = symbolPaths.length > 0 ? bbox.width * symScale : layout.symbolSize;
      const h = symbolPaths.length > 0 ? bbox.height * symScale : layout.symbolSize;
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
    if (!draggingTarget || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const scaleX = layout.frameW / Math.max(1, rect.width);
    const scaleY = layout.frameH / Math.max(1, rect.height);
    let nextX = Math.round(dragStartRef.current.origX + (e.clientX - dragStartRef.current.clientX) * scaleX);
    let nextY = Math.round(dragStartRef.current.origY + (e.clientY - dragStartRef.current.clientY) * scaleY);

    let guideX: number | null = null;
    let guideY: number | null = null;
    const activeSnap = snapEnabled && !e.altKey;

    if (activeSnap) {
      if (Math.abs(nextX) < SNAP_THRESHOLD) {
        nextX = 0;
        if (draggingTarget === 'symbol') {
          guideX = layout.symbolX - (lockup.symbolOffsetX ?? 0) + layout.symbolSize / 2;
        } else if (draggingTarget === 'brand') {
          guideX = layout.textAnchorX - lockup.textOffsetX;
        } else {
          guideX = layout.textAnchorX;
        }
      }
      if (Math.abs(nextY) < SNAP_THRESHOLD) {
        nextY = 0;
        const lastNameLineY = layout.nameY + Math.max(0, layout.nameLines.length - 1) * layout.nameLineHeight;
        if (draggingTarget === 'symbol') {
          guideY = layout.symbolY - (lockup.symbolOffsetY ?? 0) + layout.symbolSize / 2;
        } else if (draggingTarget === 'brand') {
          guideY = layout.symbolY + layout.symbolSize / 2;
        } else {
          guideY = lastNameLineY + lockup.baselineGap + lockup.baseline.fontSize;
        }
      }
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
    setSnapGuideX(null);
    setSnapGuideY(null);
  };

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
      onWheel={handleWheel}
      onPointerDown={handleContainerPointerDown}
      onPointerMove={handleContainerPointerMove}
      onPointerUp={handleContainerPointerUp}
      onPointerCancel={handleContainerPointerUp}
      className={`relative flex-1 h-full overflow-hidden bg-[var(--canvas-bg)] flex flex-col items-center justify-center pt-16 pb-16 px-6 sm:px-14 transition-[padding] duration-200 select-none ${
        inspectorOpen ? 'lg:pr-[332px]' : 'lg:pr-14'
      } ${isPanning ? 'cursor-grabbing' : spacePressed ? 'cursor-grab' : ''}`}
    >
      <div
        className="relative z-10 w-full max-w-[860px] flex flex-col items-center"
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
                x="40"
                y="40"
                width={layout.frameW - 80}
                height={layout.frameH - 80}
                rx="16"
                strokeDasharray="8 8"
              />
              <line x1={layout.frameW / 2} y1="24" x2={layout.frameW / 2} y2={layout.frameH - 24} strokeOpacity="0.14" />
              <line x1="24" y1={layout.frameH / 2} x2={layout.frameW - 24} y2={layout.frameH / 2} strokeOpacity="0.14" />
              <text
                x="56"
                y="70"
                fill="#EA581D"
                fillOpacity="0.65"
                fontFamily="Inter, sans-serif"
                fontWeight="500"
                fontSize="16"
                stroke="none"
              >
                {lockup.ratioPreset} · {layout.frameW} × {layout.frameH}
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
              width={layout.symbolSize}
              height={layout.symbolSize}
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
                  width={layout.symbolSize}
                  height={layout.symbolSize}
                  rx="24"
                  fill="none"
                  stroke="#EA581D"
                  strokeOpacity="0.45"
                  strokeWidth="2.5"
                  strokeDasharray="10 8"
                />
                <text
                  x={layout.symbolX + layout.symbolSize / 2}
                  y={layout.symbolY + layout.symbolSize / 2 + 6}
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
              fontSize={lockup.brandName.fontSize}
              letterSpacing={lockup.brandName.letterSpacing}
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
              fontSize={lockup.baseline.fontSize}
              letterSpacing={lockup.baseline.letterSpacing}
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

          {/* Crisp subtle selection outline for arrow-key nudging */}
          {selectionBox && (
            <g id="lockup-selection-box" pointerEvents="none">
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
              />
              {[
                [selectionBox.x, selectionBox.y],
                [selectionBox.x + selectionBox.width, selectionBox.y],
                [selectionBox.x + selectionBox.width, selectionBox.y + selectionBox.height],
                [selectionBox.x, selectionBox.y + selectionBox.height],
              ].map(([cx, cy], idx) => (
                <circle
                  key={idx}
                  cx={cx}
                  cy={cy}
                  r="4"
                  fill="#FFFFFF"
                  stroke="#EA581D"
                  strokeWidth="1.8"
                />
              ))}
            </g>
          )}
        </svg>

        {selectedLabel && selectedOffsets ? (
          <div className="mt-4 inline-flex items-center gap-2 h-7 px-3 rounded-full surface-float text-[11.5px] text-[var(--ink)]">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />
            <span className="font-medium">{selectedLabel}</span>
            <span className="text-[var(--ink-muted)]">·</span>
            <span className="text-[var(--ink-muted)]">{t.studio.lockup.arrowNudgeHint}</span>
            {(selectedOffsets.x !== 0 || selectedOffsets.y !== 0) && (
              <>
                <span className="text-[var(--ink-muted)]">·</span>
                <span className="num-tabular text-[var(--ink-muted)]">
                  {selectedOffsets.x >= 0 ? `+${selectedOffsets.x}` : selectedOffsets.x},{' '}
                  {selectedOffsets.y >= 0 ? `+${selectedOffsets.y}` : selectedOffsets.y}
                </span>
              </>
            )}
          </div>
        ) : (
          <p className="mt-4 text-[12px] text-[var(--ink-muted)]/80 text-center">
            {t.studio.lockup.dragHint}
          </p>
        )}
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
              onClick={() => setZoom((z) => Math.max(0.45, Number((z / 1.2).toFixed(2))))}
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
              onClick={() => setZoom((z) => Math.min(3.5, Number((z * 1.2).toFixed(2))))}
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
