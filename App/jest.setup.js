// Test-only stand-ins for native modules that don't exist under plain Jest
// (no real native bridge in this environment) — none of these affect what
// actually ships; they exist purely so `npm test` can render the app tree.

require('react-native').NativeModules.AppConfig = {
  webBaseUrl: 'https://test.cylinderkhata.app',
  environment: 'test',
  version: '1.2.3',
};

// Official mock shipped by the package itself.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest'),
);

jest.mock('react-native-webview', () => {
  const React = require('react');
  const { View } = require('react-native');
  // Tests read its props to play the part of the web page.
  const webView = { reload: jest.fn(), goBack: jest.fn(), postMessage: jest.fn(), injectJavaScript: jest.fn() };
  const WebView = React.forwardRef((props, ref) => {
    React.useImperativeHandle(ref, () => webView);
    return React.createElement(View, props);
  });
  return { WebView, mockWebView: webView };
});

jest.mock('@react-native-firebase/messaging', () => () => ({
  getToken: () => Promise.resolve('test-fcm-token'),
  onTokenRefresh: () => () => {},
  onNotificationOpenedApp: () => () => {},
  getInitialNotification: () => Promise.resolve(null),
}));

jest.mock('react-native-bootsplash', () => ({
  hide: () => Promise.resolve(),
  isVisible: () => Promise.resolve(false),
}));

// Without it the provider waits for a real screen size and renders nothing.
jest.mock('react-native-safe-area-context', () =>
  require('react-native-safe-area-context/jest/mock').default,
);
