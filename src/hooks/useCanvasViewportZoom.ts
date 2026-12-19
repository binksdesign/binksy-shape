import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';

interface SafariGestureEvent extends UIEvent {
  scale: number;
  clientX?: number;
  clientY?: number;
}

interface UseCanvasViewportZoomOptions {
  containerRef: RefObject<HTMLDivElement | null>;
  stageRef: RefObject<HTMLDivElement | null>;
  minZoom?: number;
  maxZoom?: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Locks browser/interface zoom (trackpad pinch, Ctrl/Cmd+wheel, Safari gestures,
 * Cmd/Ctrl +/-/0, and 2-finger touch pinch) and routes all zoom exclusively to
 * the canvas artboard, zooming smoothly around the cursor position.
 */
export function useCanvasViewportZoom({
  containerRef,
  stageRef,
  minZoom = 0.35,
  maxZoom = 8,
}: UseCanvasViewportZoomOptions) {
  const [zoom, setZoomState] = useState(1);
  const [pan, setPanState] = useState({ x: 0, y: 0 });

  const zoomRef = useRef(1);
  const panRef = useRef({ x: 0, y: 0 });

  const setZoom = useCallback(
    (next: number | ((prev: number) => number)) => {
      const prev = zoomRef.current;
      const raw = typeof next === 'function' ? next(prev) : next;
      const clamped = Number(clamp(raw, minZoom, maxZoom).toFixed(4));
      zoomRef.current = clamped;
      setZoomState(clamped);
    },
    [minZoom, maxZoom],
  );

  const setPan = useCallback(
    (next: { x: number; y: number } | ((prev: { x: number; y: number }) => { x: number; y: number })) => {
      const prev = panRef.current;
      const value = typeof next === 'function' ? next(prev) : next;
      panRef.current = value;
      setPanState(value);
    },
    [],
  );

  const zoomAtPoint = useCallback(
    (targetZoom: number, clientX?: number, clientY?: number) => {
      const prevZoom = zoomRef.current;
      const clamped = Number(clamp(targetZoom, minZoom, maxZoom).toFixed(4));
      if (Math.abs(clamped - prevZoom) < 1e-4) return;

      const stage = stageRef.current;
      if (stage && clientX !== undefined && clientY !== undefined) {
        const rect = stage.getBoundingClientRect();
        const cx = rect.left + rect.width * 0.5;
        const cy = rect.top + rect.height * 0.5;
        const mx = clientX - cx;
        const my = clientY - cy;
        const ratio = clamped / prevZoom;
        const prevPan = panRef.current;
        const nextPan = {
          x: mx - (mx - prevPan.x) * ratio,
          y: my - (my - prevPan.y) * ratio,
        };
        panRef.current = nextPan;
        setPanState(nextPan);
      }

      zoomRef.current = clamped;
      setZoomState(clamped);
    },
    [minZoom, maxZoom, stageRef],
  );

  const zoomByFactor = useCallback(
    (factor: number, clientX?: number, clientY?: number) => {
      zoomAtPoint(zoomRef.current * factor, clientX, clientY);
    },
    [zoomAtPoint],
  );

  const resetView = useCallback(() => {
    zoomRef.current = 1;
    panRef.current = { x: 0, y: 0 };
    setZoomState(1);
    setPanState({ x: 0, y: 0 });
  }, []);

  useEffect(() => {
    const isInsideModal = (target: EventTarget | null): boolean =>
      target instanceof Element && Boolean(target.closest('[data-modal-dialog]'));

    // 1. Non-passive wheel listener: ALWAYS block browser pinch-zoom (ctrlKey/metaKey)
    //    everywhere in the studio, and zoom only the canvas.
    const onWindowWheel = (e: WheelEvent) => {
      const container = containerRef.current;
      const inCanvas = Boolean(container && e.target instanceof Node && container.contains(e.target));
      const isBrowserZoomGesture = e.ctrlKey || e.metaKey;

      if (isBrowserZoomGesture) {
        e.preventDefault();
        if (isInsideModal(e.target)) return;
        const delta = clamp(e.deltaY, -120, 120);
        if (delta === 0) return;
        const sensitivity = e.deltaMode === 1 ? 0.12 : 0.01;
        const factor = Math.exp(-delta * sensitivity);
        if (inCanvas) {
          zoomByFactor(factor, e.clientX, e.clientY);
        } else {
          zoomByFactor(factor);
        }
        return;
      }

      if (inCanvas) {
        e.preventDefault();
        // Normalize mouse wheel notches vs smooth trackpad wheel
        const rawDelta = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY;
        const delta = clamp(rawDelta, -140, 140);
        if (delta === 0) return;
        const factor = Math.exp(-delta * 0.0026);
        zoomByFactor(factor, e.clientX, e.clientY);
      }
    };

    // 2. Safari trackpad pinch gestures (gesturestart / gesturechange / gestureend)
    let gestureStartZoom = 1;
    const onGestureStart = (raw: Event) => {
      raw.preventDefault();
      gestureStartZoom = zoomRef.current;
    };
    const onGestureChange = (raw: Event) => {
      raw.preventDefault();
      if (isInsideModal(raw.target)) return;
      const e = raw as SafariGestureEvent;
      if (typeof e.scale === 'number' && Number.isFinite(e.scale) && e.scale > 0) {
        zoomAtPoint(gestureStartZoom * e.scale, e.clientX, e.clientY);
      }
    };
    const onGestureEnd = (raw: Event) => {
      raw.preventDefault();
    };

    // 3. Keyboard zoom shortcuts (Cmd/Ctrl + +, -, 0) -> zoom ONLY the canvas, never the UI
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
      const isZoomIn =
        e.key === '+' || e.key === '=' || e.code === 'Equal' || e.code === 'NumpadAdd';
      const isZoomOut =
        e.key === '-' || e.key === '_' || e.code === 'Minus' || e.code === 'NumpadSubtract';
      const isZoomReset = e.key === '0' || e.code === 'Digit0' || e.code === 'Numpad0';

      if (!isZoomIn && !isZoomOut && !isZoomReset) return;

      e.preventDefault();
      e.stopPropagation();

      if (isInsideModal(document.activeElement)) return;
      if (isZoomReset) {
        resetView();
      } else if (isZoomIn) {
        zoomByFactor(1.25);
      } else if (isZoomOut) {
        zoomByFactor(1 / 1.25);
      }
    };

    // 4. Two-finger touch pinch on touchscreens / iPads directly inside the canvas
    let touchPinchStartDist = 0;
    let touchPinchStartZoom = 1;

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        e.preventDefault();
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        touchPinchStartDist = Math.hypot(dx, dy);
        touchPinchStartZoom = zoomRef.current;
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && touchPinchStartDist > 0) {
        e.preventDefault();
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.hypot(dx, dy);
        const midX = (e.touches[0].clientX + e.touches[1].clientX) * 0.5;
        const midY = (e.touches[0].clientY + e.touches[1].clientY) * 0.5;
        zoomAtPoint(touchPinchStartZoom * (dist / touchPinchStartDist), midX, midY);
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) {
        touchPinchStartDist = 0;
      }
    };

