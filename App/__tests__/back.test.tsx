import React from 'react';
import { BackHandler, ToastAndroid } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import App from '../App';

const { WebView, mockWebView } = require('react-native-webview');

let tree: ReactTestRenderer.ReactTestRenderer;
let press: () => boolean | null | undefined;
const exit = jest.spyOn(BackHandler, 'exitApp').mockImplementation(() => {});
const toast = jest.spyOn(ToastAndroid, 'show').mockImplementation(() => {});
jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_, handler) => {
  press = handler as typeof press;
  return { remove: () => {} };
});
const page = () => tree.root.findByType(WebView).props;
const answer = (leave: boolean) =>
  act(() =>
    page().onMessage({
      nativeEvent: {
        data: JSON.stringify({ type: 'BACK_RESULT', exit: leave }),
      },
    }),
  );
const wait = (ms: number) =>
  act(() => {
    jest.advanceTimersByTime(ms);
  });

beforeEach(async () => {
  jest.useFakeTimers();
  [exit, toast, mockWebView.goBack, mockWebView.postMessage].forEach(mock =>
    mock.mockClear(),
  );
  await act(async () => {
    tree = ReactTestRenderer.create(<App />);
  });
  await act(async () => {});
});
afterEach(() => {
  act(() => tree.unmount());
  jest.useRealTimers();
});
const open = (canGoBack: boolean) => {
  act(() => {
    page().onNavigationStateChange({
      canGoBack,
      url: 'https://test.cylinderkhata.app/x',
    });
    page().onLoadEnd();
  });
  wait(200);
};

test('the page goes back itself: the app does nothing more', () => {
  open(true);
  expect(press()).toBe(true);
  expect(mockWebView.postMessage).toHaveBeenCalledWith(
    '{"type":"BACK_PRESSED"}',
  );
  answer(false);
  wait(1000);
  expect(mockWebView.goBack).not.toHaveBeenCalled();
  expect(toast).not.toHaveBeenCalled();
});

test('on a start page: a second press within two seconds leaves', () => {
  open(true);
  press();
  answer(true);
  expect(toast).toHaveBeenCalledTimes(1);
  expect(exit).not.toHaveBeenCalled();
  press();
  answer(true);
  expect(exit).toHaveBeenCalledTimes(1);
});

test('a second press much later asks again', () => {
  open(true);
  press();
  answer(true);
  wait(3000);
  press();
  answer(true);
  expect(toast).toHaveBeenCalledTimes(2);
  expect(exit).not.toHaveBeenCalled();
});

test('a page that does not answer: the app goes back, or asks to press again', () => {
  open(true);
  press();
  wait(600);
  expect(mockWebView.goBack).toHaveBeenCalledTimes(1);
  act(() =>
    page().onNavigationStateChange({
      canGoBack: false,
      url: 'https://test.cylinderkhata.app/',
    }),
  );
  press();
  wait(600);
  expect(toast).toHaveBeenCalledTimes(1);
});

test('before a page is there, back closes the app', () => {
  expect(press()).toBe(false);
});
