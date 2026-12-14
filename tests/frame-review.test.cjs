const test = require('node:test');
const assert = require('node:assert/strict');
const { fixture, html } = require('./runtime-harness.cjs');

const hidden = node => node.classList.contains('hidden');
const choose = (f, i) => f.get('frameGrid').emit('click', { target: f.get('frameGrid').children[i].children[0] });
const media = f => f.get('frameStage').children.find(node => node.tagName === 'VIDEO');
const finishTimers = f => f.timers.filter(t => t.delay === 80).forEach(t => t.fn());

async function sheet(f, count = 12) {
  const meta = f.metadata(count);
  const { cellWidth, cellHeight, columns } = meta;
  const width = meta.sheetWidth = columns * cellWidth;
  const height = meta.sheetHeight = count / columns * cellHeight;
  const pixels = new Uint8Array(width * height * 3);
  // Each cell has a different red value; extraction order is not row order.
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    pixels[(y * width + x) * 3] = 1 + Math.floor(y / cellHeight) * columns + Math.floor(x / cellWidth);
  }
  meta.samples[4].actualSeconds = 4.412345;
  meta.samples[5].actualSeconds = 59.9999;
  meta.samples.reverse();
  f.api.state.file = { name: 'lecture.v2.webm', size: 22, lastModified: 77 };
  f.api.state.count = count;
  f.api.state.runner.run = async opts => { f.runs.push(opts); return { meta, ppm: { width, height, pixels } }; };
  await f.api.generate();
  finishTimers(f);
  assert.ok(f.api.state.generated);
}

for (const count of [12, 24, 48]) test('view-only grid reviews ' + count + ' raw frames without changing exports or decoding again', async () => {
  const f = fixture({ mobile: true });
  assert.ok(hidden(f.get('resultViews')));
  await sheet(f, count);
  const before = f.get('canvas').bytes(), old = f.api.state.snapshot;
  await f.get('saveTimestampsBtn').click();
  await f.get('gridViewBtn').click();
  const tiles = f.get('frameGrid').children;
  assert.equal(tiles.length, count);
  assert.equal(f.get('gridViewBtn').getAttribute('aria-pressed'), 'true');
  assert.ok(hidden(f.get('canvasShell')));
  assert.ok(f.get('gridHint').textContent.includes(String(old.meta.columns)));
  assert.equal(tiles[4].dataset.time, '00:04.412');
  assert.equal(tiles[5].dataset.time, '01:00.000');
  assert.equal(tiles[1].dataset.time, '01:00:00.250');
  assert.match(tiles[4].getAttribute('aria-label'), /Frame 5 of/);
  await f.get('langBtn').click();
  assert.match(tiles[4].getAttribute('aria-label'), /5 \/ .* コマ/);
  await choose(f, 4);
  assert.equal(f.get('frameTime').value, '00:04.412');
  assert.equal(f.context.document.activeElement, f.get('frameClose'));
  assert.ok(f.get('appMobileBottomBar').inert);
  if (f.get('frameStill').native) {
    for (const node of [f.get('frameStill'), tiles[4].children[0]]) {
      assert.deepEqual([...node.getContext('2d').getImageData(0, 0, 1, 1).data], [5, 0, 0, 255]);
    }
  }
  await f.context.document.emit('keydown', { key: 'ArrowRight' });
  assert.equal(f.get('frameTime').value, '01:00.000');
  await f.get('framePrev').click();
  assert.equal(f.get('frameTime').value, '00:04.412');
  await f.context.document.emit('keydown', { key: 'Escape' });
  assert.equal(f.context.document.activeElement, tiles[4]);
  const still = f.get('frameStill');
  // @napi-rs/canvas substitutes its default size when a dimension is set to zero.
  if (still.native) assert.equal(still.getContext('2d').getImageData(0, 0, 1, 1).data[0], 0);
  else assert.equal(still.width, 0);
  assert.equal(f.get('appMobileBottomBar').inert, false);
  await f.get('saveTimestampsBtn').click();
  assert.equal(await f.downloads[0].blob.text(), await f.downloads[1].blob.text());
  assert.equal(f.api.state.snapshot, old);
  assert.deepEqual(f.get('canvas').bytes(), before);
  assert.equal(f.extractions.length, 1);
  await f.get('sheetViewBtn').click();
  assert.equal(f.get('frameGrid').children.length, 0);
  assert.equal(hidden(f.get('canvasShell')), false);
});

