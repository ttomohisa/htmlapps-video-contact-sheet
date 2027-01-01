'use strict';
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const { gunzipSync } = require('node:zlib');
const path = require('node:path');

function sha(value) { return createHash('sha256').update(value).digest('hex'); }

function normalizeInfo(html, repo, expected) {
  const marker = /data-revision="([0-9a-f]{40}|)" data-variant=/g;
  const markers = [...html.matchAll(marker)];
  assert.equal(markers.length, 1, 'expected one revision field');
  const revision = markers[0][1];
  if (expected !== undefined) assert.equal(revision, expected, 'publication must identify the checked-out commit');
  const source = repo + (revision ? '/tree/' + revision : '');
  const anchor = '<a data-bk-source href="' + source + '" rel="noopener noreferrer" target="_blank">' + source + '</a>';
  assert.equal(html.split(anchor).length, 2, 'source link must match revision exactly once');
  return html.replace(marker, 'data-revision="" data-variant=')
    .replace(anchor, '<a data-bk-source href="' + repo + '" rel="noopener noreferrer" target="_blank">' + repo + '</a>');
}

function verifyPublication({canonical, html, wrapper, manifest, repo, head}) {
  assert.match(head, /^[0-9a-f]{40}$/, 'checked-out revision missing');
  assert.equal(manifest.publication.revision, head);
  assert.equal(manifest.publication.canonicalSha256, sha(canonical));
  assert.equal(manifest.publication.htmlSha256, sha(html));
  assert.equal(normalizeInfo(html, repo, head), normalizeInfo(canonical, repo),
    'published HTML changed something other than source revision information');
  const payload = [...wrapper.matchAll(/<script\s+id="self-extract-payload"\s+type="application\/octet-stream">([A-Za-z0-9+/=\r\n]+)<\/script>/g)];
  assert.equal(payload.length, 1, 'compact must contain one HTML payload');
  assert.deepEqual(gunzipSync(Buffer.from(payload[0][1], 'base64')), Buffer.from(html), 'compact must unpack exact published HTML');
}

if (require.main === module) {
  const root = path.resolve(__dirname, '..'), config = require('../app.config.json');
  const read = file => fs.readFileSync(path.join(root, file), 'utf8');
  const head = execFileSync('git', ['rev-parse', '--verify', 'HEAD'], {cwd: root, encoding:'utf8'}).trim();
  verifyPublication({
    canonical: read('video-contact-sheet.html'), html: read('dist/index.html'),
    wrapper: read('dist/index.self-extract.html'), manifest: JSON.parse(read('dist/dependency-manifest.json')),
    repo: ['https:', '', 'github.com', config.repository.owner, config.repository.name].join('/'),
    head
  });
  console.log('Published revision, canonical parity, manifest hashes and compact payload verified.');
}
module.exports = { verifyPublication };
