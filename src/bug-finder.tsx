import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { captureViewportArea, viewportSize, type ViewportRect } from './capture.ts';
import { readEnvironment, readPage, type BugReportEnvironment, type BugReportPage } from './environment.ts';
import { CircleCheckIcon, ExternalLinkIcon } from './icons.tsx';
import { resolveLabels, type BugFinderLabels } from './labels.ts';
import { BugReportEditor, type BugReportDraft, type BugShot, type EmailMode } from './report-editor.tsx';
import { SelectionOverlay } from './selection-overlay.tsx';
import { BUG_FINDER_CSS } from './styles.ts';

/** Inline styles plus the `--bf-*` color variables. */
export type BugFinderStyle = CSSProperties & { [variable: `--bf-${string}`]: string | number | undefined };

/** What `onSubmit` receives. */
export type BugReport = {
  /** What went wrong, in the reporter's words (trimmed, at most 5000 characters). */
  message: string;
  /** The verified email when you passed one, else what the reporter typed ('' when none). */
  email: string;
  /** True when `email` is the `verifiedEmail` you passed. */
  emailVerified: boolean;
  /** The screenshot with every mark drawn on it (WebP, PNG or JPEG), or null without a screenshot. */
  screenshot: Blob | null;
  /**
   * The screenshot without the marks (areas hidden with the Hide tool stay hidden). Only set when marks other
   * than Hide were drawn, so you can show the clean page next to the marked one.
   */
  original: Blob | null;
  /** `dom`: drawn from the page; `upload`: an image the reporter chose or pasted; `none`: no image. */
  captureMethod: 'dom' | 'upload' | 'none';
  annotationCount: number;
  /** The selected area of the viewport in CSS pixels (`dom` captures only). */
  selection: ViewportRect | null;
  /** The page's scroll position when the screenshot was taken (`dom` captures only). */
  scroll: { x: number; y: number } | null;
  page: BugReportPage;
  env: BugReportEnvironment;
  /** A hidden field that people never fill in: drop the report when it is not empty. */
  honeypot: string;
};

/** What the "sent" card shows; return it from `onSubmit` (all optional). */
export type BugFinderResult = {
  title?: string;
  detail?: string;
  /** A link to follow the report, e.g. the ticket in your tracker. */
  link?: { href: string; label: string };
};

export type BugFinderProps = {
  /**
   * Sends the report. Throw to keep the form open with an error: the error's message is shown, next to the
   * field named by its `field` property ("message" or "email") when it has one (see `BugFinderError`).
   */
  onSubmit: (report: BugReport) => Promise<BugFinderResult | void> | BugFinderResult | void;
  /** Bug Finder is done (cancelled, or the "sent" card was closed): stop rendering it. */
  onClose: () => void;
  /** Called once a report was sent, before the "sent" card shows. */
  onSent?: (report: BugReport) => void;
  /** The reporter's email when you already know and trust it: the form shows it instead of asking. */
  verifiedEmail?: string;
  /** Pre-fills the email field. */
  defaultEmail?: string;
  /** `required`, `optional` (default) or `off` (no email field). */
  email?: EmailMode;
  /** Elements left out of the screenshot (CSS selector), on top of `[data-bugfinder-ignore]`. */
  ignore?: string;
  /** Elements blanked out in the screenshot (CSS selector), on top of password fields and `[data-bugfinder-hide]`. */
  mask?: string;
  /** Largest image `onSubmit` receives, in bytes (default 10 MB); bigger screenshots are compressed to fit. */
  maxImageBytes?: number;
  /** Replaces any of the words Bug Finder shows. */
  labels?: Partial<BugFinderLabels>;
  /** Extra class on the root (it has `display: contents`), e.g. to set the `--bf-*` color variables. */
  className?: string;
  /** Inline style on the root, e.g. `{ '--bf-accent': '#7c3aed' }`. */
  style?: BugFinderStyle;
};

type Capture = {
  shot: BugShot | null;
  failed: boolean;
  selection: ViewportRect | null;
  scroll: { x: number; y: number } | null;
};

type Stage =
  { kind: 'select'; busy: boolean } | ({ kind: 'edit' } & Capture) | { kind: 'done'; result: BugFinderResult };

/** Thrown from `onSubmit` to show `message`, next to `field` ("message" or "email") when given. */
export class BugFinderError extends Error {
  readonly field: 'message' | 'email' | null;
  constructor(message: string, field: 'message' | 'email' | null = null) {
    super(message);
    this.name = 'BugFinderError';
    this.field = field;
  }
}

