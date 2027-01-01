'use strict';
const {execFileSync} = require('node:child_process');

// Only files that supply the shipped app, not guides, screenshots or workflow edits.
function requireNewVersion(paths, before, after) {
  // A build-rule edit alone isn't a release. An edit to the shipped generator
  // together with a new distribution can also change runtime behavior.
  const rebuiltGenerator = paths.includes('video-contact-sheet.html') && paths.some(p =>
    ['build-standalone.ps1','scripts/expand-app-info.ps1','scripts/build-self-extract.ps1'].includes(p));
  if (!rebuiltGenerator && !paths.some(p => p.startsWith('src/') || p.startsWith('licenses/') ||
    ['app.config.json','dependencies.json','LICENSE','THIRD_PARTY_NOTICES.md'].includes(p))) return;
  function parts(v) {
    if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(v)) throw Error('Expected a numeric x.y.z app version.');
    return v.split('.').map(BigInt);
  }
  const a=parts(before), b=parts(after), index=b.findIndex((n,i)=>n!==a[i]);
  if(index<0 || b[index]<a[index]) throw Error('Shipped app inputs changed. Bump app.config.json above '+before+' and rebuild video-contact-sheet.html before merging.');
}
if (require.main === module) {
  const base=process.env.BASE_SHA;
  if (!/^[0-9a-f]{40}$/.test(base||'')) throw Error('Missing PR base SHA.');
  const git=(...args)=>execFileSync('git',args,{encoding:'utf8'});
  const files=git('diff','--name-only','--no-renames','-z',base,'HEAD').split('\0').filter(Boolean);
  requireNewVersion(files,JSON.parse(git('show',base+':app.config.json')).version,require('../app.config.json').version);
}
module.exports={requireNewVersion};
