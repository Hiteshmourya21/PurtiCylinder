import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type {
  WebViewErrorEvent,
  WebViewHttpErrorEvent,
} from 'react-native-webview/lib/WebViewTypes';

export type LoadFailure = 'offline' | 'server';

// Android reports a failed page as finished first, and as failed right after.
const SETTLE_MS = 150;
// On a very weak signal the first page can hang for minutes without an error.
const FIRST_LOAD_LIMIT_MS = 25_000;

/** Follows the page the WebView loads: is it there yet, and if not, why. */
export function usePageLoad({
  reload,
  onOpened,
}: {
  reload: () => void;
  onOpened: () => void;
}) {
  const [isLoading, setIsLoading] = useState(true);
  const [failure, setFailure] = useState<LoadFailure | null>(null);
  const [retrying, setRetrying] = useState(false);
  const hasFailed = useRef(false);
  const settleTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const fail = useCallback((reason: LoadFailure) => {
    clearTimeout(settleTimer.current);
    hasFailed.current = true;
    setFailure(reason);
    setRetrying(false);
    setIsLoading(false);
  }, []);

  const onLoadEnd = useCallback(() => {
    if (hasFailed.current) return;
    clearTimeout(settleTimer.current);
    settleTimer.current = setTimeout(() => {
      setFailure(null);
      setRetrying(false);
      setIsLoading(false);
      onOpened();
    }, SETTLE_MS);
  }, [onOpened]);

  const onError = useCallback(
    (event: WebViewErrorEvent) => {
      event.preventDefault(); // ConnectionScreen replaces the library's own error text
      fail('offline');
    },
    [fail],
  );

  // Other codes (a missing page, for example) come with a page of our own.
  const onHttpError = useCallback(
    (event: WebViewHttpErrorEvent) => {
      if (event.nativeEvent.statusCode >= 500) fail('server');
    },
    [fail],
  );

  const retry = useCallback(() => {
    hasFailed.current = false;
    setRetrying(true);
    reload();
  }, [reload]);

  // The page keeps loading behind the message, which goes away if it arrives.
  useEffect(() => {
    if (!isLoading) return;
    const timer = setTimeout(() => {
      setFailure('offline');
      setIsLoading(false);
    }, FIRST_LOAD_LIMIT_MS);
    return () => clearTimeout(timer);
  }, [isLoading]);

  // People leave the app to turn mobile data on, then come back.
  useEffect(() => {
    if (!failure) return;
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') retry();
    });
    return () => subscription.remove();
  }, [failure, retry]);

  useEffect(() => () => clearTimeout(settleTimer.current), []);

  return {
    isLoading,
    failure,
    retrying,
    retry,
    webViewProps: { onLoadEnd, onError, onHttpError },
  };
}
