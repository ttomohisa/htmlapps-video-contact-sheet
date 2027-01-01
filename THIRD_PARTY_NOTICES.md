# Third-Party Notices

## FFmpeg WebAssembly core

The generated standalone HTML includes a profile-specific FFmpeg WebAssembly core obtained from:

- Repository: `ttomohisa/htmlapps-ffmpeg-wasm-builder`
- Builder version: v1.10.10
- Profile asset: `ffmpeg-wasm-video-contact-sheet-v1.10.10.zip`
- License: LGPL-2.1-or-later for the generated non-GPL FFmpeg core

The standalone HTML embeds the LGPL text and the third-party notices from the verified Builder ZIP. Its About section links to the [matching corresponding-source archive](https://github.com/ttomohisa/htmlapps-ffmpeg-wasm-builder/releases/download/v1.10.10/ffmpeg-wasm-sources-v1.10.10.tar.gz). The exact Release archive checksum, source URL, and source checksum are also recorded in `dist/dependency-manifest.json` at build time. See [Rebuilding the bundled FFmpeg](docs/FFMPEG-REBUILD.md) to use a modified core. In the release ZIP, open `FFMPEG-REBUILD.md` next to this file.

Video Contact Sheet releases attach the SHA-256-verified corresponding source next to the HTML. GitHub Pages includes the [same archive](https://ttomohisa.github.io/htmlapps-video-contact-sheet/ffmpeg-wasm-sources-v1.10.10.tar.gz) under its versioned filename. The application source in this repository is MIT licensed.

## Big Buck Bunny screenshot media

`assets/screenshot.png` and `assets/screenshot-en.png` demonstrate the app with frames from the [Big Buck Bunny trailer](https://media.w3.org/2010/05/bunny/trailer.mp4), trimmed for the example.

- Copyright: © 2008 Blender Foundation / www.bigbuckbunny.org
- License: Creative Commons Attribution 3.0
- Project: https://peach.blender.org/

The movie/project license permits reuse with attribution.
