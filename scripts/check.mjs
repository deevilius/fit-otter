// Typprüfung, Lint und Tests gleichzeitig. Läuft vor jedem Commit und in GitHub Actions.
import { spawn } from 'node:child_process';

const CHECKS = {
  Typen: ['node_modules/typescript/bin/tsc', '--noEmit'],
  Lint: ['node_modules/eslint/bin/eslint.js', '.', '--max-warnings', '0'],
  Tests: ['node_modules/vitest/vitest.mjs', 'run'],
};

const run = ([name, args]) =>
  new Promise((resolve) => {
    let output = '';
    const child = spawn(process.execPath, args);
    child.stdout.on('data', (d) => (output += d));
    child.stderr.on('data', (d) => (output += d));
    child.on('error', (e) => resolve({ name, ok: false, output: String(e) }));
    child.on('close', (code) => resolve({ name, ok: code === 0, output }));
  });

const results = await Promise.all(Object.entries(CHECKS).map(run));
for (const { name, ok, output } of results) {
  console.log(`${ok ? 'ok    ' : 'FEHLER'} ${name}`);
  if (!ok) console.log(output);
}
process.exit(results.every((r) => r.ok) ? 0 : 1);
