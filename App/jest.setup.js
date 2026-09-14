// Test-only stand-ins for native modules that don't exist under plain Jest
// (no real native bridge in this environment) — none of these affect what
// actually ships; they exist purely so `npm test` can render the app tree.

require('react-native').NativeModules.AppConfig = {
  webBaseUrl: 'https://test.cylinderkhata.app',
  environment: 'test',
};

// Official mock shipped by the package itself.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest'),
);

jest.mock('react-native-webview', () => {
  const { View } = require('react-native');
  return { WebView: View };
});

jest.mock('@react-native-firebase/messaging', () => () => ({
  getToken: () => Promise.resolve('test-fcm-token'),
  onTokenRefresh: () => () => {},
}));

jest.mock('react-native-bootsplash', () => ({
  hide: () => Promise.resolve(),
  isVisible: () => Promise.resolve(false),
}));
