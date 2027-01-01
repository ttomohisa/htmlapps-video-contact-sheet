const test = require('node:test');
const assert = require('node:assert/strict');
const { fixture } = require('./runtime-harness.cjs');

test('Help explains unsupported video formats without WASM jargon in Japanese and English', async () => {
  const { html } = require('./runtime-harness.cjs');
  const japanese = 'DRMで保護された動画や、このアプリが対応していない動画形式は処理できません。';
  const english = 'DRM-protected videos and video formats this app does not support cannot be processed.';
  assert.equal(html.match(/<li data-i18n="note3">([^<]+)<\/li>/)[1], japanese);
  const f = fixture({ language: 'ja' });
  const note = f.nodes.find(node => node.dataset.i18n === 'note3');
  assert.equal(note.textContent, japanese);
  await f.get('langBtn').click();
  assert.equal(note.textContent, english);
  await f.get('langBtn').click();
  assert.equal(note.textContent, japanese);
});

const labels = {
  ja: { preparing: '準備しています…', loading: 'FFmpeg WASMを準備しています…', analyzing: '動画を解析しています…', sampling: 'フレームを取得しています…', done: '完成しました', empty: '生成するとここにプレビューが表示されます。', ready: '画像をタップして拡大し、細部まで確認できます。' },
  en: { preparing: 'Preparing…', loading: 'Loading FFmpeg WASM…', analyzing: 'Analyzing video…', sampling: 'Sampling frames…', done: 'Done', empty: 'Your contact sheet preview will appear here.', ready: 'Tap the image to zoom in and inspect details before saving.' }
};
function assertProgress(f, phase, percent) {
  const expected = labels[f.api.state.lang][phase] + (phase === 'sampling' ? ` ${percent}%` : '');
  assert.equal(f.get('progressStatus').textContent, expected);
  assert.equal(f.get('progressPct').textContent, `${percent}%`);
  if (f.get('progressBar').style.width) assert.equal(f.get('progressBar').style.width, `${percent}%`);
}
function assertSubtitle(f, ready) {
  assert.equal(f.get('resultSub').textContent, labels[f.api.state.lang][ready ? 'ready' : 'empty']);
}

