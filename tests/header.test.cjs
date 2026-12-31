const test = require('node:test');
const assert = require('node:assert/strict');
const { fixture } = require('./runtime-harness.cjs');
const { version } = require('../app.config.json');
const vm = require('node:vm');

const localized = {
  ja: { language: 'EN', target: '英語に切り替え', help: '使い方と注意事項', close: '閉じる', privacy: '完全ローカル処理', sourceDescription: '動画からコマを抜き出して、1枚の画像にまとめます。', dropTitle: '動画をここにドロップ', fileFallback: 'ファイルから選択' },
  en: { language: 'JA', target: 'Switch to Japanese', help: 'How to use & notes', close: 'Close', privacy: 'Fully local processing', sourceDescription: 'Combine frames from a video into a single image.', dropTitle: 'Drop a video here', fileFallback: 'Choose from files' }
};
function assertHeader(f, lang) {
  const expected = localized[lang];
  assert.equal(f.context.document.documentElement.lang, lang);
  for (const id of ['langBtn', 'helpLangBtn']) assert.equal(f.get(id).textContent, expected.language);
  for (const [id, label] of [['langBtn', expected.target], ['helpLangBtn', expected.target], ['helpBtn', expected.help], ['helpClose', expected.close]]) {
    const button = f.get(id);
    assert.equal(button.tagName, 'BUTTON');
    assert.equal(button.getAttribute('type'), 'button');
    assert.equal(button.getAttribute('aria-label'), label, `${id} accessible name in ${lang}`);
    assert.equal(button.getAttribute('title'), label, `${id} tooltip in ${lang}`);
  }
  assert.equal(f.nodes.find(n => n.dataset.i18n === 'local').textContent, expected.privacy);
  for (const key of ['sourceDescription', 'dropTitle', 'fileFallback']) {
    assert.equal(f.nodes.find(n => n.dataset.i18n === key).textContent, expected[key], `${key} copy in ${lang}`);
  }
}
test('initial Japanese file picker copy matches the localized text', () => {
  const { html } = require('./runtime-harness.cjs');
  for (const key of ['sourceDescription', 'dropTitle', 'fileFallback']) {
    assert.equal(html.match(new RegExp(`data-i18n="${key}">([^<]*)<`))[1], localized.ja[key]);
  }
});
for (const language of ['ja', 'ja-JP', 'en', 'en-US']) test(`header names target language and localizes Help across repeated toggles from ${language}`, async () => {
  const f = fixture({ language, mobile: true });
  let lang = language.startsWith('ja') ? 'ja' : 'en';
  for (let i = 0; i < 5; i++) {
    assertHeader(f, lang);
    await f.get('langBtn').click();
    lang = lang === 'ja' ? 'en' : 'ja';
  }
});
for (const language of ['ja', 'en']) test(`Help retains button, backdrop and Escape dismissal in ${language}`, async () => {
  const f = fixture({ language });
  const dialog = f.get('helpDialog');
  for (const [id, label] of [['helpBtn', localized[language].help], ['helpClose', localized[language].close]]) {
    assert.equal(f.get(id).getAttribute('aria-label'), label);
    assert.equal(f.get(id).getAttribute('title'), label);
  }
  assert.equal(dialog.classList.contains('hidden'), true);
  await f.get('helpBtn').click();
  assert.equal(dialog.classList.contains('hidden'), false);
  const toggle = f.get('helpLangBtn');
  assert.ok(dialog.contains(toggle));
  assert.ok(f.get('langBtn').closest('[inert]'));
  toggle.focus();
  for (const next of [language === 'ja' ? 'en' : 'ja', language]) {
    await toggle.click();
    assertHeader(f, next);
    assert.equal(f.get('helpTitle').textContent, localized[next].help);
    assert.equal(f.context.document.activeElement, toggle);
    assert.equal(dialog.classList.contains('hidden'), false);
  }
  await f.get('helpClose').click();
  assert.equal(dialog.classList.contains('hidden'), true);
  await f.get('helpBtn').click();
  await dialog.emit('click', { target: f.get('helpTitle') });
  assert.equal(dialog.classList.contains('hidden'), false);
  await dialog.click();
  assert.equal(dialog.classList.contains('hidden'), true);
  await f.get('helpBtn').click();
  await f.context.document.emit('keydown', { key: 'Escape' });
  assert.equal(dialog.classList.contains('hidden'), true);
});
for (const appVersion of [undefined, '9.8.7']) test(`Help and footer show the configured version ${appVersion || version}`, async () => {
  const f = fixture({ language: 'ja', appVersion });
  const expected = appVersion || version;
  assert.equal(f.nodes.find(n => n.tagName === 'H1').textContent.trim(), 'Video Contact Sheet');
  assert.equal(f.nodes.some(n => n.attrs.id === 'appVersion' || n.classList.contains('ver')), false);
  const license = require('node:fs').readFileSync(require('node:path').join(__dirname, '../LICENSE'), 'utf8');
  assert.equal(f.get('appLicenseText').textContent.trim(), license.trim());
  for (const title of ['アプリ情報', 'About this app']) {
    assert.equal(f.nodes.find(n => n.dataset.i18n === 'buildInfo').textContent, title);
    assert.equal(f.get('footerVersion').textContent, 'v' + expected);
    assert.equal(f.get('buildVersion').textContent, expected);
    const utc = vm.runInContext('BUILD_MANIFEST.generatedAtUtc', f.context);
    assert.equal(f.get('builtAt').textContent, utc ? utc.slice(0, 16).replace('T', ' ') + ' UTC' : '—');
    await f.get('langBtn').click();
  }
});

// Keep the supplied artwork, favicon, and header in sync across shipped representations.
test('app icon preserves the supplied SVG and canonical header/favicon artwork', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const crypto = require('node:crypto');
  const icon = fs.readFileSync(path.join(__dirname, '../assets/favicon.svg'));
  assert.equal(crypto.createHash('sha256').update(icon.toString('utf8').replaceAll('#16624f', '#126551').replace(' ry="14.7625"', '')).digest('hex'), '180e966584bb5bb03727deca19d08e10ff60566f890b924900cf89cb78f29b2c');
  const html = require('./runtime-harness.cjs').html;
  const favicon = html.match(/<link\b[^>]*rel="icon"[^>]*href="([^"]+)"/)[1];
  const expectedUri = 'data:image/svg+xml;base64,' + icon.toString('base64');
  assert.equal(favicon, expectedUri);
  const header = html.match(/<div class="mark"[^>]*>\s*(<svg[\s\S]*?<\/svg>)/)[1];
  // HTML gives inline SVG its namespace; omit the standalone xmlns declaration.
  assert.equal(header, icon.toString('utf8').trim().replace(' xmlns="http://www.w3.org/2000/svg"', ''));
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length, 'Inline SVG IDs must not collide with page IDs');
  for (const match of header.matchAll(/href="#([^"]+)"/g)) {
    assert.ok(ids.includes(match[1]), `Missing inline SVG reference: ${match[1]}`);
  }
  assert.match(html, /\.mark svg\{width:100%;height:100%\}/);
});
