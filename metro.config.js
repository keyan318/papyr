const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

const before = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, name, platform) => {
  if (name === 'lib0/webcrypto' && platform !== 'web') return { type: 'sourceFile', filePath: path.join(__dirname, 'src/lib/random.js') };
  return (before ?? context.resolveRequest)(context, name, platform);
};

module.exports = config;
