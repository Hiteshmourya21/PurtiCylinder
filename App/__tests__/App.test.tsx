/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import App from '../App';

const { WebView } = require('react-native-webview');

test('opens the web app', async () => {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(<App />);
  });
  await ReactTestRenderer.act(async () => {});
  expect(tree.root.findByType(WebView).props.source).toEqual({
    uri: 'https://test.cylinderkhata.app',
  });
  ReactTestRenderer.act(() => tree.unmount());
});
