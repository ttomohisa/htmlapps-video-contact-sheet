'use strict';

const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { verifyPublication } = require('./check-publication.cjs');

function sha(bytes) { return createHash('sha256').update(bytes).digest('hex'); }
function verifyPagesArtifact(directory, {revision, canonical, repo, version}) {
  const entries = fs.readdirSync(directory).sort();
  const file = name => {
    const location = path.join(directory, name);
    assert.ok(fs.lstatSync(location).isFile(), name + ' must be a regular file');
    return fs.readFileSync(location);
  };
  const manifest = JSON.parse(file('dependency-manifest.json').toString());
  const compact = JSON.parse(file('self-extract-manifest.json').toString());
  assert.equal(manifest.app.version, version);
  const core = manifest.dependencies.filter(dep => dep.id === 'ffmpeg-wasm-builder');
  assert.equal(core.length, 1);
  assert.equal(core[0].source, 'github-release');
  assert.match(core[0].sourceAsset, /^ffmpeg-wasm-sources-v[0-9]+\.[0-9]+\.[0-9]+\.tar\.gz$/);
  assert.equal(core[0].sourceAsset, 'ffmpeg-wasm-sources-v' + core[0].version + '.tar.gz');
  assert.deepEqual(entries, [
    '.nojekyll', 'dependency-manifest.json', 'self-extract-manifest.json',
    'index.html', 'index.self-extract.html', core[0].sourceAsset
  ].sort(), 'Pages artifact must contain exactly these flat site-root files');
  assert.equal(file('.nojekyll').length, 0);
  const html = file('index.html'), wrapper = file('index.self-extract.html');
  assert.equal(compact.source.path, 'index.html');
  assert.equal(compact.output.path, 'index.self-extract.html');
  assert.equal(compact.source.sha256, sha(html));
  assert.equal(compact.output.sha256, sha(wrapper));
  assert.equal(compact.source.bytes, html.length);
  assert.equal(compact.output.bytes, wrapper.length);
  assert.equal(core[0].sourceSha256, sha(file(core[0].sourceAsset)), 'incorrect FFmpeg source archive');
  verifyPublication({canonical, html: html.toString('utf8'), wrapper: wrapper.toString('utf8'), manifest, repo, head: revision});
}

if (require.main === module) {
  const directory = path.resolve(process.argv[2]);
  const root = path.resolve(__dirname, '..');
  const config = require('../app.config.json');
  verifyPagesArtifact(directory, {
    revision: process.env.GITHUB_SHA,
    canonical: fs.readFileSync(path.join(root, 'video-contact-sheet.html'), 'utf8'),
    repo: ['https:', '', 'github.com', config.repository.owner, config.repository.name].join('/'),
    version: config.version
  });
  console.log('Verified downloaded flat Pages artifact: revision, HTML, compact payload, .nojekyll and corresponding source.');
}
module.exports = { verifyPagesArtifact };