    window.addEventListener('wheel', onWindowWheel, { passive: false });
    window.addEventListener('gesturestart', onGestureStart, { passive: false });
    window.addEventListener('gesturechange', onGestureChange, { passive: false });
    window.addEventListener('gestureend', onGestureEnd, { passive: false });
    window.addEventListener('keydown', onKeyDown, true);

    const container = containerRef.current;
    if (container) {
      container.addEventListener('touchstart', onTouchStart, { passive: false });
      container.addEventListener('touchmove', onTouchMove, { passive: false });
      container.addEventListener('touchend', onTouchEnd);
    }

    return () => {
      window.removeEventListener('wheel', onWindowWheel);
      window.removeEventListener('gesturestart', onGestureStart);
      window.removeEventListener('gesturechange', onGestureChange);
      window.removeEventListener('gestureend', onGestureEnd);
      window.removeEventListener('keydown', onKeyDown, true);
      if (container) {
        container.removeEventListener('touchstart', onTouchStart);
        container.removeEventListener('touchmove', onTouchMove);
        container.removeEventListener('touchend', onTouchEnd);
      }
    };
  }, [containerRef, resetView, zoomAtPoint, zoomByFactor]);

  return {
    zoom,
    pan,
    setZoom,
    setPan,
    zoomAtPoint,
    zoomByFactor,
    resetView,
  };
}
