module.exports = {
  preset: '@react-native/jest-preset',
  setupFiles: ['./jest.setup.js'],
  // The preset's own ignore pattern only whitelists react-native itself and
  // @react-native-community for transform; @react-native-async-storage ships
  // ESM-only (no commonjs build) and needs the same babel pass or its /jest
  // mock fails with "Unexpected token 'export'" under plain require().
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|@react-native-async-storage|react-native-safe-area-context)/)',
  ],
};
