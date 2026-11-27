import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { ANNOTATION_COLORS, isTrivial, renderAnnotated, type Annotation, type AnnotationTool } from './annotations.ts';
import { canvasToUploadBlob, ScreenshotTooLargeError } from './capture.ts';
import {
  ArrowUpRightIcon,
  EyeOffIcon,
  ImagePlusIcon,
  LoaderIcon,
  PencilIcon,
  RotateCcwIcon,
  SquareIcon,
  TrashIcon,
  TypeIcon,
  UndoIcon,
  XIcon,
  type Icon,
} from './icons.tsx';
import type { BugFinderLabels } from './labels.ts';

/** The screenshot being marked up: `scale` image pixels per CSS pixel of the page. */
export type BugShot = { canvas: HTMLCanvasElement; scale: number; method: 'dom' | 'upload' };

/** How the form treats the reporter's email. */
export type EmailMode = 'required' | 'optional' | 'off';

export type BugReportDraft = {
  message: string;
  /** The verified email when there is one, else what was typed ('' when none). */
  email: string;
  emailVerified: boolean;
  honeypot: string;
  screenshot: Blob | null;
  original: Blob | null;
  annotationCount: number;
  captureMethod: 'dom' | 'upload' | 'none';
};

/** Thrown by `onSubmit` to show a message, next to `field` when it names an input ("message" or "email"). */
export type BugReportSubmitError = Error & { field?: string | null };

const COLOR_LABELS: Record<string, keyof BugFinderLabels> = {
  '#ef4444': 'colorRed',
  '#f59e0b': 'colorYellow',
  '#2563eb': 'colorBlue',
  '#111827': 'colorBlack',
};
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MESSAGE_MAX = 5000;
const UPLOAD_LONGEST_SIDE = 4096;

type TextEdit = { x: number; y: number; left: number; top: number; size: number; fontPx: number; value: string };

async function imageFileToCanvas(file: Blob): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file);
  const ratio = Math.min(1, UPLOAD_LONGEST_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
  canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  return canvas;
}

function renderTo(base: HTMLCanvasElement, list: readonly Annotation[]): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = base.width;
  out.height = base.height;
  const ctx = out.getContext('2d');
  if (ctx) renderAnnotated(ctx, base, out.width, out.height, list);
  return out;
}

/** "We'll send updates to {email}." with the address in bold. */
function UpdatesTo({ template, email }: { template: string; email: string }) {
  const [before, after = ''] = template.split('{email}');
  return (
    <>
      {before}
      <span className="bf-verified-email">{email}</span>
      {after}
    </>
  );
}

/**
 * Step two of a bug report: the screenshot with drawing tools, what went wrong and the email for
 * updates, on one screen.
 */
