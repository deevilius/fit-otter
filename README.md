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
