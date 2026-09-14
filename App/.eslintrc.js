module.exports = {
  root: true,
  extends: '@react-native',
  overrides: [
    {
      // Not matched by @react-native's own test-file globs, so `jest` isn't
      // recognized as a global here without this.
      files: ['jest.setup.js', 'jest.config.js'],
      env: { jest: true },
    },
  ],
};
