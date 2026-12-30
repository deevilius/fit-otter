// Erzeugt die Tondateien der Stimme und `src/voice/clips.ts`. Aufruf: siehe „Stimme und Erinnerungen“ in docs/entwicklung.md.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { runnerImport } from 'vite';

const [model, ...flags] = process.argv.slice(2);
if (!model) {
  console.error('Aufruf: node scripts/voice/generate.mjs <Modell.onnx> [--all]');
  process.exit(1);
}
const FOLDER = 'assets/voice';
const { module: { PIECES, fileOf } } = await runnerImport('./scripts/voice/pieces.ts');
const clips = PIECES.map((text) => ({ text, file: `${FOLDER}/${fileOf(text)}.mp3` }));
if (new Set(clips.map((c) => c.file)).size < clips.length) throw new Error('Zwei Ansagen hätten denselben Dateinamen.');

mkdirSync(FOLDER, { recursive: true });
const missing = clips.filter((c) => flags.includes('--all') || !existsSync(c.file));
if (missing.length > 0) {
  const { status, error } = spawnSync(process.env.PYTHON ?? 'python', ['scripts/voice/speak.py', model],
    { input: JSON.stringify(missing), stdio: ['pipe', 'inherit', 'inherit'], env: { ...process.env, PYTHONUTF8: '1' } });
  if (error || status !== 0) throw error ?? new Error('Piper ist fehlgeschlagen.');
}
const wanted = new Set(clips.map((c) => c.file));
for (const name of readdirSync(FOLDER)) if (!wanted.has(`${FOLDER}/${name}`)) rmSync(join(FOLDER, name));

writeFileSync('src/voice/clips.ts', `// Erzeugt von scripts/voice/generate.mjs, nicht von Hand ändern.
export const CLIPS: Record<string, number> = {
${clips.map((c) => `  ${JSON.stringify(c.text)}: require('../../${c.file}'),`).join('\n')}
};
`);
console.log(`${clips.length} Ansagen, davon ${missing.length} neu erzeugt.`);
