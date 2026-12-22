import React from 'react';
import { AppState } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import App from '../App';

const { WebView, mockWebView } = require('react-native-webview');

let tree: ReactTestRenderer.ReactTestRenderer;
const page = () => tree.root.findByType(WebView).props;
const shown = () => JSON.stringify(tree.toJSON());
const button = () =>
  tree.root.findAll(
    node => node.props.accessibilityRole === 'button' && node.props.onPress,
  )[0];
const wait = (ms: number) =>
  act(() => {
    jest.advanceTimersByTime(ms);
  });

// What the library sends, in its order: finished, failed, finished again.
const failToLoad = () =>
  act(() => {
    const preventDefault = jest.fn();
    page().onLoadEnd();
    page().onError({
      preventDefault,
      nativeEvent: { description: 'net::ERR_INTERNET_DISCONNECTED' },
    });
    page().onLoadEnd();
    expect(preventDefault).toHaveBeenCalled();
  });

beforeEach(async () => {
  jest.useFakeTimers();
  mockWebView.reload.mockClear();
  mockWebView.postMessage.mockClear();
  await act(async () => {
    tree = ReactTestRenderer.create(<App />);
  });
  await act(async () => {});
});
afterEach(() => {
  act(() => tree.unmount());
  jest.useRealTimers();
});

test('a page that opens shows no message, and gets the messages that waited', () => {
  act(() => page().onLoadEnd());
  wait(200);
  expect(shown()).not.toContain('No internet connection');
  expect(mockWebView.postMessage).toHaveBeenCalledWith(
    expect.stringContaining('FCM_TOKEN'),
  );
});

test('no internet: message, retry, then the page', () => {
  failToLoad();
  wait(200);
  expect(shown()).toContain('No internet connection');
  expect(mockWebView.postMessage).not.toHaveBeenCalled();

  act(() => button().props.onPress());
  expect(mockWebView.reload).toHaveBeenCalledTimes(1);
  expect(shown()).toContain('No internet connection'); // until the page is really there

  act(() => page().onLoadEnd());
  wait(200);
  expect(shown()).not.toContain('No internet connection');
  expect(mockWebView.postMessage).toHaveBeenCalled();
});

test('a retry that fails keeps the message and can be tried again', () => {
  failToLoad();
  act(() => button().props.onPress());
  failToLoad();
  wait(200);
  expect(shown()).toContain('No internet connection');
  expect(button().props.disabled).toBe(false);
});

test('a server error has its own message, a missing page has none', () => {
  act(() => {
    page().onHttpError({ nativeEvent: { statusCode: 404 } });
    page().onLoadEnd();
  });
  wait(200);
  expect(shown()).not.toContain('not answering');
  act(() => {
    page().onHttpError({ nativeEvent: { statusCode: 503 } });
    page().onLoadEnd();
  });
  wait(200);
  expect(shown()).toContain('not answering');
});

test('a first page that hangs gets a message, which goes when the page arrives', () => {
  wait(26_000);
  expect(shown()).toContain('No internet connection');
  act(() => page().onLoadEnd());
  wait(200);
  expect(shown()).not.toContain('No internet connection');
});

test('coming back to the app tries again', () => {
  const listeners = (AppState.addEventListener as jest.Mock).mock.calls;
  const before = listeners.length;
  failToLoad();
  act(() =>
    listeners.slice(before).forEach(([, listener]) => listener('active')),
  );
  expect(mockWebView.reload).toHaveBeenCalledTimes(1);
});

test('a WebView that Android ended is made again', () => {
  act(() => page().onLoadEnd());
  wait(200);
  const first = tree.root.findByType(WebView);
  act(() => page().onRenderProcessGone({ nativeEvent: { didCrash: false } }));
  expect(tree.root.findByType(WebView)).not.toBe(first);
});
