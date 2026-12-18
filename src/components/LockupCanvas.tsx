import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Minus, Plus } from '@phosphor-icons/react';
import type { Language, LockupConfig, ProjectDocument } from '@/types/project';
import { TRANSLATIONS } from '@/i18n/translations';
import { roundN } from '@/engine/geometry';
import { buildSymbolGeometry, computeLockupLayout } from '@/engine/exportEngine';
import { ensureGoogleFontLoaded } from '@/engine/googleFonts';
import type { PlanarGraph } from '@/engine/planarBuilder';
import { Tooltip } from './Tooltip';

interface LockupCanvasProps {
  project: ProjectDocument;
  graph: PlanarGraph;
  language: Language;
  inspectorOpen: boolean;
  onUpdateLockup: (patch: Partial<LockupConfig>) => void;
}

export function LockupCanvas({
  project,
  graph,
  language,
  inspectorOpen,
  onUpdateLockup,
}: LockupCanvasProps) {
  const t = TRANSLATIONS[language];
  const svgRef = useRef<SVGSVGElement>(null);
  const [draggingTarget, setDraggingTarget] = useState<'brand' | 'baseline' | null>(null);
  const [snapGuideX, setSnapGuideX] = useState<number | null>(null);
  const [snapGuideY, setSnapGuideY] = useState<number | null>(null);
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
  }, []);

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

  const { lockup } = project;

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

  const startDrag = (target: 'brand' | 'baseline', e: React.PointerEvent) => {
    if (spacePressedRef.current || spacePressed || e.button === 1) {
      return;
    }
    e.stopPropagation();
    try {
      svgRef.current?.setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic events
    }
    setDraggingTarget(target);
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      origX: target === 'brand' ? lockup.textOffsetX : lockup.baselineOffsetX,
      origY: target === 'brand' ? lockup.textOffsetY : lockup.baselineOffsetY,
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
    if (Math.abs(nextX) < 12) {
      nextX = 0;
      guideX = draggingTarget === 'brand' ? layout.textAnchorX - lockup.textOffsetX : layout.textAnchorX;
    }
    if (Math.abs(nextY) < 12) {
      nextY = 0;
      const lastNameLineY = layout.nameY + Math.max(0, layout.nameLines.length - 1) * layout.nameLineHeight;
      guideY =
        draggingTarget === 'brand'
          ? layout.symbolY + layout.symbolSize / 2
          : lastNameLineY + lockup.baselineGap + lockup.baseline.fontSize;
    }

    setSnapGuideX(guideX);
    setSnapGuideY(guideY);

    if (draggingTarget === 'brand') {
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

  const showName = layout.nameLines.length > 0;
  const showBase = layout.baselineLines.length > 0;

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

          <g id="lockup-symbol">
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
        </svg>

        <p className="mt-4 text-[12px] text-[var(--ink-muted)]/80 text-center">
          {t.studio.lockup.dragHint}
        </p>
      </div>

      {/* Compact borderless floating Zoom pill */}
      <div
        className={`absolute bottom-5 flex items-center gap-0.5 p-1 rounded-full surface-float transition-[right] duration-200 ${
          inspectorOpen ? 'right-5 lg:right-[336px]' : 'right-5'
        }`}
      >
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
  );
}
