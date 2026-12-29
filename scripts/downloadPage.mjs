import { C, R } from '../src/lib/theme.ts';

const REPO = 'https://github.com/deevilius/fitaroo';

const escape = (text) =>
  text.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

const list = (notes) =>
  notes
    .split(/^- /m)
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => `<li>${escape(entry)}</li>`)
    .join('\n        ');

/** Bilder aus der App, sie liegen in assets/web. */
const SHOTS = [
  ['start', 'Startseite mit Training, Weltreise, Fortschritt, Ernährung, Profil und Einstellungen', 'Alles auf einen Blick'],
  ['uebung', 'Eine Figur zeigt die Übung „Arme heben in Bauchlage“, darunter drei Schritte', 'So geht die Übung'],
  ['satz', 'Ein Satz mit großen Tasten für die Wiederholungen', 'Immer nur eine Übung'],
  ['reise', 'Postkarte von Taro, dem Känguru, aus Bali', 'Taro reist mit'],
];

const FEATURES = [
  ['Für den Anfang gemacht', 'Vier kurze Fragen, und dein Plan steht: im Studio, zu Hause oder beides, auch ganz ohne Geräte. Vorwissen brauchst du nicht.'],
  ['Übungen verstehen', 'Eine bewegte Figur macht 30 Übungen vor, dazu drei Schritte und der häufigste Fehler. Ist eine Übung zu leicht oder zu schwer, wechselst du die Stufe.'],
  ['Passt zu deinem Tag', 'Kürzer, leichter, woanders oder etwas zwickt? Ein Tipp genügt. An schlechten Tagen reichen fünf Minuten.'],
  ['Ein Ziel für die Woche', 'Du legst fest, an wie vielen Tagen du dich bewegst. Welche das sind, ist egal, und auch ein Spaziergang zählt.'],
  ['Taros Weltreise', 'Mit jedem Trainingstag kommt Taro, das Känguru, eine Etappe weiter. Er schickt dir Postkarten und wartet, wenn du Pause machst.'],
  ['Fortschritt und Ernährung', 'Dein Verlauf entsteht von selbst. Dazu gibt es grobe Richtwerte für Kalorien und Eiweiß, nur für Erwachsene.'],
];