for (const language of ['ja', 'en']) {
  test(`completed result subtitle follows language rather than the empty-state placeholder from ${language}`, async () => {
    const f = fixture({ language }); await f.result();
    for (let i = 0; i < 5; i++) { assertSubtitle(f, true); await f.get('langBtn').click(); }
  });

  test(`ready and completed progress relocalizes without changing generated output from ${language}`, async () => {
    const f = fixture({ language, mobile: true });
    for (let i = 0; i < 3; i++) {
      assertProgress(f, 'preparing', 0); assertSubtitle(f, false);
      assert.equal(f.get('progressWrap').classList.contains('hidden'), true);
      await f.get('langBtn').click();
    }
    await f.result();
    f.get('outputFilename').value = '編集結果.png';
    const meta = f.api.state.meta, ppm = f.api.state.ppm, signature = f.api.state.lastGenerationSignature;
    const pixels = f.get('canvas').bytes(), metadata = JSON.stringify(meta);
    for (let i = 0; i < 5; i++) {
      assertProgress(f, 'done', 100); assertSubtitle(f, true);
      assert.equal(f.api.state.generated, true); assert.equal(f.api.state.busy, false);
      assert.equal(f.api.state.meta, meta); assert.equal(JSON.stringify(meta), metadata);
      assert.equal(f.api.state.ppm, ppm); assert.equal(f.api.state.lastGenerationSignature, signature);
      assert.equal(f.get('outputFilename').value, '編集結果.png');
      assert.equal(f.get('saveTimestampsBtn').disabled, false);
      assert.equal(f.get('canvasWrap').classList.contains('hidden'), false);
      assert.equal(f.get('resultActions').classList.contains('hidden'), false);
      assert.deepEqual(f.get('canvas').bytes(), pixels);
      assert.equal(f.runs.length, 1); assert.equal(f.encodes.length, 0); assert.equal(f.downloads.length, 0);
      await f.get('langBtn').click();
    }
  });

  test(`stale settings preserve completed status and current result subtitle from ${language}`, async () => {
    const f = fixture({ language }); await f.result();
    f.api.state.file = { name: 'pending.mp4', size: 99, lastModified: 2 };
    f.api.state.count = 48; f.get('timestamps').checked = false;
    await f.get('timestamps').emit('change');
    const meta = f.api.state.meta, pixels = f.get('canvas').bytes(), filename = f.get('outputFilename').value;
    for (let i = 0; i < 5; i++) {
      assertProgress(f, 'done', 100); assertSubtitle(f, true);
      assert.equal(f.get('pendingNotice').classList.contains('hidden'), false);
      assert.equal(f.get('summaryVideo').textContent, 'pending.mp4');
      assert.equal(f.get('summaryFrames').textContent, f.api.state.lang === 'ja' ? '48枚' : '48 frames');
      assert.equal(f.get('summaryTimestamps').textContent, f.api.state.lang === 'ja' ? 'オフ' : 'Off');
      assert.equal(f.api.state.meta, meta); assert.deepEqual(f.get('canvas').bytes(), pixels);
      assert.equal(f.get('outputFilename').value, filename); assert.equal(f.runs.length, 1);
      await f.get('langBtn').click();
    }
  });

  test(`loading phase and progress survive language changes from ${language}`, async () => {
    const f = fixture({ language }), runner = f.api.state.runner;
    let release, loads = 0;
    const gate = new Promise(resolve => { release = resolve; });
    f.api.state.runner = null;
    f.context.StandaloneAssets = { text: () => gate, bytes: () => gate };
    f.context.BrowserFFmpeg.loadEmbedded = async () => { loads++; return runner; };
    const generation = f.result();
    for (let i = 0; i < 5; i++) {
      assertProgress(f, 'loading', 1); assertSubtitle(f, false);
      assert.equal(f.api.state.busy, true); assert.equal(f.get('generateBtn').disabled, true);
      assert.equal(f.get('saveTimestampsBtn').disabled, true); assert.equal(f.runs.length, 0);
      await f.get('langBtn').click();
    }
    release('synthetic embedded asset'); await generation;
    assertProgress(f, 'done', 100); assertSubtitle(f, true);
    assert.equal(loads, 1); assert.equal(f.runs.length, 1);
  });

  test(`preparing, analyzing and sampling phases survive language changes from ${language}`, async () => {
    const f = fixture({ language });
    let release, signalStarted, runOptions;
    const gate = new Promise(resolve => { release = resolve; });
    const started = new Promise(resolve => { signalStarted = resolve; });
    f.api.state.runner = { run(options) { f.runs.push(options); runOptions = options; signalStarted(); return gate; } };
    const generation = f.result();
    assertProgress(f, 'preparing', 0);
    const initialToggle = f.get('langBtn').click();
    assertProgress(f, 'preparing', 0);
    await initialToggle; await started;
    for (const [phase, percent] of [['analyzing', 3], ['sampling', 51]]) {
      if (phase === 'sampling') runOptions.onProgress(.5);
      for (let i = 0; i < 5; i++) {
        assertProgress(f, phase, percent); assertSubtitle(f, false);
        assert.equal(f.api.state.busy, true); assert.equal(f.api.state.generated, false);
        assert.equal(f.get('generateBtn').disabled, true); assert.equal(f.get('saveTimestampsBtn').disabled, true);
        assert.equal(f.runs.length, 1); assert.equal(f.get('canvasWrap').classList.contains('hidden'), true);
        await f.get('langBtn').click();
      }
    }
    release({ meta: f.metadata(), ppm: { width: 48, height: 30, pixels: new Uint8ClampedArray(48 * 30 * 3).fill(120) } });
    await generation;
    assertProgress(f, 'done', 100); assertSubtitle(f, true);
    assert.equal(f.api.state.busy, false); assert.equal(f.runs.length, 1);
  });

  test(`failed regeneration keeps its error and prior result when language changes from ${language}`, async () => {
    const f = fixture({ language }); await f.result(); f.failNext(); await f.api.generate();
    const message = f.get('error').textContent, pixels = f.get('canvas').bytes();
    assert.match(message, /synthetic failure/);
    for (let i = 0; i < 5; i++) {
      const prefix = f.api.state.lang === 'ja' ? '生成できませんでした: ' : 'Could not generate: ';
      assert.equal(f.get('error').textContent, prefix + 'synthetic failure');
      assert.equal(f.get('error').classList.contains('hidden'), false);
      assert.equal(f.get('details').classList.contains('hidden'), false);
      assert.equal(f.api.state.generated, true); assert.equal(f.api.state.busy, false);
      assert.equal(f.get('saveTimestampsBtn').disabled, false);
      assert.equal(f.get('canvasWrap').classList.contains('hidden'), false);
      assert.equal(f.get('emptyResult').classList.contains('hidden'), true);
      assert.equal(f.runs.length, 2); assertProgress(f, 'analyzing', 3); assertSubtitle(f, true); assert.deepEqual(f.get('canvas').bytes(), pixels);
      await f.get('langBtn').click();
    }
    await f.result(); assertProgress(f, 'done', 100); assertSubtitle(f, true);
    assert.equal(f.get('error').classList.contains('hidden'), true);
  });
}

