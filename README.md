# bug-finder

Screenshot bug reports for React apps: the user drags over the problem, marks it up and says what went wrong, and your callback gets the image, the page and the device details.

[![npm version](https://img.shields.io/npm/v/bug-finder)](https://www.npmjs.com/package/bug-finder)
[![license](https://img.shields.io/npm/l/bug-finder)](https://www.npmjs.com/package/bug-finder)

It powers the "Report a bug" button in the [Bundlewise CRM](https://crm.bundlewise.app) chat widget.

A report takes three steps, all on top of your page:

1. **Select.** The page dims and the user drags a box over the problem, or takes the whole screen.
2. **Mark up and describe.** The screenshot opens with a box, arrow, pen, text and hide (pixelate) tool, an undo, a "What went wrong?" field and an optional email field. No screenshot? They can choose or paste an image, or send text only.
3. **Sent.** A short thank-you card, with a link to follow the report if you return one.

The screenshot is drawn from the page itself with [modern-screenshot](https://github.com/qq15725/modern-screenshot), so there is no screen-sharing prompt. Password fields are always blanked out.

Hosted tools such as Marker.io, BugHerd or Userback do this as a service and keep the reports on their servers. bug-finder is only the front end: the report goes to your `onSubmit`, and from there to your API, an issue tracker or an email.

## Install

```sh
npm install bug-finder
```

React 18 or newer. No CSS to import: the styles come with the component and work inside a shadow root.

## Use

```tsx
import { useState } from 'react';
import { BugFinder, BugFinderError } from 'bug-finder';

export function ReportBugButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} data-bugfinder-ignore>
        Report a bug
      </button>
      {open ? (
        <BugFinder
          onClose={() => setOpen(false)}
          onSubmit={async (report) => {
            const form = new FormData();
            form.append('report', JSON.stringify({ ...report, screenshot: undefined, original: undefined }));
            if (report.screenshot) form.append('screenshot', report.screenshot);
            const res = await fetch('/api/bug-reports', { method: 'POST', body: form });
            if (!res.ok) throw new BugFinderError('Could not send the report. Please try again.');
            const { id, url } = await res.json();
            return { detail: `Report #${id} is open.`, link: { href: url, label: 'Follow the report' } };
          }}
        />
      ) : null}
    </>
  );
}
```

Render `BugFinder` when someone asks to report a bug and stop rendering it on `onClose`. It covers the page while it is open.

## What `onSubmit` gets

```ts
type BugReport = {
  message: string; // trimmed, at most 5000 characters
  email: string; // the verified email you passed, else what was typed ('' when none)
  emailVerified: boolean;
  screenshot: Blob | null; // with the marks (WebP, PNG or JPEG under maxImageBytes)
  original: Blob | null; // without the marks, only when marks other than Hide were drawn
  captureMethod: 'dom' | 'upload' | 'none';
  annotationCount: number;
  selection: { x: number; y: number; width: number; height: number } | null; // CSS pixels in the viewport
  scroll: { x: number; y: number } | null;
  page: { url: string; title: string; referrer: string }; // URLs without query string or hash
  env: {
    viewport: string; // "1280x720"
    screen: string; // "1920x1080"
    pixelRatio: number;
    language: string;
    timezone: string;
    device: 'desktop' | 'tablet' | 'mobile';
    userAgent: string;
  };
  honeypot: string; // a hidden field people never fill in: drop the report when it is not empty
};
```

Return `{ title?, detail?, link?: { href, label } }` to fill the "sent" card. Throw to keep the form open with the error's message; throw `new BugFinderError(message, 'email')` (or `'message'`) to mark that field as the problem.

The page URL leaves out the query string and hash because they often carry tokens. Add `location.search` yourself in `onSubmit` if you need it.

## Props

| Prop            | Default      | What it does                                                                                      |
| --------------- | ------------ | ------------------------------------------------------------------------------------------------- |
| `onSubmit`      | (required)   | Sends the report. See above.                                                                      |
| `onClose`       | (required)   | Cancelled, or the "sent" card was closed.                                                         |
| `onSent`        |              | Called with the report once `onSubmit` succeeded.                                                 |
| `email`         | `'optional'` | `'required'`, `'optional'` or `'off'`.                                                            |
| `verifiedEmail` |              | An email you already trust (the signed-in user). The form shows it instead of asking.             |
| `defaultEmail`  |              | Pre-fills the email field.                                                                        |
| `ignore`        |              | CSS selector of elements left out of the screenshot, on top of `[data-bugfinder-ignore]`.         |
| `mask`          |              | CSS selector of elements blanked out, on top of password fields and `[data-bugfinder-hide]`.      |
| `maxImageBytes` | 10 MB        | Largest image `onSubmit` receives. Bigger screenshots are re-encoded (WebP, then PNG, then JPEG). |
| `labels`        |              | Replaces any of the words shown. See `defaultLabels` for every key.                               |
| `className`     |              | Extra class on the root (it has `display: contents`).                                             |
| `style`         |              | Inline style on the root, typed to accept the `--bf-*` variables.                                 |

## Privacy in screenshots

- `data-bugfinder-ignore` on an element leaves it out of the screenshot (your launcher button, a chat widget).
- `data-bugfinder-hide` on an element keeps its size but blanks it out (account numbers, an address).
- Password fields are always blanked out.
- The reporter can pixelate anything else with the Hide tool. The `original` image keeps those areas hidden too.

## Theme

Set any of these CSS variables on `style`, on a class you pass, or anywhere above the component (`:root` works):

| Variable         | Default              | Used for                           |
| ---------------- | -------------------- | ---------------------------------- |
| `--bf-accent`    | `#2563eb`            | The Send and Done buttons          |
| `--bf-accent-fg` | `#ffffff`            | Text on those buttons              |
| `--bf-bg`        | `#ffffff`            | Dialog and card background         |
| `--bf-fg`        | `#0f172a`            | Text                               |
| `--bf-muted`     | `#f1f5f9`            | Hover and the screenshot stage     |
| `--bf-muted-fg`  | `#64748b`            | Secondary text                     |
| `--bf-border`    | `#e2e8f0`            | Dividers and outlines              |
| `--bf-input`     | `#cbd5e1`            | Input borders                      |
| `--bf-field`     | `#ffffff`            | Inputs and the floating bar        |
| `--bf-ring`      | `#2563eb`            | Input focus ring                   |
| `--bf-danger`    | `#dc2626`            | Errors                             |
| `--bf-success`   | `#10b981`            | The "sent" check mark              |
| `--bf-backdrop`  | `rgba(15,23,42,.5)`  | Behind the dialog                  |
| `--bf-shade`     | `rgba(15,23,42,.45)` | Around the area being selected     |
| `--bf-selection` | `#ffffff`            | Outline of the area being selected |
| `--bf-font`      | the page's font      | Font family                        |
| `--bf-z`         | `2147483000`         | z-index of every layer             |

## Translate

```tsx
<BugFinder labels={{ dialogTitle: 'Signaler un bug', send: 'Envoyer', messageLabel: 'Que se passe-t-il ?' }} … />
```

`defaultLabels` lists every key with its English text.

## Lower-level helpers

`captureViewportArea(rect, { ignore, mask })` returns a canvas of part of the viewport, and `canvasToUploadBlob(canvas, maxBytes)` encodes it under a size limit. Use them to build your own flow.

## Limits

- The screenshot is a copy of the DOM, not a pixel grab. Content from other sites that does not allow it (some images, embedded frames, cross-origin canvases) comes out blank, and very unusual CSS can render slightly differently. The reporter can always choose or paste their own image instead.
- Pages with more than 15,000 elements skip the pass that fixes sticky headers and skips off-screen images, so the screenshot is slower and sticky elements may sit in the wrong place.
- `modern-screenshot` is pinned to 4.7.0: the capture uses a detail of its internals to avoid waiting for every lazy image on the page.
- It needs a browser with `color-mix()` (Chrome 111, Safari 16.2, Firefox 113 or newer).

## License

MIT © Saimul Islam. The icons are from [Lucide](https://lucide.dev) (ISC); see `LICENSE`.
