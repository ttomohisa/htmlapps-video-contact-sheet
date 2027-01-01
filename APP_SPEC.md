# APP_SPEC — Video Contact Sheet

## Goal

Create a single local image that summarizes a video by sampling evenly across its full duration.

## Header and Help acceptance

- In Japanese, the language button displays `EN` and its accessible name and tooltip are `英語に切り替え`; in English, it displays `JA` with `Switch to Japanese`.
- While Help is open, keep a language button in its sticky heading and hide the inactive header language button. Repeated pointer and keyboard switches must keep Help open and update the button labels, accessible names, tooltips and Help content.
- The version derives from `app.config.json` and appears in Help on all screen sizes and in the desktop footer.
- Help remains dismissible with its close button, the backdrop, and Escape. Keep the Privacy explanation available in Help on all screen sizes.
- Language switches preserve the current progress phase and percentage, and show the ready-result subtitle while a result exists, including when settings have pending changes. They never restart generation, clear results, change output filenames/metadata, or hide generation errors. Translate application error messages and prefixes; preserve raw decoder diagnostics verbatim.

## Core behavior

- User selects a video File/Blob.
- The FFmpeg WASM `video-contact-sheet` profile from Builder v1.10.10 is mounted with WORKERFS.
- The runner seeks to 12 (initial selection), 24, or 48 evenly spaced positions and decodes the required frames.
- The runner returns one RGB PPM sheet plus JSON metadata.
- The browser converts the PPM sheet to Canvas and saves PNG or JPEG.
- On a saved HTML page only, a Worker file read that throws NotReadableError may retry once from a page-read buffer, in one Worker, for files up to 32 MiB. Above that size, show a translated recovery message. Other formats, failures and successful Worker reads do not trigger a full-file copy. Failed and cancelled runs retain the previous output.
- No video is uploaded.


## Source thumbnail preview

After a video is selected, the app attempts a lightweight browser-native preview without starting FFmpeg WASM. It seeks to an early representative point (about 8% of duration, capped near 5 seconds), captures a small JPEG thumbnail, and shows it inside the selected-file card. The operation is asynchronous and never blocks Generate. If the browser cannot decode the source (for example some HEVC/MKV combinations), the thumbnail attempt is abandoned silently and the normal video icon remains. No FFmpeg initialization is triggered only for this preview.

## Zoom preview

After generation, the result canvas can be opened in a full-screen inspection viewer without changing the saved image. Touch devices support pinch zoom and one-finger panning; desktop supports mouse-wheel zoom and drag panning. Unmodified arrow keys pan to the edges from any active zoom-dialog control; they do not move background content or change the saved image. Page and tab navigation jump without animation when reduced motion is requested. Fit sits next to Close. The percentage button below the image shows the current zoom and returns it to 100%. Double-tap/double-click toggles fit and 100% exactly once per gesture. Ignore synthetic double-clicks following touch input. Cancelled gestures, pinches and closed sessions cannot contribute a tap to the next gesture.

## Frame review

- **Full sheet** (画像全体) shows the zoomable export preview. **Frame gallery** (コマ一覧) shows three columns for inspection only. Its hint explains enlargement and the actual saved column count. Use the last committed RGB and sample indexes, not a second extraction or a copy of the labeled output canvas. Preserve the choice across phone rotation, tab changes and replacement. If the grid cannot render, fall back to the saved layout with a visible error.
- One reusable source cell and at most 48 previews with long edges up to 240 px bound additional grid memory. Enlarge one original cell at a time. Preserve the sheet, CSV order and positions, image format, filename, extraction cache and metadata.
- Show decoded times to the nearest millisecond even when the saved overlay is off. Write only that text to the clipboard and only after the explicit Copy action. If denied, offer manual selection without reading the clipboard.
- The frame viewer supports previous/next, arrow keys, Close and Escape with modal focus handling. Probe a local Blob URL belonging to the **committed File**. Offer playback only on native video decode and explicit action, seeking to unrounded actualSeconds. Unsupported media must leave the still, time and export intact. Pause on frame changes. Release the player and URL on close, failure or successful replacement. Ignore stale callbacks.
- When a new selection or settings differ, mark the result as previous. Clearing the input leaves the previous result playable and exportable, but points the regeneration action to the picker. Hide progress on failure and clear attempt-specific status and log on source replacement or removal.

