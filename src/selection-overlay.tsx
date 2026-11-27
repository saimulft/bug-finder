import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { ViewportRect } from './capture.ts';
import { LoaderIcon, MaximizeIcon, XIcon } from './icons.tsx';
import type { BugFinderLabels } from './labels.ts';

type Point = { x: number; y: number };

const MIN_SIZE = 12;
const SHADE = 'var(--bf-shade, rgba(15, 23, 42, 0.45))';
const OUTLINE = 'var(--bf-selection, #ffffff)';

function rectFrom(a: Point, b: Point): ViewportRect {
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(a.x - b.x), height: Math.abs(a.y - b.y) };
}

/**
 * Full-screen layer over the site: the user drags a box over the problem (mouse, pen or finger).
 * While `busy` the box stays and a spinner shows; the layer itself is never in the screenshot.
 */
export function SelectionOverlay({
  busy,
  labels,
  onSelect,
  onWholeScreen,
  onCancel,
}: {
  busy: boolean;
  labels: BugFinderLabels;
  onSelect: (rect: ViewportRect) => void;
  onWholeScreen: () => void;
  onCancel: () => void;
}) {
  const [start, setStart] = useState<Point | null>(null);
  const [end, setEnd] = useState<Point | null>(null);
  const pointerId = useRef<number | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onCancel]);

  const down = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (busy || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    pointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const p = { x: e.clientX, y: e.clientY };
    setStart(p);
    setEnd(p);
  };

  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerId.current !== e.pointerId || !start) return;
    setEnd({ x: e.clientX, y: e.clientY });
  };

  const up = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerId.current !== e.pointerId || !start) return;
    pointerId.current = null;
    const rect = rectFrom(start, { x: e.clientX, y: e.clientY });
    if (rect.width < MIN_SIZE || rect.height < MIN_SIZE) {
      setStart(null);
      setEnd(null);
      return;
    }
    setEnd({ x: e.clientX, y: e.clientY });
    onSelect(rect);
  };

  const rect = start && end ? rectFrom(start, end) : null;
  const showRect = rect && (rect.width > 2 || rect.height > 2);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={labels.selectAria}
      data-bugfinder-ignore=""
      data-busy={busy ? '' : undefined}
      className="bf-select"
      style={{ background: showRect ? 'transparent' : SHADE }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={() => {
        pointerId.current = null;
        setStart(null);
        setEnd(null);
      }}
    >
      {showRect && rect ? (
        <div
          className="bf-select-rect"
          style={{
            left: rect.x,
            top: rect.y,
            width: rect.width,
            height: rect.height,
            boxShadow: `0 0 0 9999px ${SHADE}`,
            outline: `2px solid ${OUTLINE}`,
            outlineOffset: 0,
          }}
        >
          {!busy && rect.width > 60 && rect.height > 28 ? (
            <span className="bf-select-size">
              {Math.round(rect.width)} × {Math.round(rect.height)}
            </span>
          ) : null}
        </div>
      ) : null}

      {busy ? (
        <div className="bf-select-busy">
          <div className="bf-pill">
            <LoaderIcon />
            {labels.capturing}
          </div>
        </div>
      ) : (
        <div className="bf-select-bar" onPointerDown={(e) => e.stopPropagation()}>
          <span className="bf-select-hint">{labels.selectHint}</span>
          <span className="bf-select-esc">{labels.selectEscHint}</span>
          <button type="button" onClick={onWholeScreen} aria-label={labels.wholeScreen} className="bf-select-whole">
            <MaximizeIcon />
            <span className="bf-select-whole-label">{labels.wholeScreen}</span>
          </button>
          <button type="button" aria-label={labels.cancel} onClick={onCancel} className="bf-icon-btn">
            <XIcon />
          </button>
        </div>
      )}
    </div>
  );
}
