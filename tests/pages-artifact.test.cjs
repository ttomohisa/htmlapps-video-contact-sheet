'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { gzipSync } = require('node:zlib');
const { createHash } = require('node:crypto');
const { verifyPagesArtifact } = require('../scripts/check-pages-artifact.cjs');

const repo = 'https://github.com/example/example', revision = 'a'.repeat(40), version = '1.1.4';
const source = 'ffmpeg-wasm-sources-v1.10.10.tar.gz';
const sha = v => createHash('sha256').update(v).digest('hex');
function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'contact-pages-'));
  t.after(() => fs.rmSync(dir, {recursive:true, force:true}));
  function body(rev) {
    const url = repo + (rev ? '/tree/' + rev : '');
    return '<div data-revision="' + rev + '" data-variant=""></div>' +
      '<a data-bk-source href="' + url + '" rel="noopener noreferrer" target="_blank">' + url + '</a>';
  }
  const canonical = body('');
  const html = body(revision);
  const wrapper = '<script id="self-extract-payload" type="application/octet-stream">' +
    gzipSync(html).toString('base64') + '</script>';
  const archive = 'fixture source';
  function write(name, value) { fs.writeFileSync(path.join(dir, name), value); }
  write('index.html', html); write('index.self-extract.html', wrapper); write(source, archive);write('.nojekyll', '');
  write('dependency-manifest.json', JSON.stringify({app:{version}, publication:{revision,canonicalSha256:sha(canonical),htmlSha256:sha(html)},dependencies:[
    {id:'ffmpeg-wasm-builder',source:'github-release',version:'1.10.10',sourceAsset:source,sourceSha256:sha(archive)}
  ]}));
  write('self-extract-manifest.json', JSON.stringify({source:{path:'index.html',bytes:Buffer.byteLength(html),sha256:sha(html)},output:{path:'index.self-extract.html',bytes:Buffer.byteLength(wrapper),sha256:sha(wrapper)}}));
  return {dir, run:()=>verifyPagesArtifact(dir,{canonical,revision,version,repo}),write};
}
test('accept only a flat named artifact with the matching HTMLs and source', t => {
  const f=fixture(t);f.run();
  fs.mkdirSync(path.join(f.dir,'dist'));
  assert.throws(f.run, /flat site-root/);
});
test('wrong downloaded directory fails instead of falsely succeeding', t => {
  const f=fixture(t);
  const nested=path.join(f.dir,'dist');
  fs.mkdirSync(nested);
  for(const name of fs.readdirSync(f.dir)) if(name!=='dist') fs.renameSync(path.join(f.dir,name),path.join(nested,name));
  assert.throws(f.run,/dependency-manifest/);
});
test('missing hidden file, source or incorrect normal/compact bytes each fail', async t => {
  for(const name of ['.nojekyll',source,'index.html','index.self-extract.html']) await t.test(name, st=>{
    const f=fixture(st);fs.unlinkSync(path.join(f.dir,name));assert.throws(f.run,/flat site-root/);
  });
  for(const name of [source,'index.html','index.self-extract.html']) await t.test('changed '+name, st=>{
    const f=fixture(st);f.write(name,'unexpected bytes');assert.throws(f.run);
  });
});
