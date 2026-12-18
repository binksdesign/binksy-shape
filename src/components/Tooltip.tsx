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
 * Soft floating pill tooltip rendered via portal so it is never clipped.
 * Ensures every icon-only button shows a clear, serene label on hover/focus.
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
    const gap = 10;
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
            className={`pointer-events-none fixed z-[100] ${transformClass} px-3 py-1.5 rounded-full bg-[#141518] text-[#F5F5F4] dark:bg-[#F3F4F6] dark:text-[#141518] text-[12px] font-medium tracking-[-0.01em] whitespace-nowrap shadow-[0_8px_24px_rgba(0,0,0,0.16)] flex items-center gap-2`}
          >
            <span>{label}</span>
            {shortcut && (
              <kbd className="num-tabular text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-white/15 dark:bg-black/10 leading-none">
                {shortcut}
              </kbd>
            )}
          </span>,
          document.body,
        )}
    </span>
  );
}
