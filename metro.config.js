const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Nur für die Web-Vorschau: expo-sqlite läuft dort als WebAssembly
// und braucht SharedArrayBuffer, also diese beiden Header.
config.resolver.assetExts.push('wasm');
config.server.enhanceMiddleware = (middleware) => (req, res, next) => {
  res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  return middleware(req, res, next);
};

module.exports = config;
