import { createContext, destroyContext, domToCanvas } from 'modern-screenshot';

/** A box in CSS pixels, relative to the viewport. */
export type ViewportRect = { x: number; y: number; width: number; height: number };

export type PageCapture = {
  /** The selected area at `scale` device pixels per CSS pixel. */
  canvas: HTMLCanvasElement;
  scale: number;
  viewport: { width: number; height: number };
  scroll: { x: number; y: number };
};

export type CaptureOptions = {
  /** Elements left out of the screenshot, on top of `[data-bugfinder-ignore]` (your own widget or launcher). */
  ignore?: string;
  /** Elements blanked out in the screenshot, on top of password fields and `[data-bugfinder-hide]`. */
  mask?: string;
};

/** Always left out of a screenshot. */
export const DEFAULT_IGNORE_SELECTOR = '[data-bugfinder-ignore]';
/** Always blanked out in a screenshot: password fields and anything the site marks as private. */
export const DEFAULT_MASK_SELECTOR = 'input[type="password"], [data-bugfinder-hide]';

const OFFSCREEN_ATTR = 'data-bf-offscreen';
const STICKY_ATTR = 'data-bf-sticky';
const BLANK_IMAGE = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
/** Pages bigger than this skip the per-element pass (its cost grows with the page). */
const MAX_PREPARED_ELEMENTS = 15_000;
/** Off-screen margin kept (a selection never reaches past the viewport, so this is only a safety band). */
const MARGIN = 64;

function joinSelectors(base: string, extra: string | undefined): string {
  const more = extra?.trim();
  return more ? `${base}, ${more}` : base;
}

export function viewportSize(): { width: number; height: number } {
  return {
    width: document.documentElement.clientWidth || window.innerWidth,
    height: window.innerHeight || document.documentElement.clientHeight,
  };
}

function pageBackground(): string {
  for (const el of [document.documentElement, document.body]) {
    const bg = getComputedStyle(el).backgroundColor;
    if (bg && bg !== 'transparent' && !/^rgba\(\s*0,\s*0,\s*0,\s*0\s*\)$/.test(bg)) return bg;
  }
  return '#ffffff';
}

/**
 * Marks what the clone needs to know about the live page: media that is off-screen (not fetched or drawn)
 * and sticky elements (moved to where they are stuck now, since the copy is not scrolled). Returns the
 * cleanup that removes the marks.
 */
function prepareLivePage(view: { width: number; height: number }, ignore: string): () => void {
  const marked: Element[] = [];
  const all = document.body.getElementsByTagName('*');
  if (all.length > MAX_PREPARED_ELEMENTS) return () => {};
  const stickies: HTMLElement[] = [];
  for (let i = 0; i < all.length; i++) {
    const el = all[i]!;
    if (el.matches(ignore)) continue;
    const rect = el.getBoundingClientRect();
    const offscreen =
      rect.bottom < -MARGIN ||
      rect.top > view.height + MARGIN ||
      rect.right < -MARGIN ||
      rect.left > view.width + MARGIN;
    const style = getComputedStyle(el);
    if (offscreen) {
      const tag = el.tagName;
      if (tag === 'IMG' || tag === 'VIDEO' || tag === 'IFRAME' || tag === 'image' || style.backgroundImage !== 'none') {
        el.setAttribute(OFFSCREEN_ATTR, '');
        marked.push(el);
      }
    }
    if (style.position === 'sticky' && el instanceof HTMLElement) stickies.push(el);
  }
  // Read every stuck position first, then where each element would sit unstuck.
  const stuck = stickies.map((el) => el.getBoundingClientRect());
  stickies.forEach((el, index) => {
    const prevPosition = el.style.getPropertyValue('position');
    const prevPriority = el.style.getPropertyPriority('position');
    el.style.setProperty('position', 'static', 'important');
    const natural = el.getBoundingClientRect();
    el.style.setProperty('position', prevPosition, prevPriority);
    if (!prevPosition) el.style.removeProperty('position');
    const dx = Math.round(stuck[index]!.left - natural.left);
    const dy = Math.round(stuck[index]!.top - natural.top);
    if (dx || dy) {
      el.setAttribute(STICKY_ATTR, `${dx},${dy}`);
      marked.push(el);
    }
  });
  return () => {
    for (const el of marked) {
      el.removeAttribute(OFFSCREEN_ATTR);
      el.removeAttribute(STICKY_ATTR);
    }
  };
}

function cloneAdjuster(mask: string) {
  return (node: Node): void => {
    if (!(node instanceof Element)) return;
    const el = node as HTMLElement;
    if (el.hasAttribute(OFFSCREEN_ATTR)) {
      el.removeAttribute(OFFSCREEN_ATTR);
      if (el instanceof HTMLImageElement) {
        el.removeAttribute('srcset');
        el.src = BLANK_IMAGE;
      }
      if (el instanceof HTMLVideoElement) el.removeAttribute('poster');
      el.style?.setProperty('background-image', 'none', 'important');
    }
    const sticky = el.getAttribute(STICKY_ATTR);
    if (sticky) {
      el.removeAttribute(STICKY_ATTR);
      const [dx, dy] = sticky.split(',').map(Number);
      el.style.setProperty('position', 'relative', 'important');
      el.style.setProperty('inset', 'auto', 'important');
      el.style.setProperty('left', `${dx}px`, 'important');
      el.style.setProperty('top', `${dy}px`, 'important');
    }
    if (el.matches?.(mask)) {
      el.style.setProperty('background', '#cbd5e1', 'important');
      el.style.setProperty('color', 'transparent', 'important');
      el.style.setProperty('text-shadow', 'none', 'important');
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
        el.value = '';
        el.setAttribute('value', '');
        el.removeAttribute('placeholder');
      }
    }
  };
}

