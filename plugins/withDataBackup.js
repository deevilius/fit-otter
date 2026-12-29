// Android sichert die Trainingsdaten im Google-Konto des Handys und spielt sie bei einer Neuinstallation zurück.
// Gesichert wird nur der Ordner der Datenbank. Mit dem KI-Modell wäre die Grenze von 25 MB überschritten,
// und Android würde gar nichts sichern.
const { mkdir, writeFile } = require('node:fs/promises');
const path = require('node:path');
const { AndroidConfig, withAndroidManifest, withDangerousMod } = require('expo/config-plugins');

const HEADER = '<?xml version="1.0" encoding="utf-8"?>\n';

/** Dateien unter `res`. In die Cloud geht nur, was Android Ende-zu-Ende verschlüsseln kann. */
const RULES = {
  // Ab Android 12. Ohne `device-transfer` würde beim Handywechsel auch das KI-Modell übertragen.
  'xml/data_extraction_rules.xml': `${HEADER}<data-extraction-rules>
  <cloud-backup disableIfNoEncryptionCapabilities="true">
    <include domain="file" path="SQLite/" />
  </cloud-backup>
  <device-transfer>
    <include domain="file" path="SQLite/" />
  </device-transfer>
</data-extraction-rules>
`,
  // Android 9 bis 11. Die Regeln gelten einzeln: verschlüsselt in die Cloud oder direkt auf ein neues Handy.
  'xml-v28/backup_rules.xml': `${HEADER}<full-backup-content>
  <include domain="file" path="SQLite/" requireFlags="clientSideEncryption" />
  <include domain="file" path="SQLite/" requireFlags="deviceToDeviceTransfer" />
</full-backup-content>
`,
  // Vor Android 9 gibt es keine Verschlüsselung, deshalb wird nichts gesichert.
  'xml/backup_rules.xml': `${HEADER}<full-backup-content>
  <exclude domain="root" path="." />
  <exclude domain="file" path="." />
  <exclude domain="database" path="." />
  <exclude domain="sharedpref" path="." />
  <exclude domain="external" path="." />
</full-backup-content>
`,
};

function withDataBackup(config) {
  config = withAndroidManifest(config, (mod) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults);
    app.$['android:dataExtractionRules'] = '@xml/data_extraction_rules';
    app.$['android:fullBackupContent'] = '@xml/backup_rules';
    return mod;
  });
  return withDangerousMod(config, [
    'android',
    async (mod) => {
      const res = path.join(mod.modRequest.platformProjectRoot, 'app/src/main/res');
      for (const [name, content] of Object.entries(RULES)) {
        const file = path.join(res, name);
        await mkdir(path.dirname(file), { recursive: true });
        await writeFile(file, content);
      }
      return mod;
    },
  ]);
}

module.exports = withDataBackup;
module.exports.RULES = RULES;
