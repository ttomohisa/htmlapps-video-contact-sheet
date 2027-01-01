# Offline verification

1. Run `build-standalone.bat` while online once so the pinned Builder release can be downloaded and embedded.
2. Disconnect the machine from the network.
3. Open `video-contact-sheet.html` directly with `file://` or open `dist/index.html`. Repeat using `dist/index.self-extract.html`.
4. Select an MP4/MOV/MKV/WebM file, choose 12 / 24 / 48 frames and an output resolution, and generate a contact sheet.
5. Confirm the image and timestamp CSV can be saved without reconnecting.
6. Change only timestamp visibility and generate again; confirm the image changes while the decoded frame times stay the same.
7. Start another generation, press Stop generation, and confirm the stop; confirm the previous result is still visible and can be saved.

The generated HTML must contain a CSP with `connect-src 'none'` and no external script/style dependencies.

For a browser check, DevTools → Network should show no network requests from the app itself. Blob URLs used for the preview and Worker are local browser objects, not uploads.

## Help, phone layout and empty videos

Repeat on both HTML variants with the network disconnected.

1. Open Help with the keyboard. From Close, press Shift+Tab and Enter to switch languages. Click the language button in Help to switch back. Confirm the title, body, button names and tooltips change each time, Help stays open and the background remains inert. Press Escape and verify focus returns to Help.
2. In **About this app**, try **Copy version info** with clipboard access allowed and denied. Switch languages after each attempt. The feedback and manual copy field label should follow the language. Keep the version text and expanded sections intact.
3. On the empty Video page, rotate a touch viewport from 390 × 844 to 844 × 390. Verify the page fits without vertical scrolling, the four tabs stay fixed and the footer stays hidden. At 844 × 390 with a mouse, verify the desktop footer is present and the tabs are hidden. Check that longer content still scrolls above the tabs.
4. Choose a zero-byte `empty.mp4`. Check that the app asks for another video, the picker stays available, no preview or Worker starts and Generate stays unavailable. Switch languages and verify the alert changes. Select the same empty file again, then choose a valid video. The alert should clear and generation should work. Repeat with drag and drop and the phone's **Choose from files** button where available.

## Local-file and accessibility regressions

- In Safari/WebKit, open the saved normal HTML and self-extracting HTML directly. Generate a sheet from a small local MP4 and save PNG, JPEG and CSV; compare with the hosted app. If ordinary Worker file access fails on a file larger than 32 MiB, verify the localized alternative and an unchanged previous result. This is a fallback limit, not a general limit on input size.
- Open an enlarged sheet with the keyboard, press 100%, and use all four arrow keys from the dialog controls. Reach both clipped edges without shifting the page. Escape returns focus to the result. The Frame gallery keeps its own previous/next keys. Repeat on a 320 px viewport.
- Enable reduced motion and navigate from the result back to the video settings. Check the root scroll behavior is auto and that the page jumps immediately.
- Compare MPEG-TS and durationless MediaRecorder WebM with their source; compare a mirrored clip with a visibly asymmetric reference frame. Cancel one run and check the prior image/CSV still saves.

## Review and recovery checks

Repeat on both HTML variants in Japanese and English. In a touch viewport, rotate from 360 × 780 to 780 × 360 on each tab. Verify four fixed tabs, one visible page, and the same selection. The local-processing badge and shield must be hidden in both orientations and at 320, 390 and 600 CSS px with a mouse. Check that a short desktop with a mouse still uses the desktop layout and shows the badge. Help → Privacy remains available on all layouts.

