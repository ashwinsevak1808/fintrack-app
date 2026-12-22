// The camera library asks Play services for the barcode model and the card reader needs the
// text model. Both set the same manifest key, so the app sets it once, listing both.
const { withAndroidManifest, AndroidConfig } = require('expo/config-plugins');

const KEY = 'com.google.mlkit.vision.DEPENDENCIES';

module.exports = function withMlkitModels(config, { models = ['ocr', 'barcode_ui'] } = {}) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults;
    manifest.manifest.$['xmlns:tools'] = manifest.manifest.$['xmlns:tools'] || 'http://schemas.android.com/tools';
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(manifest);
    app['meta-data'] = (app['meta-data'] || []).filter((m) => m.$['android:name'] !== KEY);
    app['meta-data'].push({ $: { 'android:name': KEY, 'android:value': models.join(','), 'tools:replace': 'android:value' } });
    return cfg;
  });
};
