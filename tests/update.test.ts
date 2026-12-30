import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { updateInfo } from '../scripts/changelog.mjs';
import { apkUrl, isOldModel, newerUpdate, noteEntries, parseUpdate, shouldCheck, showHint, type AppUpdate } from '../src/lib/update';

const update: AppUpdate = { version: '0.4.0', versionCode: 8, date: '2027-01-02', size: 159_000_000, sha256: 'a'.repeat(64), notes: '- Neu\n- Zwei - drei' };

describe('Update der App', () => {
  it('versteht, was das Release schreibt', () => {
    const app = { expo: { version: '0.4.0', android: { versionCode: 8 } } };
    const { date, size, sha256, notes } = update;
    expect(parseUpdate(JSON.stringify(updateInfo(app, { date, size, sha256, notes })))).toEqual(update);
  });

  it('lehnt unerwartete Angaben ab', () => {
    const broken: object[] = [
      { version: '../0.4.0' }, { version: '0.4.0\n' }, { version: 4 }, { versionCode: '8' }, { versionCode: 0 }, { versionCode: 8.5 },
      { size: -1 }, { size: null }, { sha256: 'A'.repeat(64) }, { sha256: 'a' }, { date: 'heute' }, { notes: undefined },
    ];
    for (const patch of broken) expect(parseUpdate(JSON.stringify({ ...update, ...patch })), JSON.stringify(patch)).toBeNull();
    for (const text of ['', '<html>', 'null', '[]', '"x"']) expect(parseUpdate(text)).toBeNull();
  });

  it('gilt nur mit höherem versionCode', () => {
    expect(newerUpdate(update, 7)).toBe(update);
    expect(newerUpdate(update, 8)).toBeNull();
    expect(newerUpdate(update, 9)).toBeNull();
    expect(newerUpdate(null, 7)).toBeNull();
  });

  it('wird einmal am Tag gesucht und nur, wenn eingeschaltet', () => {
    expect(shouldCheck(true, null, '2027-01-02')).toBe(true);
    expect(shouldCheck(true, '2027-01-01', '2027-01-02')).toBe(true);
    expect(shouldCheck(true, '2027-01-02', '2027-01-02')).toBe(false);
    expect(shouldCheck(false, null, '2027-01-02')).toBe(false);
  });

  it('meldet sich nach „Später“ erst mit der nächsten Version wieder', () => {
    expect(showHint(update, true, null)).toBe(true);
    expect(showHint(update, true, 7)).toBe(true);
    expect(showHint(update, true, 8)).toBe(false);
    expect(showHint(update, false, null)).toBe(false);
  });

  it('lädt die APK aus dem Release der Version', () => {
    expect(apkUrl('0.3.0')).toBe('https://github.com/deevilius/fitaroo/releases/download/v0.3.0/fitaroo-0.3.0.apk');
  });

  it('teilt die Neuerungen in Einträge', () => {
    expect(noteEntries(update.notes)).toEqual(['Neu', 'Zwei - drei']);
  });

  it('darf Android um die Installation bitten', () => {
    const { expo } = JSON.parse(readFileSync('app.json', 'utf8'));
    expect(expo.android.permissions).toContain('android.permission.REQUEST_INSTALL_PACKAGES');
    // Ohne diese Erlaubnis stürzt `Vibration.vibrate` am Ende der Pause ab.
    expect(expo.android.permissions).toContain('android.permission.VIBRATE');
  });
});

it('erkennt nur das alte Sprachmodell und seine Reste', () => {
  expect(['Qwen3-1.7B-Q4_K_M.gguf', 'Qwen3-1.7B-Q4_K_M.gguf.1766950000000.part'].map(isOldModel)).toEqual([true, true]);
  expect(['SQLite', 'fitness.db', 'Qwen3-1.7B-Q4_K_M.gguf.txt', 'anderes.gguf'].map(isOldModel)).toEqual([false, false, false, false]);
});
