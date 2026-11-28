/**
 * Bug Finder's own styles, rendered in a <style> tag next to its elements, so it works without a CSS setup and
 * inside a shadow root. Every rule is scoped to `.bf-root`. Colors come from CSS variables with fallbacks: set
 * them on `BugFinder`'s `style`, or anywhere above it (`:root` works too).
 *
 *   --bf-bg          dialog and card background
 *   --bf-fg          text
 *   --bf-muted       hover and stage background
 *   --bf-muted-fg    secondary text
 *   --bf-border      dividers and outlines
 *   --bf-input       input borders
 *   --bf-field       input and floating bar background
 *   --bf-accent      primary button
 *   --bf-accent-fg   primary button text
 *   --bf-ring        input focus ring
 *   --bf-danger      errors
 *   --bf-success     the "sent" check mark
 *   --bf-backdrop    behind the dialog
 *   --bf-shade       around the area being selected
 *   --bf-selection   outline of the area being selected
 *   --bf-font        font family (inherits from the page when unset)
 *   --bf-z           z-index of every layer (default 2147483000)
 */

const BG = 'var(--bf-bg, #ffffff)';
const FG = 'var(--bf-fg, #0f172a)';
const MUTED = 'var(--bf-muted, #f1f5f9)';
const MUTED_FG = 'var(--bf-muted-fg, #64748b)';
const BORDER = 'var(--bf-border, #e2e8f0)';
const INPUT = 'var(--bf-input, #cbd5e1)';
const FIELD = 'var(--bf-field, #ffffff)';
const ACCENT = 'var(--bf-accent, #2563eb)';
const ACCENT_FG = 'var(--bf-accent-fg, #ffffff)';
const RING = 'var(--bf-ring, #2563eb)';
const DANGER = 'var(--bf-danger, #dc2626)';
const SUCCESS = 'var(--bf-success, #10b981)';
const BACKDROP = 'var(--bf-backdrop, rgba(15, 23, 42, 0.5))';
const Z = 'var(--bf-z, 2147483000)';

const SHADOW_SM = '0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)';
const SHADOW_MD = '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)';
const SHADOW_XL = '0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)';
const SHADOW_2XL = '0 25px 50px -12px rgb(0 0 0 / 0.25)';
const COLORS =
  'transition-property: color, background-color, border-color, outline-color, fill, stroke; transition-duration: 150ms; transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);';
const XS = 'font-size: 12px; line-height: 1.3333;';
const SM = 'font-size: 14px; line-height: 1.4286;';

const R = '.bf-root';