test('unavailable runtime and invalid frame errors switch language and do not resurrect after a retry', async () => {
  const f = fixture({ language: 'ja' });
  f.context.BrowserFFmpeg.isSupported = () => false;
  f.api.state.file = { name: 'sample.webm' };
  f.api.applyLang(); f.api.updateActions();
  assert.equal(f.get('generateBtn').disabled, true);
  assert.match(f.get('error').textContent, /対応していません/);
  await f.get('langBtn').click();
  assert.match(f.get('error').textContent, /This browser lacks/);
  f.context.BrowserFFmpeg.isSupported = () => true;
  const bad = f.metadata(); bad.samples.length = 0;
  await f.result(bad);
  assert.match(f.get('error').textContent, /Could not generate: Generated frame metadata is invalid/);
  await f.get('langBtn').click();
  assert.match(f.get('error').textContent, /生成できませんでした: 生成結果のフレーム情報が無効/);
  await f.result(); await f.get('langBtn').click();
  assert.equal(f.get('error').textContent, '');
  assert.ok(f.get('error').classList.contains('hidden'));
});

test('oversized local fallback explains both recovery choices in either language and retains the previous export',async()=>{
  const f=fixture({language:'ja'});await f.result();
  const previous=f.api.state.snapshot, bytes=f.get('canvas').bytes();
  const extract=f.context.BrowserFFmpeg.extractContactSheet;
  f.context.BrowserFFmpeg.extractContactSheet=async()=>{throw Object.assign(new Error('limit'),{code:'LOCAL_FILE_READ_LIMIT'});};
  f.api.state.file={name:'larger.mp4',size:33554433,lastModified:2};await f.api.generate();
  assert.match(f.get('error').textContent,/32 MiB.+別のブラウザー.+公開版/);
  await f.get('langBtn').click();
  assert.match(f.get('error').textContent,/32 MiB.+different browser.+hosted app/);
  assert.equal(f.api.state.snapshot,previous);assert.deepEqual(f.get('canvas').bytes(),bytes);
  assert.equal(f.get('saveTimestampsBtn').disabled,false);
  f.context.BrowserFFmpeg.extractContactSheet=extract;await f.result();
  assert.equal(f.get('error').classList.contains('hidden'),true);
});
