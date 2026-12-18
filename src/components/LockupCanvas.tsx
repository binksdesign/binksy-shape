import { useEffect, useMemo, useRef, useState } from 'react';
import type { Language, LockupConfig, ProjectDocument } from '@/types/project';
import { TRANSLATIONS } from '@/i18n/translations';
import { roundN } from '@/engine/geometry';
import { buildSymbolPaths, computeLockupLayout, computeSymbolBBox } from '@/engine/exportEngine';
import { ensureGoogleFontLoaded } from '@/engine/googleFonts';
import type { PlanarGraph } from '@/engine/planarBuilder';

interface LockupCanvasProps {
  project: ProjectDocument;
  graph: PlanarGraph;
  language: Language;
  onUpdateLockup: (patch: Partial<LockupConfig>) => void;
}

export function LockupCanvas({
  project,
  graph,
  language,
  onUpdateLockup,
}: LockupCanvasProps) {
  const t = TRANSLATIONS[language];
  const svgRef = useRef<SVGSVGElement>(null);
  const [draggingTarget, setDraggingTarget] = useState<'brand' | 'baseline' | null>(null);
  const [snapGuideX, setSnapGuideX] = useState<number | null>(null);
  const [snapGuideY, setSnapGuideY] = useState<number | null>(null);

  const dragStartRef = useRef({
    clientX: 0,
    clientY: 0,
    origX: 0,
    origY: 0,
  });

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
  const symbolPaths = useMemo(() => buildSymbolPaths(project, graph), [project, graph]);
  const bbox = useMemo(() => computeSymbolBBox(project, graph), [project, graph]);

  const symScale = layout.symbolSize / Math.max(bbox.width, bbox.height, 1);
  const symCenterOffsetX = (layout.symbolSize - bbox.width * symScale) / 2;
  const symCenterOffsetY = (layout.symbolSize - bbox.height * symScale) / 2;
  const symTransform = `translate(${roundN(layout.symbolX + symCenterOffsetX)} ${roundN(layout.symbolY + symCenterOffsetY)}) scale(${roundN(symScale, 4)}) translate(${roundN(-bbox.minX)} ${roundN(-bbox.minY)})`;

  const startDrag = (target: 'brand' | 'baseline', e: React.PointerEvent) => {
    e.stopPropagation();
    try {
      svgRef.current?.setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic pointer events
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

    // Smart magnetic axis snap back to zero alignment axes
    let guideX: number | null = null;
    let guideY: number | null = null;
    if (Math.abs(nextX) < 12) {
      nextX = 0;
      guideX = draggingTarget === 'brand' ? layout.textAnchorX - lockup.textOffsetX : layout.textAnchorX;
    }
    if (Math.abs(nextY) < 12) {
      nextY = 0;
      guideY =
        draggingTarget === 'brand'
          ? layout.symbolY + layout.symbolSize / 2
          : layout.nameY + lockup.baselineGap + lockup.baseline.fontSize;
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

  const nameDisplay = lockup.brandName.uppercase
    ? lockup.brandName.text.toUpperCase()
    : lockup.brandName.text;
  const baseDisplay = lockup.baseline.uppercase
    ? lockup.baseline.text.toUpperCase()
    : lockup.baseline.text;

  return (
    <div className="relative flex-1 h-full overflow-hidden bg-[var(--canvas-bg)] flex flex-col items-center justify-center p-4 sm:p-8 select-none">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          backgroundImage: 'radial-gradient(var(--border-strong) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      />

      <div className="relative z-10 w-full max-w-[920px] flex flex-col items-center">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${layout.frameW} ${layout.frameH}`}
          onPointerMove={handlePointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          className="w-full max-h-[72dvh] rounded-2xl border border-[var(--border)] shadow-[0_18px_48px_var(--shadow-tint)] touch-none"
          style={{ backgroundColor: lockup.backgroundColor }}
        >
          {/* Optional ratio frame & golden alignment hairlines */}
          {lockup.showRatioFrame && (
            <g pointerEvents="none" stroke="#EA581D" strokeOpacity="0.28" strokeWidth="1.5" fill="none">
              <rect x="40" y="40" width={layout.frameW - 80} height={layout.frameH - 80} strokeDasharray="8 8" />
              <line x1={layout.frameW / 2} y1="24" x2={layout.frameW / 2} y2={layout.frameH - 24} strokeOpacity="0.16" />
              <line x1="24" y1={layout.frameH / 2} x2={layout.frameW - 24} y2={layout.frameH / 2} strokeOpacity="0.16" />
              <text
                x="56"
                y="70"
                fill="#EA581D"
                fillOpacity="0.7"
                fontFamily="JetBrains Mono, monospace"
                fontSize="18"
                stroke="none"
              >
                {lockup.ratioPreset} ({layout.frameW} x {layout.frameH})
              </text>
            </g>
          )}

          {/* Smart magnetic snap hairlines while dragging */}
          {snapGuideX !== null && (
            <line
              x1={snapGuideX}
              y1="0"
              x2={snapGuideX}
              y2={layout.frameH}
              stroke="#EA581D"
              strokeWidth="2"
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
              strokeWidth="2"
              strokeDasharray="6 6"
              pointerEvents="none"
            />
          )}

          {/* Live synchronized sculpted symbol */}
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
                  strokeWidth="3"
                  strokeDasharray="10 8"
                />
                <text
                  x={layout.symbolX + layout.symbolSize / 2}
                  y={layout.symbolY + layout.symbolSize / 2 + 8}
                  textAnchor="middle"
                  fill="#EA581D"
                  fontFamily="JetBrains Mono, monospace"
                  fontSize="22"
                >
                  SYMBOLE
                </text>
              </g>
            )}
          </g>

          {/* Draggable Brand Name */}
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
            className="cursor-move hover:opacity-85 transition-opacity"
          >
            {nameDisplay || 'BINKSY'}
          </text>

          {/* Draggable Baseline */}
          {lockup.showBaseline && baseDisplay.trim().length > 0 && (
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
              className="cursor-move hover:opacity-85 transition-opacity"
            >
              {baseDisplay}
            </text>
          )}
        </svg>

        <p className="mt-3 text-xs font-mono-tech text-[var(--ink-muted)] text-center">
          {t.studio.lockup.dragHint}
        </p>
      </div>
    </div>
  );
}
