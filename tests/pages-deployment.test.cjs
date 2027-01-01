'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pagesReady } = require('../scripts/check-pages.cjs');

const api = 'https://api.github.test';
function fixture(...answers) {
  const calls = [], waits = [];
  return { calls, waits, result: pagesReady({
    api, repository: 'owner/repo', token: 'test', wait: async ms => { waits.push(ms); },
    request: async (url, { headers }) => {
      assert.equal(headers.Authorization, 'Bearer test');
      calls.push(url.slice((api + '/repos/owner/repo').length));
      const answer = answers.shift();
      assert.ok(answer, 'unexpected API request');
      if (answer instanceof Error) throw answer;
      const [status, body = {}, extraHeaders] = answer;
      return new Response(JSON.stringify(body), { status, headers: extraHeaders });
    }
  }) };
}

test('enabled Pages does not require a second API call', async () => {
  const f = fixture([200]); assert.equal(await f.result, true); assert.deepEqual(f.calls, ['/pages']);
});
test('only a confirmed missing Pages site is skipped', async () => {
  const f = fixture([404], [200, { has_pages: false }]);
  assert.equal(await f.result, false); assert.deepEqual(f.calls, ['/pages', '']);
  for (const repo of [[404], [200, {}], [200, { has_pages: true }]]) {
    await assert.rejects(fixture([404], repo).result, /did not confirm/);
  }
});
test('auth errors fail directly; metadata failures cannot masquerade as disabled Pages', async () => {
  for (const status of [401, 403]) {
    const f = fixture([status]);
    await assert.rejects(f.result, new RegExp('HTTP ' + status)); assert.deepEqual(f.waits, []);
    await assert.rejects(fixture([404], [status]).result, new RegExp('HTTP ' + status));
  }
});
test('network and temporary HTTP errors retry within a bounded budget', async () => {
  for (const first of [new Error('timeout'), [408], [429], [503], [403, {}, { 'retry-after': '2' }]]) {
    const f = fixture(first, [200]);
    assert.equal(await f.result, true); assert.equal(f.waits.length, 1);
  }
  const f = fixture([502], [503], [504]);
  await assert.rejects(f.result, /HTTP 504/); assert.equal(f.calls.length, 3); assert.equal(f.waits.length, 2);
  await assert.rejects(fixture([429, {}, { 'retry-after': '60' }]).result, /Retry the job later/);
  await assert.rejects(fixture(new Error(), new Error(), new Error()).result, /3 attempts/);
});
test('full reruns upload distinct builds; deploy-only reruns request the exact build and upload a fresh Pages artifact', () => {
  const yaml = fs.readFileSync(path.join(__dirname, '../.github/workflows/deploy-pages.yml'), 'utf8');
  const [build, deploy] = yaml.split(/^  deploy:$/m);
  assert.match(build, /build-attempt: \$\{\{ github\.run_attempt \}\}/);
  assert.match(build, /name: video-contact-sheet-\$\{\{ github\.sha \}\}-\$\{\{ github\.run_attempt \}\}/);
  assert.match(build, /dist\/ffmpeg-wasm-sources-\*\.tar\.gz/);
  assert.match(deploy, /run-id: \$\{\{ github\.run_id \}\}/);
  assert.match(deploy, /name: video-contact-sheet-\$\{\{ github\.sha \}\}-\$\{\{ needs\.build\.outputs\.build-attempt \}\}/);
  assert.match(deploy, /PAGES_ARTIFACT: github-pages-\$\{\{ github\.run_attempt \}\}/);
  assert.match(deploy, /uses: actions\/upload-pages-artifact@[^\n]+\n        with:\n          name: \$\{\{ env\.PAGES_ARTIFACT \}\}\n          path: verified\/dist/);
  assert.match(deploy, /uses: actions\/deploy-pages@[^\n]+\n        with:\n          artifact_name: \$\{\{ env\.PAGES_ARTIFACT \}\}/);
});