/** Webseite für GitHub Pages. `date` ist JJJJ-MM-TT, `size` die Größe der APK in Byte. */
export function downloadPage({ version, date, notes, size }) {
  const day = date.split('-').reverse().join('.');
  const megabytes = Math.ceil(size / 1e6);
  return `<!doctype html>
<html lang="de">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="${C.ground}">
  <meta name="description" content="Fitaroo ist eine kostenlose Trainings-App für Android, die ohne Netz und ohne Konto funktioniert. Ein Freizeitprojekt mit offenem Quellcode.">
  <title>Fitaroo für Android</title>
  <link rel="icon" href="icon.png">
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; background: ${C.ground}; color: ${C.ink}; font: 17px/1.5 system-ui, sans-serif; }
    main { max-width: 880px; margin: 0 auto; padding: 32px 16px 48px; }
    header { text-align: center; }
    header img { width: 112px; height: 112px; border-radius: ${R.surface}px; }
    h1 { margin: 12px 0 4px; font-size: 36px; line-height: 1.15; }
    .claim { font-size: 20px; font-weight: 700; }
    h2 { margin: 0 0 12px; font-size: 21px; line-height: 1.25; }
    p { margin: 0 0 12px; }
    a { color: inherit; }
    a:focus-visible { outline: 3px solid ${C.highlight}; outline-offset: 3px; }
    .button { display: block; max-width: 420px; margin: 24px auto 8px; padding: 18px; border-radius: ${R.control}px; background: ${C.accent}; color: ${C.onAccent}; font-size: 20px; font-weight: 700; text-align: center; text-decoration: none; }
    .meta { text-align: center; }
    section { margin-top: 20px; padding: 20px; border-radius: ${R.surface}px; background: ${C.surface}; }
    ul, ol { margin: 0; padding-left: 22px; }
    li + li { margin-top: 8px; }
    h3 { margin: 0 0 4px; font-size: 18px; line-height: 1.3; }
    header p { max-width: 560px; margin-left: auto; margin-right: auto; }
    section > :last-child { margin-bottom: 0; }
    .shots { display: flex; gap: 16px; margin: 32px -16px 0; padding: 0 16px 8px; overflow-x: auto; scroll-snap-type: x proximity; scroll-padding: 16px; }
    .shots:focus-visible { outline: 3px solid ${C.highlight}; outline-offset: -3px; }
    figure { flex: 1 0 190px; margin: 0; scroll-snap-align: start; }
    figure img { display: block; width: 100%; height: auto; border: 5px solid ${C.ink}; border-radius: ${R.surface}px; }
    figcaption { margin-top: 8px; font-weight: 700; text-align: center; }
    .features { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr)); gap: 20px 32px; }
    .features p { margin: 0; }
    footer { margin-top: 24px; text-align: center; }
  </style>
</head>
<body>
  <main>
    <header>
      <img src="icon.png" alt="">
      <h1>Fitaroo</h1>
      <p class="claim">Training, das Sprünge macht.</p>
      <p>Die Trainings-App, die ohne Netz und ohne Konto funktioniert. Kostenlos und ohne Werbung. Deine Trainingsdaten bleiben auf dem Handy und in deinem verschlüsselten Google-Backup.</p>
    </header>
    <a class="button" href="fitaroo.apk" download="fitaroo-${escape(version)}.apk">Für Android herunterladen</a>
    <p class="meta">Version ${escape(version)} vom ${escape(day)}, ${megabytes} MB</p>
    <div class="shots" role="group" aria-label="Bilder aus der App" tabindex="0">
      ${SHOTS.map(([file, alt, caption]) => `<figure><img src="bilder/${file}.webp" width="824" height="1720" alt="${alt}"><figcaption>${caption}</figcaption></figure>`).join('\n      ')}
    </div>
    <section>
      <h2>Das kann Fitaroo</h2>
      <div class="features">
        ${FEATURES.map(([title, text]) => `<div><h3>${title}</h3><p>${text}</p></div>`).join('\n        ')}
      </div>
    </section>
    <section>
      <h2>Ein Freizeitprojekt mit offenem Quellcode</h2>
      <p>Fitaroo entsteht in der Freizeit, ohne Firma dahinter. Die App ist noch jung: Es kann Fehler geben, und nicht alles wird sofort behoben.</p>
      <p>Das Projekt ist aktuell Open Source. Den <a href="${REPO}">Quellcode auf GitHub</a> kannst du ansehen und unter der <a href="${REPO}/blob/main/LICENSE">MIT-Lizenz</a> verwenden. Fehler und Wünsche kannst du dort <a href="${REPO}/issues">als Issue melden</a>.</p>
      <p>Code, Texte und Figuren entstehen mit viel Hilfe von KI.</p>
    </section>
    <section>
      <h2>Das brauchst du</h2>
      <ul>
        <li>Ein Android-Handy ab Android 7 mit 64-Bit-ARM-Prozessor, das haben fast alle Handys der letzten Jahre</li>
        <li>Die App gibt es bisher nur auf Deutsch und nur hier, nicht im Play Store und nicht fürs iPhone</li>
      </ul>
    </section>
    <section>
      <h2>Installieren</h2>
      <ol>
        <li>Die App (APK-Datei) auf dem Android-Handy herunterladen und öffnen.</li>
        <li>Fragt Android nach, erlaube dem Browser, Apps zu installieren.</li>
        <li>„Installieren“ antippen.</li>
      </ol>
      <p style="margin: 12px 0 0">Gibt es eine neue Version, zeigt Fitaroo sie auf der Startseite an, und du installierst sie direkt aus der App. Kennt deine Version das noch nicht, lade die neue hier und installiere sie über die alte. Deinstalliere die App vorher nicht, sonst können Trainingsdaten verloren gehen.</p>
      <p style="margin: 12px 0 0">Für die Suche nach Updates fragt die App höchstens einmal am Tag von selbst bei GitHub nach. Trainingsdaten sendet sie dabei nicht, und du kannst die Suche in den Einstellungen ausschalten.</p>
      <p style="margin: 12px 0 0">Fitaroo hieß früher „Fitness“. Eine alte App bleibt daneben installiert, ihre Trainingsdaten übernimmt Fitaroo nicht.</p>
    </section>
    <section>
      <h2>Trainingsdaten sichern</h2>
      <p>Schalte in den Android-Einstellungen das Google-Backup und eine Displaysperre ein. Ab Android 9 sichert das Handy deine Trainingsdaten dann etwa einmal am Tag, wenn es im WLAN ist und gerade nicht benutzt wird.</p>
      <p>Nach versehentlichem Löschen installierst du die App neu, Android kann die Daten dabei zurückholen. Auf einem neuen Handy stellst du beim Einrichten zuerst dein Google-Backup wieder her und installierst dann die App. Die letzten Trainings vor dem Löschen können fehlen.</p>
      <p style="margin: 0">Hattest du Fitaroo schon einmal und wirst nach dem Installieren begrüßt wie beim ersten Mal? Dann lösche die App gleich wieder, sonst kann die nächste Sicherung deine alten Daten ersetzen. Prüfe, ob das richtige Google-Konto angemeldet ist, und installiere die neueste Version noch einmal.</p>
    </section>
    <section>
      <h2>Neu in dieser Version</h2>
      <ul>
        ${list(notes)}
      </ul>
    </section>
    <section>
      <h2>Hör auf deinen Körper</h2>
      <p>Pläne, Vorschläge und Richtwerte sind grobe Orientierung und ersetzen keine ärztliche oder fachliche Beratung. Bei Schmerzen, Krankheit oder Schwangerschaft frag vor dem Training in deiner Arztpraxis nach.</p>
    </section>
    <footer><a href="${REPO}/releases">Alle Versionen</a> · <a href="${REPO}">Quellcode</a></footer>
  </main>
</body>
</html>
`;
}
