import { C, R } from '../src/lib/theme.ts';

const REPO = 'https://github.com/deevilius/fitness-app';

const escape = (text) =>
  text.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

const list = (notes) =>
  notes
    .split(/^- /m)
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => `<li>${escape(entry)}</li>`)
    .join('\n        ');

/** Download-Seite für GitHub Pages. `date` ist JJJJ-MM-TT, `size` die Größe der APK in Byte. */
export function downloadPage({ version, date, notes, size }) {
  const day = date.split('-').reverse().join('.');
  const megabytes = Math.ceil(size / 1e6);
  return `<!doctype html>
<html lang="de">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="${C.ground}">
  <meta name="description" content="Offline-Trainings-App für Android zum Herunterladen">
  <title>Fitness für Android</title>
  <link rel="icon" href="icon.png">
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; background: ${C.ground}; color: ${C.ink}; font: 17px/1.5 system-ui, sans-serif; }
    main { max-width: 560px; margin: 0 auto; padding: 32px 16px 48px; }
    header { text-align: center; }
    header img { width: 112px; height: 112px; border-radius: ${R.surface}px; }
    h1 { margin: 12px 0 4px; font-size: 36px; line-height: 1.15; }
    h2 { margin: 0 0 12px; font-size: 21px; line-height: 1.25; }
    p { margin: 0 0 12px; }
    a { color: inherit; }
    a:focus-visible { outline: 3px solid ${C.highlight}; outline-offset: 3px; }
    .button { display: block; margin: 24px 0 8px; padding: 18px; border-radius: ${R.control}px; background: ${C.accent}; color: ${C.onAccent}; font-size: 20px; font-weight: 700; text-align: center; text-decoration: none; }
    .meta { text-align: center; }
    section { margin-top: 20px; padding: 20px; border-radius: ${R.surface}px; background: ${C.surface}; }
    ul, ol { margin: 0; padding-left: 22px; }
    li + li { margin-top: 8px; }
    footer { margin-top: 24px; text-align: center; }
  </style>
</head>
<body>
  <main>
    <header>
      <img src="icon.png" alt="">
      <h1>Fitness</h1>
      <p>Trainieren ohne Netz und ohne Konto. Deine Trainingsdaten bleiben auf dem Handy.</p>
    </header>
    <a class="button" href="fitness.apk" download="fitness-${escape(version)}.apk">APK herunterladen</a>
    <p class="meta">Version ${escape(version)} vom ${escape(day)}, ${megabytes} MB</p>
    <section>
      <h2>Installieren</h2>
      <ol>
        <li>APK auf dem Android-Handy herunterladen und öffnen.</li>
        <li>Fragt Android nach, erlaube dem Browser, Apps zu installieren.</li>
        <li>„Installieren“ antippen.</li>
      </ol>
      <p style="margin: 12px 0 0">Für ein Update installierst du die neue Version über die alte. Deinstalliere die App vorher nicht, sonst gehen deine Trainingsdaten verloren. Die App braucht ein Handy mit 64-Bit-ARM-Prozessor.</p>
    </section>
    <section>
      <h2>Neu in dieser Version</h2>
      <ul>
        ${list(notes)}
      </ul>
    </section>
    <footer><a href="${REPO}/releases">Ältere Versionen</a> · <a href="${REPO}">Quellcode</a></footer>
  </main>
</body>
</html>
`;
}
