const test = require('node:test');
const assert = require('node:assert/strict');
const { gzipSync } = require('node:zlib');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const { verifyPublication } = require('../scripts/check-publication.cjs');

const repo = 'https://github.com/example/example', head = 'a'.repeat(40);
function fixture(revision = head, tamper = '') {
  const body = (r, extra = '') => {
    const source = repo + (r ? '/tree/' + r : '');
    return '<div data-revision="' + r + '" data-variant=""></div><a data-bk-source href="' +
      source + '" rel="noopener noreferrer" target="_blank">' + source + '</a>' + extra + 'input controls and build stamp';
  };
  const canonical = body(''), html = body(revision, tamper);
  const sha = x => createHash('sha256').update(x).digest('hex');
  return {
    canonical, html, repo, head,
    wrapper: '<script id="self-extract-payload" type="application/octet-stream">' + gzipSync(html).toString('base64') + '</script>',
    manifest: { publication: { revision: head, canonicalSha256: sha(canonical), htmlSha256: sha(html) } }
  };
}
test('publication must have exact checkout revision and byte-identical canonical content apart from its About revision', () => {
  verifyPublication(fixture());
  for (const r of ['', 'b'.repeat(40)]) assert.throws(() => verifyPublication(fixture(r)));
  assert.throws(() => verifyPublication(fixture(head, 'a change outside About')));
  const f = fixture(); f.wrapper = fixture('b'.repeat(40)).wrapper;
  assert.throws(() => verifyPublication(f));
  assert.throws(() => verifyPublication({...fixture(),head:''}));
});
test('Release and Pages run verified stamped publications from main; preview exercises same gate on the PR build', () => {
  function read(f) { return fs.readFileSync(require('node:path').join(__dirname,'../.github/workflows/',f),'utf8'); }
  for (const file of ['release.yml','deploy-pages.yml']) {
    const y = read(file);
    assert.match(y,/push:\s*\n\s*branches:\s*(?:\[main\]|\n\s*- main)/);
    assert.match(y,/check-repository\.ps1 -VerifyDistribution -PublishRevision/);
  }
  assert.match(read('preview.yml'),/check-repository\.ps1 -VerifyDistribution -PublishRevision/);
  assert.match(read('validate.yml'),/tests\/publication\.test\.cjs/);
});
