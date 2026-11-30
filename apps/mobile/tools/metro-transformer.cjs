// Worker processes have separate module state from metro.config.js.
require('./metro-image-size.cjs')();
const { unstable_transformerPath } = require('expo/metro-config');
module.exports = require(unstable_transformerPath);
