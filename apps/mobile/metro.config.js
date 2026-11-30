const { getDefaultConfig } = require('expo/metro-config');
const adaptImageSize = require('./tools/metro-image-size.cjs');

const config = getDefaultConfig(__dirname);
if (adaptImageSize()) {
  config.transformerPath = require.resolve('./tools/metro-transformer.cjs');
}
module.exports = config;
