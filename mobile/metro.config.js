
const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Include shared API constants and mock fixtures
// located outside the mobile project directory.
config.watchFolders = [
  ...new Set([
    ...(config.watchFolders ?? []),
    path.resolve(__dirname, '../shared'),
    path.resolve(__dirname, '../mocks'),
  ]),
];

module.exports = config;