test('cleared or changed input keeps the last successful File, seek time and CSV; picker replaces dead Regenerate', async () => {
  const f = fixture({ mobile: true });
  await sheet(f);
  const owner = f.api.state.file;
  await f.get('clearBtn').click();
  assert.ok(hidden(f.get('progressWrap')));
  assert.ok(hidden(f.get('details')));
  assert.match(f.get('previousResult').textContent, /No video selected/);
  assert.equal(f.get('regenerateBtn').textContent, 'Choose a video');
  await f.get('regenerateBtn').click();
  assert.equal(f.context.document.body.dataset.mobilePage, 'video');
  assert.equal(f.context.document.activeElement, f.get('selectBtn'));
  await f.get('mobileResult').click();
  await f.get('gridViewBtn').click();
  for (const next of [null, { ...owner }]) {
    f.api.state.file = next; f.api.updateActions();
    await choose(f, 4);
    const video = media(f), url = video.src;
    assert.equal(f.urls.get(url), owner);
    assert.ok(hidden(f.get('playFrame')));
    video.videoWidth = 320; video.videoHeight = 180; video.onloadeddata();
    assert.equal(hidden(f.get('playFrame')), false);
    await f.get('playFrame').click();
    assert.equal(video.currentTime, 4.412345, 'seek uses decoded seconds, not display rounding');
    assert.equal(video.paused, false);
    await f.get('frameNext').click();
    assert.ok(video.paused);
    await f.get('frameClose').click();
    assert.ok(f.revoked.includes(url));
    assert.equal(media(f), undefined);
  }
  assert.match(f.get('previousResult').textContent, /previous video/);
  assert.equal(f.get('regenerateBtn').textContent, 'Regenerate');
  await f.get('saveTimestampsBtn').click();
  assert.equal(f.downloads[0].filename, 'lecture.v2_contact-sheet_12_timestamps.csv');
});

test('native decode and clipboard failure leave stills and manual copying available; late callbacks stay isolated', async () => {
  const f = fixture(); await sheet(f);
  await f.get('gridViewBtn').click(); await choose(f, 4);
  const video = media(f), fail = video.onerror, ready = video.onloadeddata;
  fail();
  assert.ok(f.revoked.includes(video.src));
  assert.ok(hidden(f.get('playFrame')));
  assert.match(f.get('frameMediaStatus').textContent, /cannot play/);
  assert.equal(hidden(f.get('frameStill')), false);
  await f.get('copyFrameTime').click();
  assert.equal(f.get('frameTime').selected, true);
  assert.match(f.get('frameFeedback').textContent, /manually/);
  let resolve, copied;
  f.context.navigator.clipboard = { writeText(value) { copied = value; return new Promise(ok => { resolve = ok; }); } };
  const pending = f.get('copyFrameTime').click();
  assert.equal(copied, '00:04.412');
  await f.get('frameNext').click();
  resolve(); await pending;
  assert.equal(f.get('frameFeedback').textContent, '');
  await f.get('frameClose').click(); await choose(f, 0);
  const current = media(f);
  ready(); fail();
  assert.equal(media(f), current);
  assert.ok(hidden(f.get('playFrame')));
  assert.ok(f.get('framePrev').disabled);
  f.context.navigator.clipboard = { async writeText(value) { copied = value; } };
  await f.get('copyFrameTime').click();
  assert.equal(copied, '00:00.125');
  assert.equal(f.get('frameFeedback').textContent, 'Time copied.');
  await f.get('frameClose').click();
  assert.ok(f.revoked.includes(current.src));
});

test('a successful replacement closes the old viewer and ignores its delayed play failure', async () => {
  const f = fixture(); await sheet(f);
  await f.get('gridViewBtn').click(); await choose(f, 4);
  const video = media(f);
  video.videoWidth = 320; video.videoHeight = 180; video.onloadeddata();
  let reject;
  video.play = () => new Promise((_, fail) => { reject = fail; });
  const pending = f.get('playFrame').click();
  await sheet(f, 24);
  assert.ok(hidden(f.get('frameViewer')));
  assert.equal(f.get('frameGrid').children.length, 24);
  assert.ok(f.revoked.includes(video.src));
  await choose(f, 2);
  const current = media(f);
  reject(new Error('replaced')); await pending;
  assert.equal(media(f), current);
  assert.equal(f.get('frameTime').value, '02:00:00.375');
});