export const BUG_FINDER_CSS: string = `
${R} { display: contents; font-family: var(--bf-font); font-size: 16px; line-height: 1.5; -webkit-text-size-adjust: 100%; }
${R} :where(*, ::before, ::after) { box-sizing: border-box; margin: 0; padding: 0; border: 0 solid; }
${R} :where(button, input, textarea, a) { font: inherit; color: inherit; letter-spacing: inherit; text-transform: none; background: transparent; }
${R} :where(button) { appearance: none; -webkit-appearance: none; cursor: default; }
${R} :where(button:not(:disabled)) { cursor: pointer; }
${R} :where(svg, canvas) { display: block; }
${R} :where(input, textarea)::placeholder { color: color-mix(in oklab, currentColor 50%, transparent); opacity: 1; }

@keyframes bf-fade-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes bf-spin { to { transform: rotate(360deg); } }

${R} .bf-icon { width: 16px; height: 16px; flex-shrink: 0; }
${R} .bf-spin { animation: bf-spin 1s linear infinite; }

${R} .bf-select { position: fixed; inset: 0; z-index: ${Z}; user-select: none; -webkit-user-select: none; touch-action: none; cursor: crosshair; }
${R} .bf-select[data-busy] { cursor: progress; }
${R} .bf-select-rect { position: absolute; border-radius: 3px; pointer-events: none; }
${R} .bf-select-size { position: absolute; right: 4px; bottom: 4px; border-radius: 4px; background: rgb(0 0 0 / 0.7); padding: 2px 6px; font-size: 11px; font-weight: 500; color: #ffffff; font-variant-numeric: tabular-nums; }
${R} .bf-select-busy { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; pointer-events: none; }
${R} .bf-pill { display: flex; align-items: center; gap: 8px; border-radius: 9999px; background: color-mix(in srgb, ${FIELD} 95%, transparent); padding: 8px 16px; ${SM} font-weight: 500; color: ${FG}; box-shadow: ${SHADOW_XL}; }
${R} .bf-select-bar { position: absolute; left: 0; right: 0; top: calc(12px + env(safe-area-inset-top, 0px)); margin-inline: auto; display: flex; width: fit-content; max-width: calc(100vw - 24px); align-items: center; gap: 4px; border-radius: 9999px; background: color-mix(in srgb, ${FIELD} 95%, transparent); padding: 4px 4px 4px 16px; ${SM} color: ${FG}; box-shadow: ${SHADOW_XL}; }
${R} .bf-select-hint { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 500; }
${R} .bf-select-esc { display: none; color: ${MUTED_FG}; white-space: nowrap; }
${R} .bf-select-whole { margin-left: 4px; display: inline-flex; flex-shrink: 0; align-items: center; gap: 6px; border-radius: 9999px; padding: 6px 12px; ${XS} font-weight: 600; white-space: nowrap; ${COLORS} }
${R} .bf-select-whole .bf-icon { width: 14px; height: 14px; }
${R} .bf-select-whole-label { display: none; }

${R} .bf-icon-btn { display: inline-flex; flex-shrink: 0; align-items: center; justify-content: center; width: 32px; height: 32px; border-radius: 9999px; ${COLORS} }
${R} .bf-icon-btn:disabled { opacity: 0.5; }

${R} .bf-backdrop { position: fixed; inset: 0; z-index: ${Z}; display: flex; align-items: center; justify-content: center; background: ${BACKDROP}; }
${R} .bf-backdrop-card { padding: 16px; }
${R} .bf-dialog { position: relative; display: flex; flex-direction: column; width: 100%; height: 100%; overflow-y: auto; overscroll-behavior: contain; background: ${BG}; color: ${FG}; box-shadow: ${SHADOW_2XL}; padding-top: env(safe-area-inset-top, 0px); padding-bottom: env(safe-area-inset-bottom, 0px); }
${R} .bf-header { display: flex; flex-shrink: 0; align-items: center; gap: 8px; border-bottom: 1px solid ${BORDER}; padding: 12px 16px; }
${R} .bf-title { flex: 1 1 0%; ${SM} font-weight: 600; }

${R} .bf-toolbar { display: flex; flex-shrink: 0; flex-wrap: wrap; align-items: center; gap: 4px; border-bottom: 1px solid ${BORDER}; padding: 8px 12px; }
${R} .bf-tool { display: inline-flex; align-items: center; gap: 6px; border-radius: 8px; padding: 6px 10px; ${XS} font-weight: 500; color: ${FG}; ${COLORS} }
${R} .bf-tool[aria-pressed='true'] { background: ${FG}; color: ${FIELD}; }
${R} .bf-tool:disabled { opacity: 0.4; }
${R} .bf-tool-label, ${R} .bf-tool-label-wide { display: none; }
${R} .bf-divider { margin: 0 4px; width: 1px; height: 20px; background: ${BORDER}; }
${R} .bf-swatch { width: 24px; height: 24px; border-radius: 9999px; border: 2px solid transparent; box-shadow: inset 0 0 0 1px color-mix(in srgb, ${FG} 22%, transparent); transition: transform 150ms cubic-bezier(0.4, 0, 0.2, 1); }
${R} .bf-swatch[aria-pressed='true'] { border-color: ${FG}; transform: scale(1.1); }
${R} .bf-spacer { flex: 1 1 0%; }

${R} .bf-stage { position: relative; display: flex; flex: 1 1 0%; min-height: 220px; align-items: center; justify-content: center; overflow: hidden; background: color-mix(in srgb, ${MUTED} 60%, transparent); }
${R} .bf-canvas-wrap { position: relative; }
${R} .bf-canvas { width: 100%; height: 100%; border-radius: 6px; background: #ffffff; box-shadow: 0 0 0 1px rgb(0 0 0 / 0.1), ${SHADOW_MD}; touch-action: none; cursor: crosshair; }
${R} .bf-canvas[data-tool='text'] { cursor: text; }
${R} .bf-text-input { position: absolute; min-width: 128px; resize: none; border: 1px dashed color-mix(in srgb, ${FG} 40%, transparent); background: rgb(255 255 255 / 0.85); padding: 0 4px; line-height: 1.25; outline: none; }
${R} .bf-empty { display: flex; max-width: 384px; flex-direction: column; align-items: center; gap: 12px; padding: 0 24px; text-align: center; }
${R} .bf-empty-icon { width: 32px; height: 32px; color: ${MUTED_FG}; }
${R} .bf-empty-text { ${SM} color: ${MUTED_FG}; }
${R} .bf-choose { display: inline-flex; align-items: center; gap: 6px; border-radius: 8px; border: 1px solid ${BORDER}; background: ${BG}; padding: 8px 12px; ${XS} font-weight: 600; ${COLORS} }
${R} .bf-small { font-size: 11px; color: ${MUTED_FG}; }
${R} .bf-file { display: none; }

${R} .bf-footer { position: relative; flex-shrink: 0; border-top: 1px solid ${BORDER}; padding: 12px 16px; }
${R} .bf-footer > * + * { margin-top: 12px; }
${R} .bf-fields { display: grid; gap: 12px; }
${R} .bf-label { display: block; margin-bottom: 4px; ${XS} font-weight: 500; }
${R} .bf-input { width: 100%; border-radius: 8px; border: 1px solid ${INPUT}; background: ${FIELD}; padding: 8px 12px; ${SM} color: inherit; outline: none; }
${R} textarea.bf-input { resize: none; }
${R} .bf-input:focus { box-shadow: 0 0 0 2px color-mix(in srgb, ${RING} 40%, transparent); }
${R} .bf-input[aria-invalid='true'] { border-color: ${DANGER}; }
${R} .bf-verified { ${XS} color: ${MUTED_FG}; }
${R} .bf-verified-email { font-weight: 500; color: ${FG}; word-break: break-all; }
${R} .bf-help { margin-top: 4px; font-size: 11px; color: ${MUTED_FG}; }
${R} .bf-honeypot { position: absolute; left: -9999px; width: 1px; height: 1px; opacity: 0; }
${R} .bf-error { ${XS} color: ${DANGER}; }
${R} .bf-actions { display: flex; align-items: center; gap: 8px; padding-top: 4px; }
${R} .bf-secondary { display: inline-flex; align-items: center; gap: 6px; border-radius: 8px; padding: 8px 12px; ${XS} font-weight: 600; ${COLORS} }
${R} .bf-secondary:disabled { opacity: 0.5; }
${R} .bf-primary { display: inline-flex; align-items: center; justify-content: center; gap: 8px; border-radius: 8px; padding: 8px 16px; ${SM} font-weight: 600; background: ${ACCENT}; color: ${ACCENT_FG}; box-shadow: ${SHADOW_SM}; transition: opacity 150ms cubic-bezier(0.4, 0, 0.2, 1); }
${R} .bf-primary-flat { box-shadow: none; }

${R} .bf-card { width: 100%; max-width: 384px; border-radius: 16px; border: 1px solid ${BORDER}; background: ${BG}; padding: 24px; text-align: center; color: ${FG}; box-shadow: ${SHADOW_2XL}; }
${R} .bf-success-icon { margin: 0 auto; width: 40px; height: 40px; color: ${SUCCESS}; }
${R} .bf-done-title { margin-top: 12px; font-size: 16px; line-height: 1.5; font-weight: 600; }
${R} .bf-done-detail { margin-top: 4px; ${SM} color: ${MUTED_FG}; }
${R} .bf-done-actions { margin-top: 20px; display: flex; flex-direction: column; gap: 8px; }
${R} .bf-link { display: inline-flex; align-items: center; justify-content: center; gap: 6px; border-radius: 8px; border: 1px solid ${BORDER}; padding: 8px 16px; ${SM} font-weight: 600; text-decoration: none; ${COLORS} }

@media (hover: hover) {
  ${R} .bf-select-whole:hover, ${R} .bf-icon-btn:hover, ${R} .bf-tool:not([aria-pressed='true']):hover, ${R} .bf-choose:hover,
  ${R} .bf-secondary:hover, ${R} .bf-link:hover { background: ${MUTED}; }
  ${R} .bf-primary:hover { opacity: 0.9; }
}
${R} .bf-primary:disabled { opacity: 0.6; }

@media (pointer: coarse) {
  ${R} .bf-tool { padding-top: 8px; padding-bottom: 8px; }
  ${R} .bf-swatch { width: 32px; height: 32px; }
}
@media (min-width: 400px) {
  ${R} .bf-select-whole-label { display: inline; }
}
@media (min-width: 420px) {
  ${R} .bf-tool-label { display: inline; }
}
@media (min-width: 520px) {
  ${R} .bf-tool-label-wide { display: inline; }
}
@media (min-width: 640px) {
  ${R} .bf-select-esc { display: inline; }
  ${R} .bf-backdrop-editor { padding: 16px; }
  ${R} .bf-dialog { width: min(980px, calc(100vw - 32px)); height: auto; max-height: calc(100dvh - 32px); overflow: hidden; border-radius: 16px; border: 1px solid ${BORDER}; }
  ${R} .bf-stage { flex: 0 1 auto; height: min(60vh, 600px); min-height: 160px; }
  ${R} .bf-footer { overflow-y: auto; }
  ${R} .bf-fields { grid-template-columns: minmax(0, 1fr) 256px; align-items: start; }
  ${R} .bf-verified { padding-top: 24px; }
}
@media (prefers-reduced-motion: no-preference) {
  ${R} .bf-backdrop { animation: bf-fade-in 200ms ease; }
}
`;
