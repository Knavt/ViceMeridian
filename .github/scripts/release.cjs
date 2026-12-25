const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {createHash} = require('node:crypto');
const assert = require('node:assert/strict');

function versionFor(run) {
  assert(Number.isSafeInteger(run) && run > 0, 'Invalid workflow run number');
  // v2.1.0 was build 2. A rerun keeps both the release and build numbers.
  return {release: `2.${1 + Math.floor(run / 10000)}.${run % 10000}`, version: run + 2};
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
    const url = 'https://github.com/' + repo;
    const notes = [
      '**Windows x64** · Setup / Portable · [SHA-256](' + url + '/releases/download/' + tag + '/SHA256SUMS.txt)',
      'Run Setup or extract the entire Portable ZIP to a writable folder. Back up your profile first. Microsoft Edge WebView2 is required. The binaries are unsigned.',
      'ViceMeridian.exe is an update for an existing installation with the offline data folder. After replacing it, update the tracker scripts under Settings → Game connection.',
      'Отдельный ViceMeridian.exe подходит для обновления установленной карты с папкой data. Обновите скрипты через «Настройки → Подключение к игре».',
      'Перед обновлением закройте программу и сохраните копию профиля. Выберите Setup или распакуйте Portable в новую папку.',
      `[Commit ${sha.slice(0,8)}](${url}/commit/${sha}) · [Build and tests](${url}/actions/runs/${process.env.GITHUB_RUN_ID}) · [Инструкция](${url}/blob/${tag}/docs/start-ru.md)`
    ].join('\n\n');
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
module.exports = {versionFor, newerThan, prepare};
