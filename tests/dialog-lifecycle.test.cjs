const test = require('node:test');
const assert = require('node:assert/strict');
const { fixture, html } = require('./runtime-harness.cjs');
const activeId = f => f.context.document.activeElement.attrs.id;
const key = (f, key, shiftKey = false) => f.context.document.emit('keydown', {key, shiftKey, preventDefault() { this.prevented = true; }});
async function openHelp(f) { f.get('helpBtn').focus(); await f.get('helpBtn').click(); }
async function openResult(f) { await f.result(); f.get('regenerateBtn').focus(); await f.get('regenerateBtn').click(); }
async function openZoom(f) { f.get('canvasShell').focus(); const pending = f.get('canvasShell').click(); f.complete(); await Promise.resolve(); f.get('zoomImage').onload(); await pending; }

test('Help owns focus, makes background inert and restores its opener on close', async () => {
  const f = fixture(); await openHelp(f);
  assert.equal(activeId(f), 'helpClose');
  assert.equal(f.get('helpBtn').closest('[inert]') !== null, true);
  assert.equal(f.context.document.body.classList.contains('modal-open'), true);
  await f.get('helpClose').click();
  assert.equal(activeId(f), 'helpBtn');
  assert.equal(f.get('helpBtn').closest('[inert]'), null);
  assert.equal(f.context.document.body.classList.contains('modal-open'), false);
});
test('Tab and Shift+Tab wrap Help controls instead of reaching background', async () => {
  const f = fixture(); await openHelp(f);
  assert.equal(activeId(f), 'helpClose');
  // The VM does not simulate native Tab defaults: exercise both actual boundaries.
  const last = f.get('helpContent').querySelectorAll('summary').filter(el => el.getClientRects().length).at(-1);
  assert.ok(last, 'collapsed About remains keyboard reachable');
  last.focus();
  await key(f, 'Tab'); assert.equal(activeId(f), 'helpContent');
  await key(f, 'Tab', true); assert.equal(f.context.document.activeElement, last);
  await key(f, 'Escape'); assert.equal(activeId(f), 'helpBtn');
});
test('backdrop dismissal restores focus; an inside click does not close Help', async () => {
  const f = fixture(); await openHelp(f); await f.get('helpDialog').emit('click', {target:f.get('helpTitle')});
  assert.equal(activeId(f), 'helpClose'); assert.equal(f.get('helpDialog').classList.contains('hidden'), false);
  await f.get('helpDialog').click(); assert.equal(activeId(f), 'helpBtn');
});
test('regeneration Cancel restores the real opener and leaves the result unchanged', async () => {
  const f = fixture(); await openResult(f); const bytes=f.get('canvas').bytes(), runs=f.runs.length;
  assert.equal(activeId(f), 'regenerateCancel'); await f.get('regenerateCancel').click();
  assert.equal(activeId(f), 'regenerateBtn'); assert.deepEqual(f.get('canvas').bytes(),bytes); assert.equal(f.runs.length,runs);
});
test('regeneration navigation closes the overlay before focusing the selected page', async () => {
  const f=fixture({mobile:true});await openResult(f);await f.get('goFramesBtn').click();
  assert.equal(f.get('regenerateDialog').classList.contains('hidden'),true);
  assert.equal(f.context.document.body.dataset.mobilePage,'frames');
  assert.equal(f.get('countGrid').contains(f.context.document.activeElement),true);
  assert.equal(f.context.document.body.classList.contains('modal-open'),false);
});
test('zoom close returns focus and nested Help closes only the top overlay', async () => {
  const f=fixture();await f.result();await openZoom(f);assert.equal(activeId(f),'zoomClose');
  await f.get('helpBtn').click();assert.equal(activeId(f),'helpClose');await key(f,'Escape');
  assert.equal(f.get('helpDialog').classList.contains('hidden'),true);assert.equal(f.get('zoomViewer').classList.contains('hidden'),false);
  assert.equal(activeId(f),'zoomClose');assert.equal(f.context.document.body.classList.contains('modal-open'),true);
  await key(f,'Escape');assert.equal(activeId(f),'canvasShell');assert.equal(f.context.document.body.classList.contains('modal-open'),false);
});
test('repeated open/close restores prior inert state without duplicate modal ownership', async () => {
  const f=fixture();f.get('appMobileBottomBar').inert=true;
  for(let i=0;i<3;i++){await openHelp(f);await f.get('helpBtn').click();await f.get('helpClose').click();assert.equal(activeId(f),'helpBtn');assert.equal(f.get('appMobileBottomBar').inert,true);assert.equal(f.context.document.body.classList.contains('modal-open'),false);}
});
test('modal page-lock and wrapping title preserve existing scroll shells', () => {
  assert.match(html,/html:has\(body\.modal-open\),body\.modal-open\{overflow:hidden\}/);
  assert.match(html,/\.brand h1\{[^}]*white-space:normal/);
  assert.match(html,/\.head-actions\{[^}]*flex:none/);
  assert.match(html,/\.dialog\{[^}]*overflow:auto/);
  assert.match(html,/\.dialog-head\{position:sticky/);
});

test('closing an underlying overlay preserves the top overlay focus and page lock', async () => {
  const f=fixture();await f.result();await openZoom(f);await f.get('helpBtn').click();
  await f.get('zoomClose').click();
  assert.equal(activeId(f),'helpClose');assert.equal(f.get('helpDialog').classList.contains('hidden'),false);
  assert.equal(f.context.document.body.classList.contains('modal-open'),true);
  await key(f,'Escape');assert.equal(f.context.document.body.classList.contains('modal-open'),false);
  assert.equal(f.get('helpBtn').closest('[inert]'),null);
  assert.equal(activeId(f),'canvasShell');
});
test('local processing badge uses the decorative shared shield before its truthful label', () => {
  const badge=html.match(/<div class="local">([\s\S]*?)<\/div>/)[1];
  assert.match(badge, /<svg[^>]*aria-hidden="true"[^>]*><path d="M12 3 5 6v5c0 4\.6 2\.8 8 7 10 4\.2-2 7-5\.4 7-10V6z"\/><path d="m9 12 2 2 4-5"\/><\/svg><span data-i18n="local">/);
});

test('late zoom encoding cannot replace a newer result preview or leak its active URL', async () => {
  const f = fixture(); await f.result(); const first = f.get('canvasShell').click(); await f.get('zoomClose').click();
  f.get('timestamps').checked = false; await f.api.generate(); const second = f.get('canvasShell').click();
  f.complete(1); await Promise.resolve(); const currentUrl = f.get('zoomImage').src; f.get('zoomImage').onload(); await second;
  f.complete(0); await Promise.resolve();
  assert.equal(f.get('zoomImage').src, currentUrl, 'older encoded pixels must not replace the active preview');
  assert.equal(f.get('zoomImage').classList.contains('hidden'), false); assert.equal(f.revoked.includes(currentUrl), false);
  await first; await f.get('zoomClose').click(); assert.deepEqual(f.revoked, [currentUrl]);
});

test('late zoom image-load callbacks cannot change a reopened viewer and old URLs are revoked once', async () => {
  const f = fixture(); await f.result(); const first = f.get('canvasShell').click(); f.complete(); await Promise.resolve();
  const oldUrl = f.get('zoomImage').src, oldLoad = f.get('zoomImage').onload, oldError = f.get('zoomImage').onerror;
  await f.get('zoomClose').click(); const second = f.get('canvasShell').click(); f.complete(1); await Promise.resolve();
  const currentUrl = f.get('zoomImage').src; oldLoad(); oldError(new Error('late old image error')); await Promise.resolve();
  assert.equal(f.get('zoomImage').classList.contains('hidden'), true, 'current preview still awaits its own image load');
  assert.equal(f.get('zoomImage').src, currentUrl); assert.equal(f.get('zoomLoading').textContent, 'Preparing preview…');
  f.get('zoomImage').onload(); await second; await first; assert.deepEqual(f.revoked, [oldUrl]);
  await f.get('zoomClose').click(); assert.deepEqual(f.revoked, [oldUrl, currentUrl]);
});

test('closing zoom before a failed encoding leaves the next preview status unchanged', async () => {
  const f = fixture(); await f.result(); const first = f.get('canvasShell').click(); await f.get('zoomClose').click();
  const second = f.get('canvasShell').click(); f.complete(0, true); await first;
  assert.equal(f.get('zoomLoading').textContent, 'Preparing preview…'); f.complete(1); await Promise.resolve(); f.get('zoomImage').onload(); await second;
});

test('zoom arrows reach but never pass clipped edges; Fit, focus and Escape still work',async()=>{
  const f=fixture();await f.result();f.get('canvas').width=1200;f.get('canvas').height=1000;
  await openZoom(f);const actual=f.get('zoom100');actual.focus();await actual.click();
  const image=f.get('zoomImage');const transform=()=>image.style.transform;
  for(let i=0;i<8;i++){await key(f,'ArrowRight');await key(f,'ArrowDown');}
  assert.match(transform(),/translate\(-350px,-250px\) scale\(1\)/);
  for(let i=0;i<12;i++){await key(f,'ArrowLeft');await key(f,'ArrowUp');}
  assert.match(transform(),/translate\(350px,250px\) scale\(1\)/);
  assert.equal(activeId(f),'zoom100');await f.get('zoomFit').click();
  await key(f,'ArrowRight');assert.match(transform(),/translate\(0px,0px\)/);
  await key(f,'Escape');assert.equal(activeId(f),'canvasShell');
});
test('reduced-motion mode overrides smooth scrolling at the scroll root',()=>{
  assert.match(html, /@media\(prefers-reduced-motion:reduce\)\{html(?:,[^{}]+)?\{scroll-behavior:auto\}/);
});