## Output filename

After generation, the save filename is editable beside the format and save controls. Switching PNG/JPEG replaces only a final PNG, JPG or JPEG extension. Keep dotted names such as review.v2 or lecture.2026.12 intact. Ignore trailing dots and use a nonempty basename for extension-only input. Handle null Blob, encoding and download-trigger errors in Result without changing the saved canvas. A late failure must not override newer save feedback.

## Timestamp CSV export

A secondary local CSV action exports only the current successful result’s stored sample metadata. Columns are `frame,row,column,actual_seconds,timestamp`; positions are 1-based and stored sample order is preserved. Decoded seconds are not recalculated. Timestamp strings reuse the image label formatter regardless of overlay setting. CSV uses UTF-8 with CRLF rows and conventional escaping. No source or user-entered text is included in cells.

The filename is a sanitized displayed output basename with its terminal image extension removed and `_timestamps.csv` appended; blank/all-dot names use `contact-sheet`. Export is disabled without a generated result and complete finite metadata; invalid metadata shows a localized error in Result. Report CSV creation or download-trigger exceptions separately, release any allocated Blob URL, and allow retry without regeneration. Pending settings do not affect export until successful regeneration. CSV export does not use the runner, canvas, network, clipboard, storage or external dependencies. Each image save captures its normalized filename before asynchronous encoding.

## Unchanged regeneration guard

The app records a signature of the last successful generation using the selected File object identity, frame count, output resolution, and timestamp setting. If Generate/Regenerate is invoked with the same signature while that result is current, a dialog directs the user to the video or frame settings.

## Mobile UX

At widths up to 600 CSS px and in short, coarse-pointer, non-hovering landscape viewports up to 600 CSS px high, the fixed bottom bar contains exactly four page tabs:

- Video
- Frames
- Generate
- Result

Hide the whole local-processing badge, including the shield, whenever these tabs are active regardless of input device. Retain the desktop badge and do not change local processing. Tapping a tab switches the visible page itself; it does not scroll to a section on one long page. The Generate page summarizes settings after a video is selected. The Result page shows save controls below the preview. Completion opens Result while Generate is still the current page.

## Privacy and network boundary

The generated standalone app has `connect-src 'none'`, no runtime external scripts, and no runtime dependency downloads. Build time obtains the pinned Builder Release and verifies SHA-256 before embedding it.

## Dependency model

The source repository does not vendor FFmpeg JS/WASM. `dependencies.json` points to `ttomohisa/htmlapps-ffmpeg-wasm-builder` v1.10.10 and the `ffmpeg-wasm-video-contact-sheet-v{version}.zip` release asset. The repository build follows the same dependency-manifest/self-extract workflow as `htmlapps-lossless-video-cutter`.

## Standalone size

The pinned FFmpeg JavaScript and WebAssembly assets are embedded from the Builder Release in gzip form and expanded locally with the browser Compression Streams API only when the engine is first needed. This keeps the normal standalone HTML substantially smaller without changing output quality or network/privacy behavior.

## Brand icon consistency

- Brand backgrounds use #16624f with corner radii equal to exactly 25% of each background axis. Preserve foreground artwork, placement, and existing canvas padding across SVG assets, app headers, and embedded favicons.

## Modal accessibility and responsive audit

Keep the existing sticky/scrolling overlay shells. A shared lifecycle makes the background inert, locks document scrolling, traps forward/reverse Tab, and restores the correct opener. Regeneration navigation focuses the destination page. The desktop local-processing badge uses a decorative shield. See `docs/LAYOUT_AUDIT.md` for the original audit.

## Bounded parallel extraction

- At most two independent single-thread WASM Workers may participate in one generation. No SharedArrayBuffer or isolation headers are required.
- Automatic two-Worker mode requires at least 4 reported logical processors and 8 GiB reported device memory; lower or unknown capacity uses one Worker. A thumbnail long edge above 640 px always forces one Worker, including an explicit two-Worker override. Validate all extraction arguments before attaching cancellation listeners or starting Workers.
- Two partitions use alternating global sample indexes without changing requested count, geometry, seek times, or actual timestamps. Only owned rectangles are merged, and each global sample must appear exactly once.
- Parallel errors or incompatible output terminate all parallel Workers before one single-Worker retry. A local file read error may instead use the separate bounded MEMFS fallback; no retry loop is allowed.
- The separate manual regression harness reports chosen/final Worker count and stage timings. Production Generate uses capacity selection with no global benchmark override. Allocated WASM memory is labeled separately from browser peak memory. The UI, app version, filenames, regeneration guard, mobile tabs, and runtime network block remain unchanged.