test('a failed attempt is terminal and selecting a new file clears error, log and progress, not the review', async () => {
  const f = fixture({ language: 'ja' }); await f.result();
  await f.get('gridViewBtn').click();
  const result = f.api.state.snapshot;
  f.get('timestamps').checked = false; await f.get('timestamps').emit('change');
  assert.equal(hidden(f.get('previousResult')), false);
  f.api.state.file = {name:'bad.mov'}; f.failNext(); await f.api.generate();
  assert.equal(hidden(f.get('error')), false);
  assert.ok(hidden(f.get('progressWrap')));
  assert.equal(f.get('error').getAttribute('role'), 'alert');
  f.get('file').files = [{ name: 'new.mp4', size: 1 }];
  await f.get('file').emit('change');
  for (const id of ['error','details','progressWrap']) assert.ok(hidden(f.get(id)), id);
  assert.equal(f.get('log').textContent, '');
  assert.equal(f.get('error').textContent, '');
  assert.equal(f.get('progressPct').textContent, '0%');
  assert.equal(f.api.state.snapshot, result);
  assert.equal(f.get('frameGrid').children.length, 12);
});

test('dotted basenames survive blur, format changes, image save and CSV save', async () => {
  for (const name of ['講義.2026.12', 'review.v2']) {
    const f = fixture(); await f.result();
    const output = f.get('outputFilename');
    output.value = name;
    await output.emit('input'); await output.emit('change'); await output.emit('blur');
    assert.equal(output.value, name + '.png');
    await f.format('jpeg'); await f.get('saveBtn').click(); f.complete();
    assert.equal(f.downloads[0].filename, name + '.jpg');
    await f.get('saveTimestampsBtn').click();
    assert.equal(f.downloads[1].filename, name + '_timestamps.csv');
  }
});

test('null or thrown encodes report a localized failure without clearing the result; a retry clears it', async () => {
  const f = fixture(); await f.result();
  await f.get('saveBtn').click(); f.complete(0, true);
  assert.equal(hidden(f.get('imageExportError')), false);
  assert.match(f.get('imageExportError').textContent, /Could not save/);
  await f.get('langBtn').click();
  assert.match(f.get('imageExportError').textContent, /保存できません/);
  const canvas = f.get('canvas'), old = canvas.toBlob;
  canvas.toBlob = () => { throw new Error('synthetic encoder'); };
  await f.get('saveBtn').click();
  assert.equal(hidden(f.get('imageExportError')), false);
  assert.equal(f.downloads.length, 0);
  canvas.toBlob = old;
  await f.get('saveBtn').click(); f.complete(1);
  assert.ok(hidden(f.get('imageExportError')));
  assert.equal(f.downloads.length, 1);
});

test('short touch landscape uses the same four page tabs and navigation as portrait, not desktop width alone', async () => {
  const query = '(hover:none) and (pointer:coarse) and (orientation:landscape) and (max-height:600px)';
  assert.ok(html.includes('@media (max-width:600px), ' + query));
  assert.match(html, /\.frame-viewer\{[^}]*grid-template-columns:minmax\(0,1fr\)/, 'a long source filename cannot stretch the overlay past the viewport');
  const f = fixture();
  f.context.matchMedia = q => ({ matches: q.includes(query) });
  await f.get('mobileFrames').click(); await f.get('countNextBtn').click();
  assert.equal(f.context.document.body.dataset.mobilePage, 'generate');
  await sheet(f);
  assert.equal(f.context.document.body.dataset.mobilePage, 'result');
  assert.equal(f.get('mobileResult').getAttribute('aria-current'), 'page');
  assert.equal(f.nodes.filter(n => n.dataset.mobileKey).length, 4);
});

test('full-sheet zoom paints before encoding and cancels pending frames on close or replacement', async () => {
  const f = fixture(); await f.result();
  let id = 0;
  const frames = new Map();
  f.context.requestAnimationFrame = fn => { frames.set(++id, fn); return id; };
  f.context.cancelAnimationFrame = key => frames.delete(key);
  const paint = () => {
    const pending = [...frames.values()]; frames.clear();
    for (const fn of pending) fn();
  };
  for (const replacement of [false, true]) {
    const pending = f.get('canvasShell').click();
    assert.equal(hidden(f.get('zoomViewer')), false);
    assert.equal(f.encodes.length, 0);
    paint();
    assert.equal(f.encodes.length, 0);
    if (replacement) await f.result();
    else await f.get('zoomClose').click();
    await pending;
    assert.equal(frames.size, 0);
    assert.equal(f.urls.size, 0);
  }
  const next = f.get('canvasShell').click();
  paint(); paint();
  assert.equal(f.encodes.length, 1);
  f.complete(); await Promise.resolve();
  f.get('zoomImage').onload(); await next; paint();
  assert.equal(hidden(f.get('zoomImage')), false);
  await f.get('zoomClose').click();
  assert.equal(f.revoked.length, 1);
});

