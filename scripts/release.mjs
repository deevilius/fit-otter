// Aufgerufen von "npm version" (pre, version) und vom Release-Workflow (tag, notes).
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { bumpApp, notesFor, releaseChangelog, unreleased } from './changelog.mjs';

const read = (file) => readFileSync(file, 'utf8');
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const fail = (message) => {
  console.error(message);
  process.exit(1);
};

const [command, argument] = process.argv.slice(2);
const packageVersion = JSON.parse(read('package.json')).version;
const app = JSON.parse(read('app.json'));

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
  const notes = notesFor(read('CHANGELOG.md'), app.expo.version);
  if (!notes) fail(`CHANGELOG.md hat keinen Abschnitt für ${app.expo.version}.`);
  console.log(notes);
} else {
  fail('Aufruf: node scripts/release.mjs pre | version | tag <tag> | notes');
}