1. Generate 12, 24 and 48 frames. Save PNG, JPEG and CSV, then switch from **Full sheet** (画像全体) to **Frame gallery** (コマ一覧). Check the gallery hint, every row including the last, and the selected view after a language switch. Confirm that switching views starts no new Worker. Compare the saved bytes before and after viewing: the original 4, 6 or 8 columns and CSV positions must not change.
2. Select a cell, navigate forward/back, and check the millisecond display against the CSV actual seconds. Test Copy with clipboard permission granted and denied. Test **Play from here** with a browser-supported source and an extraction-only source. Verify the still and time remain usable if native playback fails. Close with Escape and the close button; verify focus returns and audio stops.
3. Clear the input. Confirm **Choose a video** now focuses the picker. Select a different file, then stop or fail generation. Verify the previous result is labeled and still plays the original video, and that progress is hidden after failure. Choose a valid input: the old error and log must disappear. Retry and confirm the new result owns playback and exports.
4. Type a dotted filename such as lecture.2026.12 or review.v2. Blur the field and toggle PNG/JPEG; check both image and CSV names. Simulate a null Blob or throwing encoder, confirm a visible save error, and retry. Force CSV Blob, URL or download-trigger failures. Verify a localized error, URL cleanup and successful retry without regeneration.
5. Open **Full sheet** at a fitted scale below 100%. Double-tap to reach 100% and double-tap again to fit. Each gesture must toggle only once. Tap once, close and reopen, then tap once: there should be no zoom change. Check mouse double-click, pinch and pan as well.
6. Generate from a damaged video, switch languages, and confirm the app's error prefix changes but the decoder details and previous successful result are retained.

## Ultra resolution checks

- Build with the pinned released Builder that supports integer thumbnail long edges from 96 through 960 px and a 25,000,000-pixel actual-output cap. Do not substitute an unreleased Builder artifact.
- Check both Japanese and English: Standard is initially selected; Light, Standard, High, and Ultra remain selectable. Ultra / 超高解像度 shows the PC-and-memory warning; High retains its previous warning. The generation summary and completed result source show the chosen mode. At 320–600 px viewport widths, expand the resolution menu and check the pixel sizes for each frame count. Confirm the fixed page tabs still work.
- Generate Ultra sheets at 12 / 24 / 48 frames. Their thumbnail long edges must be 960 / 840 / 660 px, twice High. For square test video, full sheets must be 3840 × 2880 / 5040 × 3360 / 5280 × 3960. Compare saved PNG and JPEG dimensions with the result; viewer zoom must not change those dimensions or add a preview gutter.
- Inspect the processing log: Ultra must use one Worker, even on a device reporting at least 4 logical processors and 8 GiB. An Ultra failure must surface without a retry loop. Existing sizes at or below 640 px must retain the established one/two-Worker selection and parallel-failure fallback.
- After a successful result, choose another video and Ultra, then confirm Stop generation. Confirm the previous image, source label, edited output filename, and timestamp CSV remain intact. Retry successfully, then change only timestamp visibility: rendering should use the same RGB cache without another extraction.
- Confirm an output above 25,000,000 pixels is rejected before output allocation in the Builder, and before Canvas allocation in the app. Valid 640 px / 48-frame / 15-column square geometry is 24,576,000 pixels and remains within the cap; do not reject by assuming every requested thumbnail is square before source geometry is known.

The largest built-in Ultra sheet has 20,908,800 pixels. Its RGB payload is 62,726,400 bytes and one RGBA surface is 83,635,200 bytes. The general 25M cap permits at most 75,000,000 RGB bytes and 100,000,000 bytes per RGBA surface. These numbers exclude WASM, decoder and temporary buffers, the retained prior result, browser/preview copies, and PNG/JPEG encoding; they are not a guarantee of peak memory or phone compatibility.

Source regression commands: `node --test tests/*.test.cjs` and, with the existing native Canvas dependency available, `CONTACT_SHEET_REAL_CANVAS=1 node --test tests/*.test.cjs`. The native suite verifies the maximum built-in Ultra square output, actual PNG dimensions, and cache reuse. Run `scripts/check-repository.ps1` on the integrated dependency before publishing, then repeat the offline browser checks against both the standalone file and the self-extracting HTML. Switch away from Generate during an active job and confirm that completion leaves the selected tab open.

### Published source revision

On a clean checked-out release commit, run the repository check with `-VerifyDistribution -PublishRevision`. The published About source link must end in the exact 40-character commit SHA, and its original payload build UTC must match the committed HTML. Compare the two HTMLs apart from revision/link fields, then unpack the compact version and compare it byte-for-byte to the published normal file. A stale committed HTML, dirty source checkout or a mismatched GitHub workflow SHA must fail before publication. Verify Pages and GitHub Release normal HTML are identical for the same release commit.
