import React from 'react';
import { Linking, ToastAndroid } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import App from '../App';
import { linksInIntent } from '../src/links/externalLinks';

const { WebView, mockWebView } = require('react-native-webview');

const HOME = 'https://test.cylinderkhata.app';
const open = jest.spyOn(Linking, 'openURL');
const toast = jest.spyOn(ToastAndroid, 'show').mockImplementation(() => {});
let tree: ReactTestRenderer.ReactTestRenderer;
const page = () => tree.root.findByType(WebView).props;
const click = (url: string) => page().onShouldStartLoadWithRequest({ url });

async function start(address = HOME) {
  jest.useFakeTimers();
  open.mockReset().mockResolvedValue(undefined);
  toast.mockClear();
  mockWebView.injectJavaScript.mockClear();
  await act(async () => {
    tree = ReactTestRenderer.create(<App />);
  });
  await act(async () => {});
  act(() => {
    page().onNavigationStateChange({ canGoBack: false, url: address });
    page().onLoadEnd();
    jest.advanceTimersByTime(200);
  });
}
afterEach(() => {
  act(() => tree.unmount());
  jest.useRealTimers();
});

test('our own pages stay in the app', async () => {
  await start();
  expect(click(`${HOME}/admin/orders`)).toBe(true);
  expect(click('https://www.test.cylinderkhata.app/login')).toBe(true);
  expect(open).not.toHaveBeenCalled();
});

test.each([
  'tel:9812345678',
  'mailto:a@b.in',
  'upi://pay?pa=gas@okbank&am=950',
  'whatsapp://send?text=hi',
  'https://wa.me/919812345678?text=hi',
  'https://www.google.com/maps/dir/?api=1&destination=1,2',
  'https://test.cylinderkhata.app.evil.example/',
  'https://evil.example/?x=https://test.cylinderkhata.app',
])('%s opens outside', async url => {
  await start();
  expect(click(url)).toBe(false);
  expect(open).toHaveBeenCalledWith(url);
  open.mockClear();
  page().onOpenWindow({ nativeEvent: { targetUrl: url } });
  expect(open).toHaveBeenCalledWith(url);
});

test('a new-tab link to our own page opens in the same window', async () => {
  await start();
  page().onOpenWindow({ nativeEvent: { targetUrl: `${HOME}/privacy` } });
  expect(open).not.toHaveBeenCalled();
  expect(mockWebView.injectJavaScript).toHaveBeenCalledWith(
    expect.stringContaining('/privacy'),
  );
});

test('links that run code or read files are never handed over', async () => {
  await start();
  for (const url of [
    'javascript:alert(1)',
    'file:///data/x',
    'content://x/y',
    'data:text/html,x',
  ])
    click(url);
  await act(async () => {});
  expect(open).not.toHaveBeenCalled();
});

test('no app for the link: says so', async () => {
  await start();
  open.mockRejectedValue(new Error('No Activity found'));
  click('upi://pay?pa=x');
  await act(async () => {});
  expect(toast).toHaveBeenCalledTimes(1);
});

test('a site that moved to a new domain still opens in the app', async () => {
  await start('https://new-home.example/admin/login');
  expect(click('https://new-home.example/admin/orders')).toBe(true);
});

test('intent links: the app first, then the web page', () => {
  expect(
    linksInIntent(
      'intent://pay?pa=x#Intent;scheme=upi;package=com.phonepe.app;S.browser_fallback_url=https%3A%2F%2Fphonepe.com;end',
    ),
  ).toEqual(['upi://pay?pa=x', 'https://phonepe.com']);
  expect(linksInIntent('intent://x#Intent;package=a.b;end')).toEqual([]);
});