## Generation recovery, redraw cache, and output resolution

- Keep the last successful result visible and exportable while a new attempt runs, after cancellation, and after failure. Label its source video and keep its pixels, metadata, and save filename associated with that result.
- Stop uses an attempt-specific AbortSignal and prevents stale progress, success, errors, and delayed navigation from affecting a later attempt. Only the current successful attempt commits a replacement result.
- Cache at most one committed RGB sheet and its metadata. Timestamp-only generation redraws it without FFmpeg extraction; source identity, frame count, and output resolution form the extraction cache key. Equal filename/size/mtime alone do not identify the same File.
- Keep the explicit Generate action for pending settings.
- Offer Light / Standard / High / Ultra resolution in the frame count panel, in the generation summary, and in the result's source label. Thumbnail long edges for 12/24/48 frames are respectively 160/140/110, 320/280/220 (default), 480/420/330, and 960/840/660. Use one select control with each option labeled with its current long edge in pixels.
- Preserve the existing localized High warning. Add a separate Japanese/English Ultra warning that identifies it as PC-oriented, doubles High's long edge, and uses about four times the image memory. Higher resolution cannot recover absent source detail.
- Runtime thumbnail arguments accept only integers in the inclusive range 96–960. Require a Builder with the matching range and an actual-output geometry cap of 25,000,000 pixels checked before allocation. Independently reject over-cap PPM headers, partition output, and Canvas dimensions in the app. Do not reject valid non-square geometry with a pessimistic count × thumbnail-size² check. Preserve legacy 640 px custom-column geometry, including 48 square frames in 15 columns (9600 × 2560 = 24,576,000 pixels).
- Built-in Ultra square-sheet sizes are 3840 × 2880 (12), 5040 × 3360 (24), and 5280 × 3960 (48). The largest contains 20,908,800 pixels: 62,726,400 bytes of cached RGB plus 83,635,200 bytes for one RGBA surface, totaling 146,361,600 bytes. The general 25M cap bounds an RGB payload to 75,000,000 bytes and one RGBA surface to 100,000,000 bytes. These are buffer-size bounds, not process peak-memory bounds; WASM/decoder allocations, temporary RGBA data, previous retained results, browser/preview copies, and PNG/JPEG encoding are additional.
- Ultra extraction starts one Worker and does not retry a decoding or allocation failure. Only the separately bounded file-access fallback is allowed. Stop, transactional result replacement, prior-source CSV ownership, timestamp-only cached redraw, and editable export names work identically in all modes. Avoid an unbounded history of RGB/canvas buffers.
- Preserve WORKERFS, runtime network blocking, existing mobile tabs, image and CSV exports, and editable output names.

## Offline application information

- Keep the app title, language switch and Help in the header. Use the desktop footer for the version, the app license and the configured GitHub link. Hide the informational footer at 820 CSS pixels or less and whenever the fixed phone tabs are visible, preserving controls and operational notices.
- Finish Help with a collapsed **アプリ情報 / About this app** section. Show the same release version, a UTC build timestamp and the original license. Keep the source address readable offline. A repository link opens only at the user's request.
- Copy only the public app name, version, build time, variant and source revision when available. If clipboard access fails, offer the same text for manual copying. Never read the clipboard or include file paths or user input in this operation.
- Test both languages with a keyboard, a narrow viewport and a clean offline browser. Verify the last line of the license is reachable, Escape closes Help and keyboard focus returns to the trigger.
- Keep `src/app-info.json` aligned with `LICENSE`, the repository configuration and the actual distributed components. The builder reads these files locally through `scripts/expand-app-info.ps1`. Review the original attribution, license, notice, applicable source and distribution terms before changing a component or its recorded digest. Bundled text hashes use UTF-8 without BOM, trimmed and with LF line endings.

## v1.1.1 — Interaction requirements

Explain how to replace an empty video before preview or contact-sheet generation starts.
