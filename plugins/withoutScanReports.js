// Den QR-Code liest ML Kit von Google auf dem Gerät. Nebenbei würde es Google melden, wie schnell und wie oft gescannt wird.
// Ohne diesen Dienst findet die Bibliothek keinen Weg nach draußen. Das Scannen braucht ihn nicht.
const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

const SERVICE = 'com.google.android.datatransport.runtime.backends.TransportBackendDiscovery';

function withoutReports(manifest) {
  AndroidConfig.Manifest.ensureToolsAvailable(manifest);
  const app = AndroidConfig.Manifest.getMainApplicationOrThrow(manifest);
  app.service = [
    ...(app.service ?? []).filter((x) => x.$['android:name'] !== SERVICE),
    { $: { 'android:name': SERVICE, 'tools:node': 'remove' } },
  ];
  return manifest;
}

module.exports = (config) => withAndroidManifest(config, (mod) => {
  mod.modResults = withoutReports(mod.modResults);
  return mod;
});
module.exports.withoutReports = withoutReports;
