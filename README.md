# Fitness

Offline-Trainings-App für Android (später iOS): Expo, TypeScript, SQLite, Zustand.

```
npm install
npm start          # Entwicklungsserver
npm run web        # Vorschau im Browser
npm test           # Datenbank- und Formatierungstests
npm run typecheck
```

- `src/app`: Routen (Expo Router), verweisen nur auf `src/screens`
- `src/db`: Schema mit Migrationen, Übungskatalog, Repositories
- `src/store`: Zustand-Store

Neue Tabellen oder Spalten kommen als weiterer Eintrag in `MIGRATIONS` (`src/db/schema.ts`), damit vorhandene Trainingsdaten erhalten bleiben.

## Design

Die Oberfläche wird in Subframe entworfen: https://app.subframe.com/d42452ec0cb2 (Canvas „App (Stil A)“ und Seite „Heute A“). Farben, Schriften und Radien stehen in `src/lib/theme.ts`.
