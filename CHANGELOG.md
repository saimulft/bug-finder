# Changelog

## 0.1.1

- The black colour swatch in the editor now has a visible edge on dark themes.
- The README is now a visual tour with an animated demo and screenshots, and the package homepage is the guide: https://oss.saimulislam.com/bug-finder/
- A demo app in `examples/demo` (`npm run demo`), the one in the screenshots. It is not part of the published package.

## 0.1.0

Initial release.

- `BugFinder`: select an area of the page (or the whole screen), mark it up with box, arrow, pen, text and hide tools, describe the problem, and send it through `onSubmit`.
- Screenshots drawn from the DOM with no permission prompt: off-screen images skipped, sticky headers kept in place, password fields and `[data-bugfinder-hide]` blanked out, `[data-bugfinder-ignore]` left out.
- A choose-or-paste image fallback when the page cannot be drawn, and text-only reports.
- The marked-up image plus a clean copy (hidden areas stay hidden), re-encoded as WebP, PNG or JPEG to fit `maxImageBytes`.
- Page and device details in every report: URL and referrer without query strings, viewport, screen, pixel ratio, language, time zone, device type and user agent.
- Email `required`, `optional` or `off`, a `verifiedEmail` for signed-in users, a honeypot field, and `BugFinderError` to show an error next to a field.
- Styles included and scoped, themeable with `--bf-*` CSS variables, and every word replaceable through `labels`.
- `captureViewportArea` and `canvasToUploadBlob` for building your own flow.
