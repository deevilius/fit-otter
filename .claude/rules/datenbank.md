---
paths:
  - "src/db/**"
---

# Datenbank

- Einträge in `MIGRATIONS`, die auf `main` stehen, nie ändern, umsortieren oder löschen. Schemaänderungen laufen über den Skill `db-migration`.
- Werte immer als Parameter übergeben, nie in SQL-Text einsetzen.
- Repositories nehmen `Db` als erstes Argument, damit die Tests sie mit `node:sqlite` im Speicher ausführen können. `expo-sqlite` wird nur in `client.ts` importiert.
- `seed` läuft bei jedem Start und darf Pläne und Logs nicht überschreiben.
