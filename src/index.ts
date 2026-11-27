export {
  BugFinder,
  BugFinderError,
  type BugFinderProps,
  type BugFinderResult,
  type BugFinderStyle,
  type BugReport,
} from './bug-finder.tsx';
export { defaultLabels, type BugFinderLabels } from './labels.ts';
export type { EmailMode } from './report-editor.tsx';
export type { BugReportEnvironment, BugReportPage } from './environment.ts';
export {
  captureViewportArea,
  canvasToUploadBlob,
  DEFAULT_IGNORE_SELECTOR,
  DEFAULT_MASK_SELECTOR,
  ScreenshotTooLargeError,
  type CaptureOptions,
  type PageCapture,
  type ViewportRect,
} from './capture.ts';
export { BUG_FINDER_CSS } from './styles.ts';
