/** Every word Bug Finder shows. Pass `labels` to translate or reword any of them. */
export type BugFinderLabels = {
  // Step one: select the area
  selectAria: string;
  selectHint: string;
  selectEscHint: string;
  wholeScreen: string;
  cancel: string;
  capturing: string;

  // Step two: mark up and describe
  dialogTitle: string;
  close: string;
  toolbarAria: string;
  toolBox: string;
  toolArrow: string;
  toolPen: string;
  toolText: string;
  toolHide: string;
  toolHideTitle: string;
  colorRed: string;
  colorYellow: string;
  colorBlue: string;
  colorBlack: string;
  /** Accessible name of a color swatch, e.g. "Red marks". */
  colorAria: (color: string) => string;
  undo: string;
  clear: string;
  clearAria: string;
  canvasAria: string;
  textPlaceholder: string;
  hintDraw: string;
  hintHide: string;
  hintText: string;
  noScreenshot: string;
  captureFailed: string;
  chooseImage: string;
  pasteImage: string;
  messageLabel: string;
  messagePlaceholder: string;
  emailLabel: string;
  emailOptional: string;
  emailPlaceholder: string;
  emailHelp: string;
  /** Shown instead of the email field when the email is known; `{email}` marks where the address goes. */
  updatesTo: string;
  retake: string;
  send: string;
  sending: string;

  // Errors
  errorMessageRequired: string;
  errorEmailInvalid: string;
  errorEmailRequired: string;
  errorSendFailed: string;
  errorNotAnImage: string;
  errorImageUnreadable: string;
  errorTooLarge: string;

  // Step three: sent
  doneAria: string;
  doneTitle: string;
  doneDetail: string;
  done: string;
};

export const defaultLabels: BugFinderLabels = {
  selectAria: 'Select the problem area',
  selectHint: 'Drag over the problem',
  selectEscHint: '· Esc to cancel',
  wholeScreen: 'Whole screen',
  cancel: 'Cancel',
  capturing: 'Taking the screenshot…',

  dialogTitle: 'Report a bug',
  close: 'Close',
  toolbarAria: 'Drawing tools',
  toolBox: 'Box',
  toolArrow: 'Arrow',
  toolPen: 'Pen',
  toolText: 'Text',
  toolHide: 'Hide',
  toolHideTitle: 'Hide private details',
  colorRed: 'Red',
  colorYellow: 'Yellow',
  colorBlue: 'Blue',
  colorBlack: 'Black',
  colorAria: (color) => `${color} marks`,
  undo: 'Undo',
  clear: 'Clear',
  clearAria: 'Clear marks',
  canvasAria: 'Screenshot. Draw on it to point out the problem.',
  textPlaceholder: 'Type, then Enter',
  hintDraw: 'Draw on the screenshot to point out the problem (optional).',
  hintHide: 'Drag over anything private to blur it.',
  hintText: 'Type your note, then press Enter.',
  noScreenshot: 'Add a screenshot, or just describe the problem.',
  captureFailed: "We couldn't take a screenshot of this page. Add one yourself, or just describe the problem.",
  chooseImage: 'Choose an image',
  pasteImage: 'You can also paste an image.',
  messageLabel: 'What went wrong?',
  messagePlaceholder: 'e.g. I clicked "Pay" and nothing happened',
  emailLabel: 'Your email',
  emailOptional: ' (optional)',
  emailPlaceholder: 'you@example.com',
  emailHelp: "So we can tell you when it's fixed.",
  updatesTo: "We'll send updates to {email}.",
  retake: 'Retake',
  send: 'Send report',
  sending: 'Sending…',

  errorMessageRequired: 'Tell us what went wrong.',
  errorEmailInvalid: 'Enter a valid email address.',
  errorEmailRequired: "Enter your email so we can tell you when it's fixed.",
  errorSendFailed: 'Could not send the report. Please try again.',
  errorNotAnImage: 'Choose an image (PNG, JPEG, WebP or GIF).',
  errorImageUnreadable: 'That image could not be opened.',
  errorTooLarge: 'The screenshot is too large to send.',

  doneAria: 'Bug report sent',
  doneTitle: 'Thanks, we got your report',
  doneDetail: 'Our team will take a look.',
  done: 'Done',
};

export function resolveLabels(labels: Partial<BugFinderLabels> | undefined): BugFinderLabels {
  return labels ? { ...defaultLabels, ...labels } : defaultLabels;
}
