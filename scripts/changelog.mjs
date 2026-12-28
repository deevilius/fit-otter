const HEADING = '## Unveröffentlicht';

function section(changelog, start) {
  const from = changelog.indexOf(start);
  if (from < 0) return null;
  const body = changelog.indexOf('\n', from) + 1;
  if (body === 0) return '';
  const next = changelog.indexOf('\n## ', body - 1);
  return changelog.slice(body, next < 0 ? undefined : next).trim();
}

/** Noch nicht veröffentlichte Einträge, '' wenn es keine gibt. */
export const unreleased = (changelog) => section(changelog, HEADING) ?? '';

/** Einträge einer Version, null wenn die Version fehlt. */
export const notesFor = (changelog, version) => section(changelog, `## ${version} (`);

/** Macht aus den unveröffentlichten Einträgen den Abschnitt der neuen Version. */
export function releaseChangelog(changelog, version, date) {
  if (!unreleased(changelog)) throw new Error('CHANGELOG.md hat keine Einträge unter "Unveröffentlicht".');
  return changelog.replace(HEADING, () => `${HEADING}\n\n## ${version} (${date})`);
}

/** Versionsname und Android-versionCode in app.json. Android installiert Updates nur mit höherem versionCode. */
export function bumpApp(app, version) {
  const { expo } = app;
  return { ...app, expo: { ...expo, version, android: { ...expo.android, versionCode: expo.android.versionCode + 1 } } };
}
