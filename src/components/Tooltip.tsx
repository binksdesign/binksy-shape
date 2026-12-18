import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export type TooltipPlacement = 'top' | 'bottom' | 'left' | 'right';

interface TooltipProps {
  label: string;
  shortcut?: string;
  placement?: TooltipPlacement;
  children: React.ReactNode;
  className?: string;
}

/**
 * Portal-rendered editorial brutalist tooltip immune to overflow clipping.
 * Ensures every icon-only button clearly displays its name on hover or focus.
 */
export function Tooltip({
  label,
  shortcut,
  placement = 'bottom',
  children,
  className = 'inline-flex',
}: TooltipProps) {
  const triggerRef = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(false);
  const [coords, setCoords] = useState<{ x: number; y: number } | null>(null);

  const computePos = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const gap = 8;
    let x = rect.left + rect.width / 2;
    let y = rect.bottom + gap;

    if (placement === 'top') {
      x = rect.left + rect.width / 2;
      y = rect.top - gap;
    } else if (placement === 'right') {
      x = rect.right + gap;
      y = rect.top + rect.height / 2;
    } else if (placement === 'left') {
      x = rect.left - gap;
      y = rect.top + rect.height / 2;
    }

    // Clamp cleanly inside viewport horizontally
    x = Math.max(12, Math.min(window.innerWidth - 12, x));
    y = Math.max(12, Math.min(window.innerHeight - 12, y));
    setCoords({ x, y });
  }, [placement]);

  const show = () => {
    computePos();
    setVisible(true);
  };

  const hide = () => {
    setVisible(false);
  };

  useEffect(() => {
    if (!visible) return;
    const onScroll = () => setVisible(false);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onScroll);
    };
  }, [visible]);

  const transformClass =
    placement === 'top'
      ? '-translate-x-1/2 -translate-y-full'
      : placement === 'right'
        ? '-translate-y-1/2'
        : placement === 'left'
          ? '-translate-x-full -translate-y-1/2'
          : '-translate-x-1/2';

  return (
    <span
      ref={triggerRef}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
      onPointerDown={hide}
      className={className}
    >
      {children}
      {visible &&
        coords &&
        typeof document !== 'undefined' &&
        createPortal(
          <span
            role="tooltip"
            style={{ left: `${coords.x}px`, top: `${coords.y}px` }}
            className={`pointer-events-none fixed z-[100] ${transformClass} px-2.5 py-1.5 bg-[#111111] text-[#F4F4F0] dark:bg-[#F4F4F0] dark:text-[#111111] border border-[#2C2C32] dark:border-[#C8C8C2] text-[11px] font-medium tracking-tight whitespace-nowrap shadow-[3px_3px_0_rgba(234,88,29,0.85)] flex items-center gap-2`}
          >
            <span>{label}</span>
            {shortcut && (
              <kbd className="font-mono-tech text-[10px] font-semibold px-1 py-0.5 bg-[#EA581D] text-white leading-none">
                {shortcut}
              </kbd>
            )}
          </span>,
          document.body,
        )}
    </span>
  );
}
