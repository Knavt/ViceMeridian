const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {createHash} = require('node:crypto');
const assert = require('node:assert/strict');

function versionFor(run) {
  assert(Number.isSafeInteger(run) && run > 0, 'Invalid workflow run number');
  // The last 2.1 build was run 23. Keep the update code above every 2.2 preview.
  if (run <= 23) return {release: `2.1.${run}`, version: run + 2};
  if (run <= 42) return {release: `2.2.${run - 24}`, version: 22005 + run - 24};
  // Run 42 published 2.2.18. Re-running a job keeps the same release and code.
  const offset = run - 43;
  return {release: `3.${Math.floor(offset / 10000)}.${offset % 10000}`, version: 30000 + offset};
}

function prepare({release, version}) {
  const app = JSON.parse(fs.readFileSync('updates/app.json'));
  const tauri = JSON.parse(fs.readFileSync('src/desktop/tauri.conf.json'));
  assert.equal(tauri.version, app.release);
  for (const name of ['Cargo.toml', 'Cargo.lock']) {
    const file = 'src/desktop/' + name;
    const text = fs.readFileSync(file, 'utf8');
    const pattern = /^(name = "leonida-knavt"\r?\nversion = ")([^"]+)"/m;
    assert.equal(text.match(pattern)?.[2], app.release, file);
    fs.writeFileSync(file, text.replace(pattern, (_, prefix) => prefix + release + '"'));
  }
  fs.writeFileSync('src/desktop/tauri.conf.json', JSON.stringify({...tauri, version: release}, null, 2) + '\n');
  fs.writeFileSync('updates/app.json', JSON.stringify({...app, version, release, notes: 'Windows x64 · Setup & Portable'}) + '\n');
}

function gh(...args) {
  return execFileSync('gh', args, {encoding:'utf8', stdio:['ignore','pipe','inherit']}).trim();
}

function newerThan(tag, other) {
  if (!other) return true;
  const parts = value => {
    assert.match(value, /^v\d+\.\d+\.\d+$/);
    return value.slice(1).split('.').map(Number);
  };
  const a = parts(tag), b = parts(other);
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i];
  return false;
}

function releaseNotes(repo, tag, sha, runId) {
  const url = 'https://github.com/' + repo;
  const files = url + '/blob/' + tag;
  const download = url + '/releases/download/' + tag;
  const release = tag.slice(1);
  const prefix = download + '/ViceMeridian-' + release;

  // Publish exactly one Windows section. GitHub releases need absolute links
  // pinned to the release tag, even when the default branch moves on.
  const heading = release + ' · Windows x64\n';
  const section = fs.readFileSync(path.resolve(__dirname, '../../CHANGELOG.md'), 'utf8')
    .replaceAll('\r\n', '\n').split(/^## /m).find(s => s.startsWith(heading));
  const notes = section?.slice(heading.length).trim()
    .replace(/(!\[[^\]]*\]\()(docs\/gallery\/[^)\s]+)\)/g, (_, alt, image) =>
      alt + 'https://raw.githubusercontent.com/' + repo + '/' + sha + '/' + image + ')')
    .replace(/\]\(((?:docs|mod)\/[^)\s]+)\)/g, (_, file) => '](' + files + '/' + file + ')');
  const links = [];
  if (newerThan(tag, 'v2.2.8')) links.push('[Screenshots](' + files + '/docs/gallery/README.md)');
  if (newerThan(tag, 'v2.2.8') && newerThan('v2.2.13', tag)) {
    links.push('[Lava.top](https://app.lava.top/vicemeridian)', '[Hipolink](https://hipolink.net/vicemeridian)');
  }
  return [
    '**Windows x64** · [Setup](' + prefix + '-Setup.exe) · [Portable ZIP](' + prefix + '-Portable.zip) · [SHA-256](' + download + '/SHA256SUMS.txt)',
    notes ? '### What’s new in ' + release : '',
    notes || '[Changelog](' + files + '/CHANGELOG.md)',
    tag === 'v2.2.0' ? '![ViceMeridian · Map and search](https://raw.githubusercontent.com/' + repo + '/' + sha + '/docs/screens/atlas-22.jpg)' : '',
    links.join(' · '),
    '### Installation and updates',
    (newerThan(tag, 'v3.0.0') ? 'For future releases, use **Settings → General → Check updates**.\n\n' : '') +
      'For a fresh install, run Setup or extract the entire Portable ZIP to a writable folder. To update manually, back up your profile and close ViceMeridian. If you already have the `data` folder, replace just [ViceMeridian.exe](' + download + '/ViceMeridian.exe).',
    'Update the VISE scripts under **Settings → Game**. Microsoft Edge WebView2 is required. The binaries are unsigned.',
    '[First run](' + files + '/README.md#first-run) · [Russian guide](' + files + '/docs/start-ru.md) · [Commit ' + sha.slice(0,8) + '](' + url + '/commit/' + sha + ')' +
      (runId ? ' · [Build and tests](' + url + '/actions/runs/' + runId + ')' : '')
  ].filter(Boolean).join('\n\n');
}

function run(command) {
  const app = versionFor(Number(process.env.GITHUB_RUN_NUMBER));
  const tag = 'v' + app.release;
  const sha = process.env.GITHUB_SHA;
  const repo = process.env.GITHUB_REPOSITORY;
  assert.equal(gitHead(), sha, 'Expected the pushed commit');
  console.log(repo, tag, sha);
  if (command === 'prepare') return prepare(app);

  assert.equal(process.env.GH_REPO, repo);
  const names = [`ViceMeridian-${app.release}-Setup.exe`, `ViceMeridian-${app.release}-Portable.zip`, 'ViceMeridian.exe', 'SHA256SUMS.txt', 'app.json'];
  const view = () => JSON.parse(gh('release', 'view', tag, '--json', 'targetCommitish,isDraft,assets'));
  if (command === 'upload') {
    const dir = path.join('.build', 'releases', tag);
    const files = names.map(name => path.join(dir, name));
    const notes = releaseNotes(repo, tag, sha, process.env.GITHUB_RUN_ID);
    // Reuse only a draft belonging to this build. Never overwrite published files.
    const releases = JSON.parse(gh('release','list','--limit','100','--json','tagName'));
    if (!releases.some(r => r.tagName === tag)) {
      gh('release','create',tag,'--target',sha,'--draft','--title','ViceMeridian ' + app.release,'--notes',notes);
    }
    const draft = view();
    assert.equal(draft.targetCommitish, sha);
    if (!draft.isDraft) return;
    gh('release','upload',tag,'--clobber',...files);
    const verify = fs.mkdtempSync('.build/verify-');
    gh('release','download',tag,'--dir',verify);
    const hash = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
    names.forEach((name,i) => assert.equal(hash(path.join(verify,name)),hash(files[i]),name));
    console.log('Verified all uploaded files');
    return;
  }
  assert.equal(command, 'publish');
  const draft = view();
  assert.equal(draft.targetCommitish, sha);
  if (!draft.isDraft) return;
  assert.deepEqual(draft.assets.filter(a => a.size > 0 && a.state === 'uploaded').map(a => a.name).sort(), names.sort());
  const releases = JSON.parse(gh('release','list','--limit','100','--json','tagName,isLatest'));
  const latest = releases.find(r => r.isLatest)?.tagName;
  console.log(gh('release','edit',tag,'--draft=false','--latest=' + newerThan(tag,latest)));
}

function gitHead() {
  return execFileSync('git', ['rev-parse','HEAD'], {encoding:'utf8'}).trim();
}
if (require.main === module) run(process.argv[2]);
module.exports = {versionFor, newerThan, prepare, releaseNotes};
