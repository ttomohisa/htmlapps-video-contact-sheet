# Rebuilding the bundled FFmpeg

The Video Contact Sheet app source is MIT licensed. Its single HTML bundles the FFmpeg WASM Builder `video-contact-sheet` profile, whose generated FFmpeg core is LGPL-2.1-or-later. The app's **About this app** section in **How to use & notes** contains the license texts, third-party notices and the corresponding-source download.

## Build a modified core

1. Download the corresponding-source archive linked in the copy of the app you want to rebuild. Check its SHA-256 against `SHA256SUMS.txt` on the same Builder release page, or `sourceSha256` in the app's `dependency-manifest.json`.
2. Extract the archive and edit its `ffmpeg-*` source tree. Move that tree into `builder-v<version>/ffmpeg-local` so it is inside the Docker build context. In `docker/Dockerfile`, find the `ffmpeg-source` stage and replace its `RUN … /workspace/scripts/fetch-ffmpeg.sh` instruction with:

   ```dockerfile
   COPY ffmpeg-local/ /src/ffmpeg/
   ```

3. From the Builder directory, run `bash ./build.sh video-contact-sheet`. Use the resulting `ffmpeg.js` and `ffmpeg.wasm` together from `dist/video-contact-sheet`. If the Builder output lacks the gzip files, create them:

   ```sh
   cd dist/video-contact-sheet
   gzip -n -c ffmpeg.js > ffmpeg.js.gz
   gzip -n -c ffmpeg.wasm > ffmpeg.wasm.gz
   ```

4. From the app repo, embed both gzip files in a separate local output:

   ```powershell
   ./build-standalone.ps1 -LocalFFmpegDirectory /path/to/builder/dist/video-contact-sheet -OutputPath dist/local/index.html
   ```

   The build still reads the original notices from the verified release bundle. It identifies the core as a local rebuild and records the SHA-256 of each local asset. Its corresponding-source link identifies the upstream base. If you distribute your modified build, provide the modified corresponding source and any additional notices that apply.

5. Open the local HTML in a browser and generate a contact sheet from a short video.

The regular build pins and verifies its release assets. The local rebuild option requires an explicit output path and skips the automatic copy to the repository's distribution file.

The release dependency locks the SHA-256 of the complete upstream checksum list in `dependencies.json`. It authenticates the expected binary and corresponding source against this reviewed pin. For a new version, `scripts/update-ffmpeg.ps1` refreshes the pin; verify the upstream Release and review the changed hashes before merging.
