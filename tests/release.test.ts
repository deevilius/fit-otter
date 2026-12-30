import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bumpApp, dateFor, notesFor, releaseChangelog, unreleased } from '../scripts/changelog.mjs';
import { downloadPage } from '../scripts/downloadPage.mjs';

const json = (file: string) => JSON.parse(readFileSync(file, 'utf8'));
const changelog = '# Änderungen\n\n## Unveröffentlicht\n\n- Neu $& B\n\n## 1.1.0 (2026-12-01)\n\n- Alt A\n';

describe('Release', () => {
  it('hält app.json, package.json und package-lock.json auf derselben Version', () => {
    const { version } = json('app.json').expo;
    expect(json('package.json').version).toBe(version);
    expect(json('package-lock.json').version).toBe(version);
  });

  it('verschiebt offene Einträge in die neue Version', () => {
    const next = releaseChangelog(changelog, '1.2.0', '2026-12-28');
    expect(unreleased(next)).toBe('');
    expect(notesFor(next, '1.2.0')).toBe('- Neu $& B');
    expect(notesFor(next, '1.1.0')).toBe('- Alt A');
    expect(notesFor(next, '9.9.9')).toBeNull();
    expect(() => releaseChangelog(next, '1.3.0', '2026-12-29')).toThrow();
  });

  it('findet das Datum einer Version', () => {
    expect(dateFor(changelog, '1.1.0')).toBe('2026-12-01');
    expect(dateFor(changelog, '9.9.9')).toBeNull();
  });

  it('baut die Download-Seite', () => {
    const page = downloadPage({ version: '1.2.0', date: '2026-12-28', notes: '- Neu <b> & $&\n- Zwei - drei', size: 61_200_000 });
    expect(page).toContain('href="fitaroo.apk" download="fitaroo-1.2.0.apk"');
    expect(page).toContain('Version 1.2.0 vom 28.12.2026, 62 MB');
    expect(page).toContain('<li>Neu &lt;b&gt; &amp; $&amp;</li>');
    expect(page).toContain('<li>Zwei - drei</li>');
    const images = [...page.matchAll(/src="bilder\/([^"]+)"/g)].map(([, file]) => file);
    expect(images).toHaveLength(3);
    for (const file of images) expect(existsSync(`assets/web/${file}`)).toBe(true);
  });

  it('erhöht den versionCode und behält den Rest', () => {
    const app = { expo: { name: 'Fitaroo', version: '1.1.0', android: { package: 'x', versionCode: 2 } } };
    expect(bumpApp(app, '1.2.0')).toEqual({
      expo: { name: 'Fitaroo', version: '1.2.0', android: { package: 'x', versionCode: 3 } },
    });
  });
});
