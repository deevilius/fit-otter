# Fit Otter

Offline-Trainings-App für Android (später iOS): Expo, TypeScript, SQLite, Zustand.

Die App zum Herunterladen gibt es ab dem ersten Release auf https://deevilius.github.io/fit-otter/.

## Lokal starten

Voraussetzung: Node.js 22 oder neuer.

```
npm install
npm start
```

Danach im Terminal:

- `w` öffnet die App im Browser. Am besten in den Entwicklertools die Handyansicht einschalten.
- QR-Code mit Expo Go auf dem Handy scannen. Handy und Rechner müssen im selben WLAN sein.

`npm run android` baut die App nativ für Emulator oder Handy per USB und braucht Android Studio mit SDK und JDK 17.

`npm run check` prüft Typen, Lint und Tests. Arbeitsablauf, Agenten und Releases stehen in [docs/entwicklung.md](docs/entwicklung.md).

- `src/app`: Routen (Expo Router), verweisen nur auf `src/screens`
- `src/db`: Schema mit Migrationen, Übungskatalog, Repositories
- `src/store`: Zustand-Store

Neue Tabellen oder Spalten kommen als weiterer Eintrag in `MIGRATIONS` (`src/db/schema.ts`), damit vorhandene Trainingsdaten erhalten bleiben.

## Design

Die Oberfläche entsteht direkt im Code. Farben, Schriften und Radien stehen in `src/lib/theme.ts`.
