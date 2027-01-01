# Architecture

```text
Repository build time
  dependencies.json (Builder v1.10.10 pinned)
       ↓
  GitHub Release + SHA256SUMS.txt
       ↓ verify
  ffmpeg.js.gz + ffmpeg.wasm.gz
       ↓ embed
  video-contact-sheet.html

Browser runtime
  selected File / Blob
       ↓ structured clone
  Blob Worker
       ↓ WORKERFS mount
  compact FFmpeg video-contact-sheet runner
       ↓ seek + decode selected frames
  RGB PPM + JSON metadata
       ↓
  Committed result: source File + RGB sheet + sample metadata
       ├─ Canvas with optional labels → PNG / JPEG
       ├─ Raw cells → frame gallery, enlarged still, time copy
       ├─ Sample metadata → timestamp CSV
       └─ Source Blob URL → optional browser-native playback
```

The repository intentionally does not commit a `vendor/` copy of the Builder binary package. Build-time dependency resolution, checksum verification, manifests, standalone verification, self-extract generation, and GitHub Pages workflows mirror the Lossless Video Cutter repository.

Ordinarily the input File/Blob remains Blob-backed in the Worker and WORKERFS reads slices as FFmpeg seeks. Only on `file:`, `NotReadableError` while sampling triggers a single-worker MEMFS retry if the input is at most 32 MiB. The page transfers the copied bytes; cancellation is checked again before starting the Worker. Larger videos get recovery guidance instead of a full copy. The sheet is returned to the page for Canvas rendering.

## Source thumbnail

The selected-file thumbnail is deliberately separate from FFmpeg WASM. A temporary browser-native `<video>` reads the local Blob URL, captures a small representative frame to Canvas, and is immediately released. Failure is silent and leaves the fallback video icon visible, so unsupported browser codecs do not slow or block the FFmpeg generation path.

## Result ownership and review

A successful generation commits the source, settings, pixels and sample metadata together. Failed or cancelled attempts leave that result available. The three-column gallery reads individual cells from the committed RGB buffer without touching the export canvas or starting FFmpeg. It retains at most 48 small previews and one enlarged cell. Image and CSV downloads still use the original layout.

A frame viewer probes a temporary Blob URL for the committed source, not a newly selected file. Native playback requires an explicit action and seeks to the unrounded decoded time. A codec the browser cannot play does not prevent frame review or export. Closing the viewer, replacing the result or encountering a playback failure releases the player and Blob URL.

## Bounded contact-sheet workers

For thumbnail long edges up to 640 px, the page can run two independent single-thread WASM instances, without SharedArrayBuffer, pthreads, or COOP/COEP headers. Automatic selection requires both at least 4 logical processors and a reported `navigator.deviceMemory` of at least 8 GiB. Missing or lower capacity selects one Worker. Ultra's larger thumbnails always use one Worker, including when the runtime helper receives a two-Worker override. Ordinarily each Worker mounts the same Blob through WORKERFS without copying the full input into page memory. The bounded local-file fallback above is the exception.

`--count` always means the whole sheet (12/24/48). With `--partition-count 2`, partition 0 owns even global sample indexes and partition 1 owns odd indexes. Each partial keeps full geometry. The app validates matching global metadata, dimensions, partition identity, finite timestamps, and exactly one owner for every sample. It copies owned rectangles into the first partial buffer and preserves the exact target/actual timestamps in global index order.

On parallel decoding, allocation, or validation failure, an AbortController synchronously terminates outstanding Workers. Every attempt settles before a single-Worker retry starts. The retry omits partition flags, so older cores remain usable. A failed single-Worker decoding or allocation retry surfaces the error; a specific local read failure can trigger the bounded fallback above. No more than two WASM instances belong to a generation at any point.

The pinned Builder v1.10.10 Contact Sheet profile supplies the compatible partition contract. For sizes up to 640 px, capable devices may use two Workers; lower or unknown capacity selects one. Runtime decoding, allocation, or validation failures in two-Worker mode still use the bounded single-Worker fallback described above. An Ultra decoder failure is surfaced without a retry. The scoped local file-access fallback above does not change the one-Worker limit. Production resolves only the checksum-verified release dependency; benchmark candidate injection is separate.

### Manual regression benchmark

The production Generate action uses capacity-based selection up to 640 px and one Worker for Ultra. It exposes no global Worker override or last-run benchmark object. Its technical log reports actual Worker count, extraction/merge timing, and allocated WASM bytes if available. Successful generation reveals the existing localized Processing log summary in a collapsed state. Allocated WASM memory is the sum of final non-shrinking linear-memory sizes for that attempt; it is not whole-browser peak memory, JavaScript heap, input Blob storage, or OS RSS.

`tests/benchmark/` contains only manual regression source: a visible UI, Node assembly/verification utility, reviewed expected-core hashes, and tests. No generated harness or FFmpeg payload is committed. The generator verifies candidate profile/capabilities, exact raw JS/WASM hashes, and gzip roundtrip, then checks the normal built app against its source template. It can produce a local `dist/benchmark.html` with mode controls, alternating same-file comparisons, stage timings, allocated WASM measurements, and PNG/metadata/measurement downloads. Raw pixels, metadata, and PNG SHA-256 values must all match.

The temporary public Draft-PR benchmark route and dependency-build job have been removed. Preview, production build, and deployment workflows do not invoke the manual generator. Benchmark timing remains device/input-specific; no general speed improvement is promised.

### Distribution identity

The checked-in `video-contact-sheet.html` is the canonical normal HTML for a release. A normal build records the actual build time. PR preview, Pages and GitHub Release rebuild that file using its recorded UTC and validated source-revision field, check its SHA-256 against the committed bytes, and refuse mismatches before publishing. They do not trust or execute code from the checked-in file to perform this comparison. Compact HTML wraps the same verified payload. Changes to shipped app inputs require a higher numeric version; docs and workflow edits alone do not. The Browser Kitty portal is a separate consumer and may need its registry entry refreshed after publication.