test('all phone layouts hide the complete local badge, including narrow fine-pointer windows', () => {
  const query = '(max-width:600px), (hover:none) and (pointer:coarse) and (orientation:landscape) and (max-height:600px)';
  const mobile = html.split('@media ' + query).slice(1).map(part => part.split('@media')[0]);
  assert.ok(mobile.some(block => /\.app-description \.local[^{]*\{[^}]*display:\s*none/.test(block)));
  assert.match(html, /\.local\{display:inline-flex/);
});

test('view choices, help, and save layout follow language without rebuilding the gallery', async () => {
  const f = fixture({ language: 'ja', mobile: true });
  assert.equal(f.api.state.count, 12);
  await sheet(f, 24);
  await f.get('gridViewBtn').click();
  const first = f.get('frameGrid').children[0];
  for (const [full, gallery, pages, hint] of [
    ['画像全体', 'コマ一覧', 'ページ切り替え', /拡大.*保存画像は6列/],
    ['Full sheet', 'Frame gallery', 'Mobile pages', /enlarge.*6 columns/]
  ]) {
    assert.equal(f.get('sheetViewBtn').textContent, full);
    assert.equal(f.get('gridViewBtn').textContent, gallery);
    assert.equal(f.get('gridViewBtn').getAttribute('aria-pressed'), 'true');
    assert.equal(f.get('appMobileBottomBar').getAttribute('aria-label'), pages);
    assert.match(f.get('gridHint').textContent, hint);
    const help = f.nodes.find(n => n.dataset.i18n === 'howReview');
    assert.ok(help.textContent.includes(full) && help.textContent.includes(gallery));
    const save = f.nodes.find(n => n.dataset.i18n === 'how4');
    assert.ok(f.nodes.indexOf(help) < f.nodes.indexOf(save));
    assert.match(save.textContent, /CSV/);
    assert.equal(f.get('frameGrid').children[0], first);
    await f.get('langBtn').click();
  }
  assert.equal(f.extractions.length, 1);
});

test('touch double-tap toggles once, ignores synthetic dblclick and resets on cancellation, pinch and close', async () => {
  const f = fixture({ mobile: true });
  await f.result();
  const area = f.get('zoomViewport');
  area.getBoundingClientRect = () => ({ left: 0, top: 0, width: 48, height: 100 });
  const open = async () => {
    const pending = f.get('canvasShell').click();
    f.complete(f.encodes.length - 1); await Promise.resolve(); f.get('zoomImage').onload(); await pending;
    assert.equal(f.get('zoom100').textContent, '50%');
  };
  let now = 0;
  f.context.performance = { now: () => now += 75 };
  const point = (pointerId = 1, pointerType = 'touch') => ({ pointerType, pointerId, clientX: 20, clientY: 25, button: 0 });
  const tap = async () => { await area.emit('pointerdown', point()); await area.emit('pointerup', point()); };
  await open();
  await tap();
  assert.equal(f.get('zoom100').textContent, '50%');
  await tap();
  assert.equal(f.get('zoom100').textContent, '100%');
  await area.emit('dblclick', point());
  assert.equal(f.get('zoom100').textContent, '100%');
  await tap(); await tap(); await area.emit('dblclick', { ...point(), sourceCapabilities: { firesTouchEvents: true } });
  assert.equal(f.get('zoom100').textContent, '50%');
  await tap(); await f.get('zoomClose').click(); await open(); await tap();
  assert.equal(f.get('zoom100').textContent, '50%');
  await area.emit('pointerdown', point()); await area.emit('pointercancel', point()); await tap();
  assert.equal(f.get('zoom100').textContent, '50%');
  await area.emit('pointerdown', point()); await area.emit('pointerdown', point(2));
  await area.emit('pointerup', point(2)); await area.emit('pointerup', point()); await tap();
  assert.equal(f.get('zoom100').textContent, '50%');
  await area.emit('pointerdown', point(3, 'mouse')); await area.emit('pointerup', point(3, 'mouse'));
  await area.emit('dblclick', point(3, 'mouse'));
  assert.equal(f.get('zoom100').textContent, '100%');
  await f.get('zoomClose').click();
});
