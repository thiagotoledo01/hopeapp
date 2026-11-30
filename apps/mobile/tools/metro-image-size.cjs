const { existsSync, readFileSync } = require('node:fs');
const { createRequire } = require('node:module');
const { dirname, join } = require('node:path');
let installed = false;

// Metro 0.83.3 passes a filesystem path to image-size's v1 API. The root
// override selects v2, whose parser takes bytes. Remove when Metro is upgraded.
module.exports = function adaptImageSize() {
  if (installed) return true;
  const fromExpoMetro = createRequire(require.resolve('@expo/metro/metro/Assets'));
  const metroManifest = fromExpoMetro.resolve('metro/package.json');
  if (fromExpoMetro(metroManifest).version !== '0.83.3') return false;

  const fromMetro = createRequire(metroManifest);
  const entry = dirname(fromMetro.resolve('image-size'));
  const manifest = join(entry, '..', '..', 'package.json');
  if (!existsSync(manifest)) return false;
  const { name, version } = fromMetro(manifest);
  if (name !== 'image-size' || !version.startsWith('2.')) return false;

  // Both v2 export names use a live getter to this function. Adapt the filename
  // at the decoder boundary, even when Expo already imported the public module.
  const lookup = fromMetro(join(entry, 'lookup.js'));
  const readDimensions = lookup.imageSize;
  lookup.imageSize = (input) => readDimensions(typeof input === 'string' ? readFileSync(input) : input);
  installed = true;
  return true;
};