const DEFAULT_MAX_IMAGE_BYTES = 10 * 1024 * 1024;

function nextFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
}

/**
 * Bug Finder: drag over the problem, mark it up and describe it, then `onSubmit` gets the report. Render it when
 * someone asks to report a bug; it covers the page until `onClose`.
 */
export function BugFinder({
  onSubmit,
  onClose,
  onSent,
  verifiedEmail = '',
  defaultEmail = '',
  email = 'optional',
  ignore,
  mask,
  maxImageBytes = DEFAULT_MAX_IMAGE_BYTES,
  labels: labelOverrides,
  className,
  style,
}: BugFinderProps) {
  const labels = resolveLabels(labelOverrides);
  const [stage, setStage] = useState<Stage>({ kind: 'select', busy: false });
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const capture = useCallback(
    async (rect: ViewportRect) => {
      setStage({ kind: 'select', busy: true });
      // Let the spinner paint before the page is copied (that work blocks the main thread).
      await nextFrame();
      try {
        const result = await captureViewportArea(rect, { ignore, mask });
        if (!mounted.current) return;
        setStage({
          kind: 'edit',
          shot: { canvas: result.canvas, scale: result.scale, method: 'dom' },
          failed: false,
          selection: {
            x: Math.round(rect.x),
            y: Math.round(rect.y),
            width: Math.round(rect.width),
            height: Math.round(rect.height),
          },
          scroll: result.scroll,
        });
      } catch (err) {
        console.warn('[bug-finder] Screenshot failed', err);
        if (mounted.current) setStage({ kind: 'edit', shot: null, failed: true, selection: null, scroll: null });
      }
    },
    [ignore, mask],
  );

  const wholeScreen = useCallback(() => {
    const view = viewportSize();
    void capture({ x: 0, y: 0, width: view.width, height: view.height });
  }, [capture]);

  const submit = useCallback(
    async (draft: BugReportDraft, meta: Capture) => {
      const fromPage = draft.captureMethod === 'dom';
      const report: BugReport = {
        ...draft,
        selection: fromPage ? meta.selection : null,
        scroll: fromPage ? meta.scroll : null,
        page: readPage(),
        env: readEnvironment(),
      };
      const result = await onSubmit(report);
      onSent?.(report);
      if (mounted.current) setStage({ kind: 'done', result: result ?? {} });
    },
    [onSubmit, onSent],
  );

  // Esc closes the "sent" card.
  useEffect(() => {
    if (stage.kind !== 'done') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stage.kind, onClose]);

  let body;
  if (stage.kind === 'select') {
    body = (
      <SelectionOverlay
        busy={stage.busy}
        labels={labels}
        onSelect={(rect) => void capture(rect)}
        onWholeScreen={wholeScreen}
        onCancel={onClose}
      />
    );
  } else if (stage.kind === 'edit') {
    body = (
      <BugReportEditor
        shot={stage.shot}
        captureFailed={stage.failed}
        verifiedEmail={verifiedEmail.trim()}
        defaultEmail={defaultEmail}
        emailMode={email}
        maxImageBytes={maxImageBytes}
        labels={labels}
        onRetake={() => setStage({ kind: 'select', busy: false })}
        onCancel={onClose}
        onSubmit={(draft) => submit(draft, stage)}
      />
    );
  } else {
    const { title, detail, link } = stage.result;
    body = (
      <div className="bf-backdrop bf-backdrop-card">
        <div role="dialog" aria-modal="true" aria-label={labels.doneAria} className="bf-card">
          <CircleCheckIcon className="bf-success-icon" />
          <p className="bf-done-title">{title ?? labels.doneTitle}</p>
          <p className="bf-done-detail">{detail ?? labels.doneDetail}</p>
          <div className="bf-done-actions">
            {link?.href ? (
              <a href={link.href} target="_blank" rel="noopener noreferrer" className="bf-link">
                {link.label}
                <ExternalLinkIcon />
              </a>
            ) : null}
            <button type="button" autoFocus onClick={onClose} className="bf-primary bf-primary-flat">
              {labels.done}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={className ? `bf-root ${className}` : 'bf-root'} style={style} data-bugfinder-ignore="">
      <style>{BUG_FINDER_CSS}</style>
      {body}
    </div>
  );
}