/** Skips ignored elements and whatever sits inside a masked element (the element keeps its size). */
function nodeFilter(ignore: string, mask: string) {
  return (node: Node): boolean => {
    if (!(node instanceof Element)) {
      return !node.parentElement?.closest(mask);
    }
    if (node.matches(ignore)) return false;
    const tag = node.tagName;
    if (tag === 'SCRIPT' || tag === 'NOSCRIPT' || tag === 'TEMPLATE') return false;
    return !node.parentElement?.closest(mask);
  };
}

/**
 * Draws what the user sees in `rect` from the page's DOM (no permission prompt). The page is copied with
 * its computed styles and rendered by the browser itself; the body is shifted by the scroll position so fixed
 * elements stay where they are on screen. Content from other sites that does not allow it (some images,
 * embedded frames) comes out blank.
 */
export async function captureViewportArea(rect: ViewportRect, options: CaptureOptions = {}): Promise<PageCapture> {
  const ignore = joinSelectors(DEFAULT_IGNORE_SELECTOR, options.ignore);
  const mask = joinSelectors(DEFAULT_MASK_SELECTOR, options.mask);
  const view = viewportSize();
  const scroll = { x: Math.round(window.scrollX), y: Math.round(window.scrollY) };
  const x = Math.max(0, Math.min(rect.x, view.width));
  const y = Math.max(0, Math.min(rect.y, view.height));
  const width = Math.max(1, Math.min(rect.width, view.width - x));
  const height = Math.max(1, Math.min(rect.height, view.height - y));
  // Device pixels for sharp text, capped so a large area stays well under the upload limit.
  const longest = Math.max(width, height);
  const scale = Math.max(1, Math.min(window.devicePixelRatio || 1, 2, 4096 / longest));

  const body = document.body;
  const bodyStyle = getComputedStyle(body);
  const background = pageBackground();
  // In quirks mode the body itself scrolls, and the library already shifts its children by that scroll.
  const shift = document.scrollingElement === body ? { x: 0, y: 0 } : scroll;
  const cleanup = prepareLivePage(view, ignore);
  let full: HTMLCanvasElement;
  try {
    // A detached stand-in, so the library does not wait for every lazy image on the page to load:
    // off-screen images are blanked in the copy and on-screen ones are fetched again anyway.
    // Swapping `node` relies on modern-screenshot's context shape, so the dependency is pinned (4.7.0).
    const context = await createContext(document.createElement('div'), {
      width: view.width,
      height: view.height,
      scale,
      backgroundColor: background,
      timeout: 8000,
      drawImageInterval: 30,
      features: { restoreScrollPosition: true },
      filter: nodeFilter(ignore, mask),
      onCloneEachNode: cloneAdjuster(mask),
      style: {
        position: 'relative',
        left: `${-shift.x}px`,
        top: `${-shift.y}px`,
        width: bodyStyle.width,
        height: 'auto',
        minHeight: `${Math.max(view.height, body.scrollHeight)}px`,
        overflow: 'visible',
        transform: 'none',
      } as Partial<CSSStyleDeclaration>,
    });
    try {
      (context as unknown as { node: Node }).node = body;
      full = await domToCanvas(context);
    } finally {
      destroyContext(context);
    }
  } finally {
    cleanup();
  }

  const out = document.createElement('canvas');
  out.width = Math.max(1, Math.round(width * scale));
  out.height = Math.max(1, Math.round(height * scale));
  const ctx = out.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, out.width, out.height);
  const sx = full.width / view.width;
  const sy = full.height / view.height;
  ctx.drawImage(full, x * sx, y * sy, width * sx, height * sy, 0, 0, out.width, out.height);
  return { canvas: out, scale, viewport: view, scroll };
}

/** Thrown by `canvasToUploadBlob` when no format fits under the size limit. */
export class ScreenshotTooLargeError extends Error {
  constructor() {
    super('The screenshot is too large to send.');
    this.name = 'ScreenshotTooLargeError';
  }
}

/** WebP when the browser encodes it (much smaller for photos), else PNG, else JPEG when PNG is too big. */
export async function canvasToUploadBlob(canvas: HTMLCanvasElement, maxBytes: number): Promise<Blob> {
  const encode = (type: string, quality?: number) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), type, quality));
  const webp = await encode('image/webp', 0.92);
  if (webp && webp.type === 'image/webp' && webp.size <= maxBytes) return webp;
  const png = await encode('image/png');
  if (png && png.size <= maxBytes) return png;
  for (const quality of [0.85, 0.7, 0.5]) {
    const jpeg = await encode('image/jpeg', quality);
    if (jpeg && jpeg.size <= maxBytes) return jpeg;
  }
  throw new ScreenshotTooLargeError();
}
