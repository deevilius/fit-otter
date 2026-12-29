---
name: release
description: Veröffentlicht eine neue Version der App Fit Otter über GitHub. Nur verwenden, wenn Deevi ausdrücklich ein Release verlangt.
argument-hint: "[patch | minor | major | x.y.z]"
---

# Release

Gewünschte Stufe oder genaue Nummer: $ARGUMENTS

Ohne Angabe: `patch` nur für Fehlerbehebungen, `minor` für neue oder geänderte Funktionen, vor 1.0 auch für große Umbauten. `major` nur auf Ansage. Für 1.0.0 gehst du vorher mit Deevi die Bedingungen unter „Versionen“ in `docs/entwicklung.md` durch.

Der `versionCode` steigt bei jedem Release um eins. Setze ihn nie zurück, sonst installiert Android das Update nicht.

1. Prüfe: Remote `origin` vorhanden, Branch `main`, keine offenen Änderungen, `git pull --ff-only` läuft durch, der letzte CI-Lauf auf `main` ist grün (`gh run list --workflow ci.yml --branch main --limit 1`). Fehlt etwas, hör auf und sag, was fehlt.
2. Lies „Unveröffentlicht“ in `CHANGELOG.md` gegen `git log` seit dem letzten Tag. Fehlende Einträge ergänzt und committest du zuerst.
3. Prüfe mit `gh secret list`, ob `ANDROID_KEYSTORE_BASE64` und `ANDROID_KEYSTORE_PASSWORD` hinterlegt sind. Fehlt eines, hör auf und verweise auf „Signaturschlüssel einmalig anlegen“ in `docs/entwicklung.md`. Ohne den Schlüssel bricht der Workflow ab.
4. `npm version <stufe oder nummer> -m "Release %s"` prüft alles, setzt Version und versionCode, schließt den Changelog-Abschnitt ab, committet und legt den Tag an.
5. `git push --follow-tags` startet die Veröffentlichung. Ab hier ist die Version samt APK öffentlich im Internet.
6. Verfolge den Lauf mit `gh run watch` und prüfe danach https://deevilius.github.io/fit-otter/: Die Seite zeigt die neue Version, und `fit-otter.apk` ist so groß wie die APK im GitHub-Release. Der Cache kann bis zu zehn Minuten die alte Seite zeigen. Melde den Link zur Seite und den aus `gh release view`.

Schlägt der Lauf fehl, ohne dass der Code schuld ist (fehlender Schlüssel, Störung bei GitHub), behebe die Ursache und starte ihn mit `gh run rerun <id> --failed` neu. Liegt es am Code, behebe den Fehler auf `main`, trag ihn unter „Unveröffentlicht“ ein und veröffentliche eine neue Patch-Version. Verschiebe oder lösche keinen gepushten Tag.
