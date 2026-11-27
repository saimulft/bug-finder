import { viewportSize } from './capture.ts';

export type BugReportPage = {
  /** The page address without its query string or hash (those often carry tokens). */
  url: string;
  title: string;
  /** The previous page, also without its query string or hash. */
  referrer: string;
};

export type BugReportEnvironment = {
  /** CSS pixels, `1280x720`. */
  viewport: string;
  /** Device screen in CSS pixels, `1920x1080`. */
  screen: string;
  pixelRatio: number;
  language: string;
  timezone: string;
  /** `desktop`, `tablet` or `mobile`. */
  device: 'desktop' | 'tablet' | 'mobile';
  userAgent: string;
};

/** An address without its query string or hash; empty when it does not parse. */
export function urlWithoutQuery(raw: string): string {
  if (!raw) return '';
  try {
    const url = new URL(raw);
    return `${url.origin}${url.pathname}`;
  } catch {
    return '';
  }
}

/** What the page's device looks like (iPads report a desktop Safari user agent). */
export function deviceHint(): BugReportEnvironment['device'] {
  const ua = navigator.userAgent;
  if (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) return 'tablet';
  const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  if (!coarse) return 'desktop';
  return Math.min(window.screen?.width ?? 0, window.screen?.height ?? 0) >= 600 ? 'tablet' : 'mobile';
}

export function readEnvironment(): BugReportEnvironment {
  const view = viewportSize();
  let timezone = '';
  try {
    timezone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? '';
  } catch {
    /* optional */
  }
  return {
    viewport: `${Math.round(view.width)}x${Math.round(view.height)}`,
    screen: window.screen?.width ? `${window.screen.width}x${window.screen.height}` : '',
    pixelRatio: Math.round((window.devicePixelRatio || 1) * 100) / 100,
    language: navigator.language ?? '',
    timezone,
    device: deviceHint(),
    userAgent: navigator.userAgent ?? '',
  };
}

export function readPage(): BugReportPage {
  return {
    url: urlWithoutQuery(window.location.href),
    title: (document.title ?? '').slice(0, 300),
    referrer: urlWithoutQuery(document.referrer),
  };
}
