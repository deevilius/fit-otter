import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const { withoutReports } = createRequire(import.meta.url)('../plugins/withoutScanReports.js');
const { expo } = JSON.parse(readFileSync('app.json', 'utf8'));

describe('Kamera', () => {
  it('fragt nur nach der Kamera, nicht nach dem Mikrofon', () => {
    const [, options] = expo.plugins.find((p: unknown) => Array.isArray(p) && p[0] === 'expo-camera');
    expect(options).toMatchObject({ microphonePermission: false, recordAudioAndroid: false });
  });

  it('meldet Google nichts über das Scannen', () => {
    expect(expo.plugins).toContain('./plugins/withoutScanReports');
    const manifest = { manifest: { $: {}, application: [{ $: { 'android:name': '.MainApplication' } }] } };
    // Prebuild kann mehrmals laufen.
    const { manifest: { $, application: [app] } } = withoutReports(withoutReports(manifest));
    expect($['xmlns:tools']).toBeTruthy();
    expect(app.service).toHaveLength(1);
    expect(app.service[0].$).toMatchObject({ 'android:name': expect.stringContaining('TransportBackendDiscovery'), 'tools:node': 'remove' });
  });
});
