import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const { RULES } = createRequire(import.meta.url)('../plugins/withDataBackup.js') as { RULES: Record<string, string> };
const { expo } = JSON.parse(readFileSync('app.json', 'utf8'));
const includes = (xml: string) => xml.match(/<include [^>]*>/g) ?? [];

describe('Android-Backup', () => {
  it('ist eingeschaltet', () => {
    expect(expo.android.allowBackup).toBe(true);
    expect(expo.plugins).toContain('./plugins/withDataBackup');
  });

  it('sichert nur den Ordner der Datenbank', () => {
    const all = Object.values(RULES).flatMap(includes);
    expect(all).toHaveLength(4);
    for (const rule of all) expect(rule).toContain('domain="file" path="SQLite/"');
  });

  it('nimmt auch beim Handywechsel nur die Datenbank mit', () => {
    const transfer = RULES['xml/data_extraction_rules.xml'].split('<device-transfer>')[1];
    expect(includes(transfer)).toHaveLength(1);
  });

  it('geht nur verschlüsselt in die Cloud', () => {
    expect(RULES['xml/data_extraction_rules.xml']).toContain('<cloud-backup disableIfNoEncryptionCapabilities="true">');
    const flags = includes(RULES['xml-v28/backup_rules.xml']).map((rule) => rule.match(/requireFlags="(.*?)"/)?.[1]);
    expect(flags).toEqual(['clientSideEncryption', 'deviceToDeviceTransfer']);
    expect(includes(RULES['xml/backup_rules.xml'])).toEqual([]);
  });
});
