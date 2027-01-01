const test=require('node:test'),assert=require('node:assert/strict');
const {requireNewVersion}=require('../scripts/check-release-version.cjs');
test('app content requires an actual numeric increase; patch, minor and major releases pass',()=>{
  for(const path of ['src/index.template.html','dependencies.json','src/app-info.json']){
    for(const next of ['1.1.1','1.0.99','0.20.0']) assert.throws(()=>requireNewVersion([path],'1.1.1',next),/Bump/);
    for(const next of ['1.1.10','1.2.0','2.0.0']) assert.doesNotThrow(()=>requireNewVersion([path],'1.1.9',next));
  }
});
test('documentation, screenshots, tests, build tooling and deployment workflow changes need not publish a new app',()=>{
  requireNewVersion(['README.md','docs/usage.md','assets/screenshot.png','tests/foo.test.cjs','scripts/check-repository.ps1','.github/workflows/deploy-pages.yml'],'1.1.1','1.1.1');
});

test('an updated shipped generator and regenerated app require a bump, but standalone build-tool maintenance does not',()=>{
  assert.throws(()=>requireNewVersion(['scripts/expand-app-info.ps1','video-contact-sheet.html'],'1.1.2','1.1.2'),/Bump/);
  requireNewVersion(['scripts/expand-app-info.ps1'],'1.1.2','1.1.2');
});

test('unfiltered PR validation checks the committed distribution before upload, including fork and HTML-only PRs',()=>{
  const yaml=require('node:fs').readFileSync(require('node:path').join(__dirname,'../.github/workflows/validate.yml'),'utf8');
  assert.match(yaml,/  pull_request:\s*\n  workflow_dispatch:/);
  assert.match(yaml,/name: Verify the committed distribution\n *shell: pwsh\n *run: .*build-standalone\.ps1 -VerifyDistribution/);
  assert.match(yaml,/name: Smoke-test a separate Windows PowerShell build[\s\S]*?-OutputPath.*RUNNER_TEMP/);
});
