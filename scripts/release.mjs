// Aufgerufen von "npm version" (pre, version) und vom Release-Workflow (tag, notes, page).
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, cpSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { bumpApp, dateFor, notesFor, releaseChangelog, unreleased, updateInfo } from './changelog.mjs';

const read = (file) => readFileSync(file, 'utf8');
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const fail = (message) => {
  console.error(message);
  process.exit(1);
};

const [command, argument, target] = process.argv.slice(2);
const packageVersion = JSON.parse(read('package.json')).version;
const app = JSON.parse(read('app.json'));

function currentNotes() {
  const notes = notesFor(read('CHANGELOG.md'), app.expo.version);
  if (!notes) fail(`CHANGELOG.md hat keinen Abschnitt für ${app.expo.version}.`);
  return notes;
}

if (command === 'pre') {
  if (git('branch', '--show-current') !== 'main') fail('Releases entstehen nur auf main.');
  if (!unreleased(read('CHANGELOG.md'))) fail('CHANGELOG.md hat keine Einträge unter "Unveröffentlicht".');
} else if (command === 'version') {
  const date = new Intl.DateTimeFormat('sv-SE').format(new Date());
  const changelog = releaseChangelog(read('CHANGELOG.md'), packageVersion, date);
  writeFileSync('app.json', `${JSON.stringify(bumpApp(app, packageVersion), null, 2)}\n`);
  writeFileSync('CHANGELOG.md', changelog);
  git('add', 'app.json', 'CHANGELOG.md');
} else if (command === 'tag') {
  if (argument !== `v${app.expo.version}` || packageVersion !== app.expo.version) {
    fail(`Tag ${argument}, app.json ${app.expo.version} und package.json ${packageVersion} passen nicht zusammen.`);
  }
} else if (command === 'notes') {
  console.log(currentNotes());
} else if (command === 'page' && argument && target) {
  // Erst hier geladen: Die Seite importiert TypeScript, das ältere Node-Versionen nicht lesen.
  const { downloadPage } = await import('./downloadPage.mjs');
  const { version } = app.expo;
  const date = dateFor(read('CHANGELOG.md'), version);
  const notes = currentNotes();
  const { size } = statSync(argument);
  const sha256 = createHash('sha256').update(readFileSync(argument)).digest('hex');
  const page = downloadPage({ version, date, notes, size });
  mkdirSync(target, { recursive: true });
  writeFileSync(join(target, 'index.html'), page);
  writeFileSync(join(target, 'update.json'), `${JSON.stringify(updateInfo(app, { date, size, sha256, notes }), null, 2)}\n`);
  copyFileSync(argument, join(target, 'fitaroo.apk'));
  copyFileSync('assets/icon.png', join(target, 'icon.png'));
  cpSync('assets/web', join(target, 'bilder'), { recursive: true });
} else {
  fail('Aufruf: node scripts/release.mjs pre | version | tag <tag> | notes | page <apk> <zielordner>');
}
