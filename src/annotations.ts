/** Marks drawn on a bug screenshot, in image pixels. */
export type AnnotationTool = 'box' | 'arrow' | 'pen' | 'text' | 'hide';

type Base = { color: string; size: number };

export type Annotation =
  | (Base & { type: 'box'; x: number; y: number; w: number; h: number })
  | (Base & { type: 'arrow'; x1: number; y1: number; x2: number; y2: number })
  | (Base & { type: 'pen'; points: Array<[number, number]> })
  | (Base & { type: 'text'; x: number; y: number; text: string })
  | (Base & { type: 'hide'; x: number; y: number; w: number; h: number });

export const ANNOTATION_COLORS = ['#ef4444', '#f59e0b', '#2563eb', '#111827'] as const;

/** A box with a positive width and height. */
export function normalizeBox(a: { x: number; y: number; w: number; h: number }) {
  return {
    x: a.w < 0 ? a.x + a.w : a.x,
    y: a.h < 0 ? a.y + a.h : a.y,
    w: Math.abs(a.w),
    h: Math.abs(a.h),
  };
}

/** Too small to mean anything (a click without a drag). */
export function isTrivial(a: Annotation): boolean {
  switch (a.type) {
    case 'box':
    case 'hide':
      return Math.abs(a.w) < a.size * 2 || Math.abs(a.h) < a.size * 2;
    case 'arrow':
      return Math.hypot(a.x2 - a.x1, a.y2 - a.y1) < a.size * 4;
    case 'pen':
      return a.points.length < 2;
    case 'text':
      return !a.text.trim();
  }
}

function pixelate(
  ctx: CanvasRenderingContext2D,
  base: CanvasImageSource,
  box: { x: number; y: number; w: number; h: number },
  cell: number,
) {
  const { x, y, w, h } = normalizeBox(box);
  if (w < 1 || h < 1) return;
  const small = document.createElement('canvas');
  small.width = Math.max(1, Math.round(w / cell));
  small.height = Math.max(1, Math.round(h / cell));
  const sctx = small.getContext('2d');
  if (!sctx) return;
  sctx.drawImage(base, x, y, w, h, 0, 0, small.width, small.height);
  const smoothing = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(small, 0, 0, small.width, small.height, x, y, w, h);
  ctx.imageSmoothingEnabled = smoothing;
}

function drawArrow(ctx: CanvasRenderingContext2D, a: Extract<Annotation, { type: 'arrow' }>) {
  const angle = Math.atan2(a.y2 - a.y1, a.x2 - a.x1);
  const head = a.size * 4.5;
  ctx.beginPath();
  ctx.moveTo(a.x1, a.y1);
  ctx.lineTo(a.x2 - Math.cos(angle) * head * 0.6, a.y2 - Math.sin(angle) * head * 0.6);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(a.x2, a.y2);
  ctx.lineTo(a.x2 - head * Math.cos(angle - Math.PI / 7), a.y2 - head * Math.sin(angle - Math.PI / 7));
  ctx.lineTo(a.x2 - head * Math.cos(angle + Math.PI / 7), a.y2 - head * Math.sin(angle + Math.PI / 7));
  ctx.closePath();
  ctx.fill();
}

export function textFont(size: number): string {
  return `600 ${Math.round(size * 6)}px ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif`;
}

/** The screenshot with every mark on top (hidden areas first, so nothing drawn can reveal them). */
export function renderAnnotated(
  ctx: CanvasRenderingContext2D,
  base: CanvasImageSource,
  width: number,
  height: number,
  list: readonly Annotation[],
) {
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(base, 0, 0, width, height);
  for (const a of list) if (a.type === 'hide') pixelate(ctx, base, a, Math.max(8, a.size * 4));
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const a of list) {
    ctx.strokeStyle = a.color;
    ctx.fillStyle = a.color;
    ctx.lineWidth = a.size;
    switch (a.type) {
      case 'box': {
        const b = normalizeBox(a);
        ctx.strokeRect(b.x, b.y, b.w, b.h);
        break;
      }
      case 'arrow':
        drawArrow(ctx, a);
        break;
      case 'pen': {
        ctx.beginPath();
        a.points.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
        ctx.stroke();
        break;
      }
      case 'text': {
        ctx.font = textFont(a.size);
        ctx.textBaseline = 'top';
        ctx.lineWidth = Math.max(2, a.size * 1.2);
        ctx.strokeStyle = '#ffffff';
        const lineHeight = a.size * 7.5;
        a.text.split('\n').forEach((line, i) => {
          ctx.strokeText(line, a.x, a.y + i * lineHeight);
          ctx.fillText(line, a.x, a.y + i * lineHeight);
        });
        break;
      }
      default:
        break;
    }
  }
}
