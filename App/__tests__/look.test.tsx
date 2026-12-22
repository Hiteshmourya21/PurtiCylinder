import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusBar } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import App from '../App';
import { isDark } from '../src/session/lookStore';

const { WebView } = require('react-native-webview');

let tree: ReactTestRenderer.ReactTestRenderer;
const start = async () => {
  await act(async () => {
    tree = ReactTestRenderer.create(<App />);
  });
  await act(async () => {});
};
const say = (message: object) =>
  act(() =>
    tree.root
      .findByType(WebView)
      .props.onMessage({ nativeEvent: { data: JSON.stringify(message) } }),
  );
const barStyle = () => tree.root.findByType(StatusBar).props.barStyle;
const shown = () => JSON.stringify(tree.toJSON());
afterEach(() => act(() => tree.unmount()));

test('takes the colours of the page, and remembers them', async () => {
  await start();
  expect(barStyle()).toBe('dark-content');
  say({ type: 'LOOK', top: '#111318', bottom: '#fefefe', page: '#f7f7f8' });
  expect(barStyle()).toBe('light-content');
  expect(shown()).toContain('#111318');
  expect(shown()).toContain('#fefefe');
  expect(JSON.parse((await AsyncStorage.getItem('ck.look'))!)).toEqual({
    top: '#111318',
    bottom: '#fefefe',
    page: '#f7f7f8',
  });
});

test('ignores anything that is not a colour', async () => {
  await start();
  const before = shown();
  say({ type: 'LOOK', top: 'red', bottom: '#fff', page: null });
  expect(shown()).toBe(before);
});

test('dark and light', () => {
  expect(['#111318', '#c8460c', '#ffffff', '#f7f7f8'].map(isDark)).toEqual([
    true,
    true,
    false,
    false,
  ]);
});