export function BugReportEditor({
  shot: initialShot,
  captureFailed,
  verifiedEmail,
  defaultEmail,
  emailMode,
  maxImageBytes,
  labels,
  onRetake,
  onCancel,
  onSubmit,
}: {
  shot: BugShot | null;
  captureFailed: boolean;
  verifiedEmail: string;
  defaultEmail: string;
  emailMode: EmailMode;
  maxImageBytes: number;
  labels: BugFinderLabels;
  onRetake: () => void;
  onCancel: () => void;
  onSubmit: (draft: BugReportDraft) => Promise<void>;
}) {
  const [shot, setShot] = useState<BugShot | null>(initialShot);
  const [shapes, setShapes] = useState<Annotation[]>([]);
  const [draft, setDraftState] = useState<Annotation | null>(null);
  const draftRef = useRef<Annotation | null>(null);
  const [tool, setTool] = useState<AnnotationTool>('box');
  const [color, setColor] = useState<string>(ANNOTATION_COLORS[0]);
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState(defaultEmail);
  const [honeypot, setHoneypot] = useState('');
  const [error, setError] = useState<{ message: string; field: string | null } | null>(null);
  const [sending, setSending] = useState(false);
  const [textEdit, setTextEditState] = useState<TextEdit | null>(null);
  const textEditRef = useRef<TextEdit | null>(null);
  const [stageSize, setStageSize] = useState<{ width: number; height: number } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const messageRef = useRef<HTMLTextAreaElement | null>(null);
  const pointerId = useRef<number | null>(null);

  const tools: Array<{ id: AnnotationTool; label: string; Icon: Icon }> = [
    { id: 'box', label: labels.toolBox, Icon: SquareIcon },
    { id: 'arrow', label: labels.toolArrow, Icon: ArrowUpRightIcon },
    { id: 'pen', label: labels.toolPen, Icon: PencilIcon },
    { id: 'text', label: labels.toolText, Icon: TypeIcon },
    { id: 'hide', label: labels.toolHide, Icon: EyeOffIcon },
  ];

  // Pointer and key handlers read these synchronously; the state copies drive rendering.
  const setDraft = useCallback((next: Annotation | null) => {
    draftRef.current = next;
    setDraftState(next);
  }, []);
  const setTextEdit = useCallback((next: TextEdit | null) => {
    textEditRef.current = next;
    setTextEditState(next);
  }, []);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => setStageSize({ width: el.clientWidth, height: el.clientHeight });
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [shot]);

  useEffect(() => {
    messageRef.current?.focus({ preventScroll: true });
  }, []);

  // Redraw on every change (the drag in progress included).
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !shot) return;
    if (canvas.width !== shot.canvas.width) canvas.width = shot.canvas.width;
    if (canvas.height !== shot.canvas.height) canvas.height = shot.canvas.height;
    const ctx = canvas.getContext('2d');
    if (ctx) renderAnnotated(ctx, shot.canvas, canvas.width, canvas.height, draft ? [...shapes, draft] : shapes);
  }, [shot, shapes, draft]);

  const display = (() => {
    if (!shot || !stageSize) return null;
    const naturalWidth = shot.canvas.width / shot.scale;
    const naturalHeight = shot.canvas.height / shot.scale;
    const pad = 24;
    const factor = Math.min((stageSize.width - pad) / naturalWidth, (stageSize.height - pad) / naturalHeight, 2);
    return {
      width: Math.max(1, Math.floor(naturalWidth * factor)),
      height: Math.max(1, Math.floor(naturalHeight * factor)),
    };
  })();

  const loadImage = useCallback(
    async (file: Blob) => {
      if (!file.type.startsWith('image/')) {
        setError({ message: labels.errorNotAnImage, field: null });
        return;
      }
      try {
        const canvas = await imageFileToCanvas(file);
        setShot({ canvas, scale: Math.max(1, window.devicePixelRatio || 1), method: 'upload' });
        setShapes([]);
        setError(null);
      } catch {
        setError({ message: labels.errorImageUnreadable, field: null });
      }
    },
    [labels.errorNotAnImage, labels.errorImageUnreadable],
  );

  // Without a screenshot, a pasted image becomes one.
  useEffect(() => {
    if (shot) return;
    const onPaste = (e: ClipboardEvent) => {
      const item = Array.from(e.clipboardData?.items ?? []).find((i) => i.type.startsWith('image/'));
      const file = item?.getAsFile();
      if (file) {
        e.preventDefault();
        void loadImage(file);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [shot, loadImage]);

  const commitText = useCallback(() => {
    const edit = textEditRef.current;
    if (!edit) return;
    setTextEdit(null);
    const text = edit.value.trimEnd();
    if (text.trim())
      setShapes((list) => [...list, { type: 'text', x: edit.x, y: edit.y, text, color, size: edit.size }]);
  }, [color, setTextEdit]);

  const undo = useCallback(() => setShapes((list) => list.slice(0, -1)), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.composedPath()[0];
      const typing = target instanceof HTMLTextAreaElement || target instanceof HTMLInputElement;
      if (!typing && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        undo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo]);

  const toImage = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = e.currentTarget;
    const rect = canvas.getBoundingClientRect();
    const ratio = canvas.width / rect.width;
    return { x: (e.clientX - rect.left) * ratio, y: (e.clientY - rect.top) * ratio, ratio, rect };
  };

  const down = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (sending || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const { x, y, ratio, rect } = toImage(e);
    const size = Math.max(2, 3 * ratio);
    if (tool === 'text') {
      e.preventDefault();
      commitText();
      const wrap = wrapRef.current?.getBoundingClientRect();
      setTextEdit({
        x,
        y,
        left: e.clientX - (wrap?.left ?? rect.left),
        top: e.clientY - (wrap?.top ?? rect.top),
        size,
        fontPx: (size * 6) / ratio,
        value: '',
      });
      return;
    }
    e.preventDefault();
    pointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    if (tool === 'box' || tool === 'hide') setDraft({ type: tool, x, y, w: 0, h: 0, color, size });
    else if (tool === 'arrow') setDraft({ type: 'arrow', x1: x, y1: y, x2: x, y2: y, color, size });
    else setDraft({ type: 'pen', points: [[x, y]], color, size });
  };

  const move = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const d = draftRef.current;
    if (pointerId.current !== e.pointerId || !d) return;
    const { x, y } = toImage(e);
    if (d.type === 'box' || d.type === 'hide') setDraft({ ...d, w: x - d.x, h: y - d.y });
    else if (d.type === 'arrow') setDraft({ ...d, x2: x, y2: y });
    else if (d.type === 'pen') setDraft({ ...d, points: [...d.points, [x, y]] });
  };

  const up = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (pointerId.current !== e.pointerId) return;
    pointerId.current = null;
    const d = draftRef.current;
    setDraft(null);
    if (d && !isTrivial(d)) setShapes((list) => [...list, d]);
  };

  const onTextKey = (e: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      commitText();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setTextEdit(null);
    }
  };

  const pickFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) void loadImage(file);
  };

  const askEmail = !verifiedEmail && emailMode !== 'off';

  const send = async () => {
    if (sending) return;
    commitText();
    const text = message.trim();
    if (!text) {
      setError({ message: labels.errorMessageRequired, field: 'message' });
      messageRef.current?.focus();
      return;
    }
    const typedEmail = askEmail ? email.trim() : '';
    if (askEmail) {
      if (typedEmail && !EMAIL_RE.test(typedEmail)) {
        setError({ message: labels.errorEmailInvalid, field: 'email' });
        return;
      }
      if (emailMode === 'required' && !typedEmail) {
        setError({ message: labels.errorEmailRequired, field: 'email' });
        return;
      }
    }
    setSending(true);
    setError(null);
    try {
      let screenshot: Blob | null = null;
      let original: Blob | null = null;
      if (shot) {
        screenshot = await canvasToUploadBlob(
          shapes.length ? renderTo(shot.canvas, shapes) : shot.canvas,
          maxImageBytes,
        );
        // The clean copy keeps the hidden areas hidden; it is only worth sending when other marks were drawn.
        const hidden = shapes.filter((s) => s.type === 'hide');
        if (hidden.length < shapes.length) {
          original = await canvasToUploadBlob(
            hidden.length ? renderTo(shot.canvas, hidden) : shot.canvas,
            maxImageBytes,
          );
        }
      }
      await onSubmit({
        message: text.slice(0, MESSAGE_MAX),
        email: verifiedEmail || typedEmail,
        emailVerified: Boolean(verifiedEmail),
        honeypot,
        screenshot,
        original,
        annotationCount: shapes.length,
        captureMethod: shot ? shot.method : 'none',
      });
    } catch (err) {
      if (err instanceof ScreenshotTooLargeError) {
        setError({ message: labels.errorTooLarge, field: null });
      } else {
        const e = err as BugReportSubmitError;
        setError({ message: e?.message || labels.errorSendFailed, field: e?.field ?? null });
      }
    } finally {
      setSending(false);
    }
  };

  const emailInvalid = error?.field === 'email';
  const messageInvalid = error?.field === 'message';
  const hint = textEdit ? labels.hintText : tool === 'hide' ? labels.hintHide : labels.hintDraw;

  return (
    <div className="bf-backdrop bf-backdrop-editor">
      <div role="dialog" aria-modal="true" aria-label={labels.dialogTitle} className="bf-dialog">
        <div className="bf-header">
          <p className="bf-title">{labels.dialogTitle}</p>
          <button type="button" aria-label={labels.close} onClick={onCancel} disabled={sending} className="bf-icon-btn">
            <XIcon />
          </button>
        </div>

        {shot ? (
          <div className="bf-toolbar" role="toolbar" aria-label={labels.toolbarAria}>
            {tools.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                aria-pressed={tool === id}
                title={id === 'hide' ? labels.toolHideTitle : label}
                onClick={() => {
                  if (textEdit) commitText();
                  setTool(id);
                }}
                className="bf-tool"
              >
                <Icon />
                <span className="bf-tool-label">{label}</span>
              </button>
            ))}
            <span className="bf-divider" aria-hidden="true" />
            {ANNOTATION_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={labels.colorAria(COLOR_LABELS[c] ? String(labels[COLOR_LABELS[c]]) : c)}
                aria-pressed={color === c}
                onClick={() => setColor(c)}
                className="bf-swatch"
                style={{ backgroundColor: c }}
              />
            ))}
            <span className="bf-spacer" />
            <button type="button" onClick={undo} disabled={shapes.length === 0} className="bf-tool">
              <UndoIcon />
              <span className="bf-tool-label-wide">{labels.undo}</span>
            </button>
            <button
              type="button"
              onClick={() => setShapes([])}
              disabled={shapes.length === 0}
              aria-label={labels.clearAria}
              className="bf-tool"
            >
              <TrashIcon />
              <span className="bf-tool-label-wide">{labels.clear}</span>
            </button>
          </div>
        ) : null}

        <div ref={stageRef} className="bf-stage">
          {shot ? (
            <div
              ref={wrapRef}
              className="bf-canvas-wrap"
              style={display ? { width: display.width, height: display.height } : undefined}
            >
              <canvas
                ref={canvasRef}
                aria-label={labels.canvasAria}
                data-tool={tool}
                className="bf-canvas"
                onPointerDown={down}
                onPointerMove={move}
                onPointerUp={up}
                onPointerCancel={() => {
                  pointerId.current = null;
                  setDraft(null);
                }}
              />
              {textEdit ? (
                <textarea
                  autoFocus
                  rows={1}
                  value={textEdit.value}
                  placeholder={labels.textPlaceholder}
                  onChange={(e) => {
                    const current = textEditRef.current;
                    if (current) setTextEdit({ ...current, value: e.target.value });
                  }}
                  onKeyDown={onTextKey}
                  onBlur={commitText}
                  className="bf-text-input"
                  style={{ left: textEdit.left, top: textEdit.top, color, fontSize: textEdit.fontPx, fontWeight: 600 }}
                />
              ) : null}
            </div>
          ) : (
            <div className="bf-empty">
              <ImagePlusIcon className="bf-empty-icon" />
              <p className="bf-empty-text">{captureFailed ? labels.captureFailed : labels.noScreenshot}</p>
              <button type="button" onClick={() => fileRef.current?.click()} className="bf-choose">
                <ImagePlusIcon />
                {labels.chooseImage}
              </button>
              <p className="bf-small">{labels.pasteImage}</p>
            </div>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="bf-file"
            onChange={pickFile}
          />
        </div>

        <div className="bf-footer">
          {shot ? <p className="bf-small">{hint}</p> : null}
          <div className="bf-fields">
            <div>
              <label htmlFor="bf-message" className="bf-label">
                {labels.messageLabel}
              </label>
              <textarea
                id="bf-message"
                ref={messageRef}
                rows={3}
                maxLength={MESSAGE_MAX}
                value={message}
                onChange={(e) => {
                  setMessage(e.target.value);
                  if (messageInvalid) setError(null);
                }}
                placeholder={labels.messagePlaceholder}
                aria-invalid={messageInvalid || undefined}
                className="bf-input"
              />
            </div>
            {verifiedEmail ? (
              <p className="bf-verified">
                <UpdatesTo template={labels.updatesTo} email={verifiedEmail} />
              </p>
            ) : askEmail ? (
              <div>
                <label htmlFor="bf-email" className="bf-label">
                  {labels.emailLabel}
                  {emailMode === 'required' ? '' : labels.emailOptional}
                </label>
                <input
                  id="bf-email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (emailInvalid) setError(null);
                  }}
                  placeholder={labels.emailPlaceholder}
                  aria-invalid={emailInvalid || undefined}
                  className="bf-input"
                />
                <p className="bf-help">{labels.emailHelp}</p>
              </div>
            ) : null}
          </div>
          <input
            type="text"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
            className="bf-honeypot"
          />
          {error ? (
            <p role="alert" className="bf-error">
              {error.message}
            </p>
          ) : null}
          <div className="bf-actions">
            <button type="button" onClick={onRetake} disabled={sending} className="bf-secondary">
              <RotateCcwIcon />
              {labels.retake}
            </button>
            <span className="bf-spacer" />
            <button type="button" onClick={() => void send()} disabled={sending} className="bf-primary">
              {sending ? <LoaderIcon /> : null}
              {sending ? labels.sending : labels.send}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
