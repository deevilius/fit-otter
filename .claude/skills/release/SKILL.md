---
name: release
description: Veröffentlicht eine neue Version der Fitness-App über GitHub. Nur verwenden, wenn Deevi ausdrücklich ein Release verlangt.
argument-hint: "[patch | minor | major]"
---

# Release

Gewünschte Stufe: $ARGUMENTS

Ohne Angabe: `patch` nur für Fehlerbehebungen, `minor` für neue Funktionen. `major` nur auf Ansage.

1. Prüfe: Remote `origin` vorhanden, Branch `main`, keine offenen Änderungen, `git pull --ff-only` läuft durch, der letzte CI-Lauf auf `main` ist grün (`gh run list --workflow ci.yml --branch main --limit 1`). Fehlt etwas, hör auf und sag, was fehlt.
2. Lies „Unveröffentlicht“ in `CHANGELOG.md` gegen `git log` seit dem letzten Tag. Fehlende Einträge ergänzt und committest du zuerst.
3. Prüfe mit `gh secret list`, ob `ANDROID_KEYSTORE_BASE64` und `ANDROID_KEYSTORE_PASSWORD` hinterlegt sind. Ohne sie enthält das Release keine APK. Sag das vor dem nächsten Schritt.
4. `npm version <stufe> -m "Release %s"` prüft alles, setzt Version und versionCode, schließt den Changelog-Abschnitt ab, committet und legt den Tag an.
5. `git push --follow-tags` startet die Veröffentlichung. Ab hier ist die Version öffentlich für alle mit Zugriff auf das Repo.
6. Verfolge den Lauf mit `gh run watch` und melde den Link aus `gh release view`.

Schlägt der Lauf fehl, behebe die Ursache auf `main` und veröffentliche eine neue Patch-Version. Verschiebe oder lösche keinen gepushten Tag.
