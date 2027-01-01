# Changelog

## 1.1.4 - 2027-01-02

- Fix the flat artifact directory in the Pages deployment job. Rehearse the real artifact transfer and packaging in PR validation and check the verified site before publication.

## 1.1.3 - 2027-01-02

- Record the exact checked-out source revision in published HTML, after verifying the committed distribution. Keep the payload build UTC and identical Release/Pages content.

## 1.1.2 - 2027-01-02

- Recover small local videos when a saved HTML file cannot read them in a Worker; keep larger inputs Blob-backed and explain how to continue.
- Pan enlarged sheets to every edge with the arrow keys and honor reduced motion during page navigation.
- Handle MPEG-TS timestamps, WebM recordings without a declared duration and mirrored video display orientation.
- Distinguish a disabled Pages site from a failed settings check; rerun a failed deployment using the validated build from that run.

- Switch between Japanese and English from the Help dialog without closing it.
- Hide the desktop footer when the phone tabs are visible in landscape. Size the page to the available space so short content does not cause extra scrolling.

## 1.1.1 - 2026-12-26

- Explain how to replace an empty video before preview or contact-sheet generation starts.
- Place the version and app license in the desktop footer. Make version details, source and the license available offline in Help on phones and desktops.
- Add a version-only copy action with a manual fallback when clipboard access is denied.
- Embed the license texts and notices from the pinned FFmpeg distribution alongside the existing source information.

## 1.1.0 - 2026-12-14

- Add Full sheet and Frame gallery views with individual frame enlargement, timestamp copying and native playback from the sampled time. Saved images and CSV keep their original layout.
- Hide the local-processing badge in phone layouts regardless of input device. Keep the selected phone tab in landscape, enlarge navigation targets and move the zoom hint off the image. Remove decorative gradients and redundant panel and summary borders.
- Identify retained results after input changes. Keep review and playback tied to the original video, replace inactive regeneration with a picker action, and clear obsolete progress and errors.
- Let the full-sheet viewer paint before encoding its preview to avoid delayed zoom on touch devices. Prevent touch double-taps from zooming twice or carrying over after closing.
- Preserve dotted output names, normalize extension-only names, and report image or CSV download-trigger failures beside the save controls. Translate generation errors without altering decoder details.

## 1.0.7 - 2026-12-03

- Simplify video selection, generation settings, and result saving on phones. Show pixel sizes in the resolution menu and confirm before stopping a generation.
- Keep manually selected mobile pages open when generation completes. Move the zoom percentage and 100% action below the preview.
- Put the version and license information in Help. Bundle FFmpeg’s license text and third-party notices, link its matching source, and document local core replacement.
- Publish a versioned GitHub Release with both HTML formats, the ZIP bundle, checksums, and the verified FFmpeg corresponding source.

- Pin the checksum-verified FFmpeg WASM Builder v1.10.5 Contact Sheet profile and corresponding source for the expanded thumbnail range.

- Add PC-oriented Ultra / 超高解像度 with Japanese/English memory guidance and thumbnail long edges of 960 / 840 / 660 px for 12 / 24 / 48 frames. Standard remains the default; existing High guidance is unchanged.
- Force one extraction Worker above 640 px and validate runtime arguments before starting Workers. Accept 96–960 px integer long edges and reject actual decoded, merged, or rendered outputs above 25,000,000 pixels, retaining compatible 640 px custom-column layouts.
- Cover all Ultra sizes, bounded output decoding, cancellation with prior-source CSV retention, timestamp-only redraw, and native 5280 × 3960 PNG export. The largest built-in Ultra sheet uses 62,726,400 RGB bytes plus 83,635,200 bytes per RGBA surface; WASM, temporary buffers, retained prior results, browser overhead, and encoding are additional.

- Keep the preview shell aligned with the displayed image width, avoiding a black gutter and unnecessary horizontal scrolling without changing export resolution.
- Add Stop generation and retain the last successful, source-labeled image/CSV after cancellation or failed regeneration.
- Reuse the last RGB sheet when only timestamp visibility changes, while keeping the explicit Generate action.
- Add Light / Standard / High output resolution with memory guidance; Standard retains the existing sizes.

- Added local timestamp CSV export from the current generated result, including frame/row/column positions and actual decoded times.
- Fixed image downloads borrowing a later filename or extension when PNG/JPEG encoding completes asynchronously.


## 1.0.6 - 2026-10-10

- Keep Help, regeneration, and zoom overlays in control of keyboard focus and page scrolling; restore focus on dismissal and page transitions.
- Wrap the narrow header without overlapping the language control or hiding the full version.
- Use the shared decorative shield before the local-processing badge.
- Add regression coverage and document desktop, narrow, and short-viewport validation.

## 1.0.5 - 2026-10-09

- Normalize brand icon backgrounds to #16624f with exact 25% corner radii across SVG assets, header icons, and embedded favicons, preserving existing artwork.
- Add focused brand representation regression checks.

## 1.0.4 - 2026-10-09

- Add a real English catalog screenshot and use it in the English README, preserving app behavior and the supplied icon.

## 1.0.3 - 2026-10-09

- Refresh the app icon and favicon with the supplied SVG artwork, preserving the original viewBox and standalone/offline behavior.
- Add icon consistency coverage for the canonical asset, header, and favicon.

## 1.0.2

- Kept the current progress phase and generated-result subtitle correctly localized across language changes without changing results or progress.
- Kept the language toggle labels as EN / JA and localized their target-language accessible names and tooltips.
- Localized Help open/close accessible names and tooltips in Japanese and English.
- Derived the header and Help versions from the canonical app configuration and kept the full v-prefixed version visible on narrow screens.

## 1.0.1

- Refined the Browser Kitty app icon and synchronized the header icon, embedded favicon, and `assets/favicon.svg`.
- Added desktop workflow highlighting that follows the current step and moves to Result after generation.
- Added mobile fixed page navigation for Video / Frames / Generate / Result and refined the Result screen for one-screen review and saving.
- Added source-to-frames and frames-to-generate next-step links on mobile.
- Added a generation summary showing the selected video, frame count, and timestamp setting.
- Added a “changes not yet applied” indicator after settings are changed following a successful generation.
- Changed result behavior so settings can be edited without clearing the current result; the result refreshes only when Generate is pressed.
- Added editable output filenames and PNG/JPEG extension normalization.
- Added a full-screen result zoom viewer with touch and mouse controls.
- Added save-button iconography and centered the mobile save action.
- Improved source-thumbnail preview, regeneration guidance, scroll positioning, and responsive layout details.
- Refreshed `assets/screenshot.png` and rewrote the Japanese and English README files to match the final UI and behavior.

## 1.0.0

- Initial Video Contact Sheet release.
- Added 12 / 24 / 48 evenly sampled frames.
- Added timestamp overlay and PNG/JPEG output.
- Added local video processing using the pinned FFmpeg WASM Builder `video-contact-sheet` profile.
- Added offline single-HTML build, validation, self-extract, and GitHub Pages workflows.
