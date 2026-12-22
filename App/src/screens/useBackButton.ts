import { useCallback, useEffect, useRef } from 'react';
import { BackHandler, ToastAndroid } from 'react-native';

const PRESS_AGAIN_MS = 2_000;
// The page answers at once. If it is stuck, or older than this message, the
// app decides alone.
const ANSWER_LIMIT_MS = 500;

/**
 * Android's back button. Only the page knows if a dialog is open or if it is a
 * start page, so it is asked first (frontend/src/providers/AppBackButton.tsx).
 */
export function useBackButton({
  isPageShown,
  askPage,
  goBack,
}: {
  isPageShown: boolean;
  askPage: () => void;
  goBack: () => boolean;
}) {
  const lastPress = useRef(0);
  const answerTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const askToPressAgain = useCallback(() => {
    if (Date.now() - lastPress.current < PRESS_AGAIN_MS) {
      lastPress.current = 0;
      BackHandler.exitApp();
      return;
    }
    lastPress.current = Date.now();
    ToastAndroid.show(
      'Press back again to exit / बाहर जाने के लिए फिर से बैक दबाएँ',
      ToastAndroid.SHORT,
    );
  }, []);

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        if (!isPageShown) return false; // nothing to lose: Android closes the app
        clearTimeout(answerTimer.current);
        answerTimer.current = setTimeout(() => {
          if (!goBack()) askToPressAgain();
        }, ANSWER_LIMIT_MS);
        askPage();
        return true;
      },
    );
    return () => {
      subscription.remove();
      clearTimeout(answerTimer.current);
    };
  }, [isPageShown, askPage, goBack, askToPressAgain]);

  /** The page's answer: it went back itself, or it is a start page. */
  return useCallback(
    (exit: boolean) => {
      clearTimeout(answerTimer.current);
      if (exit) askToPressAgain();
      else lastPress.current = 0;
    },
    [askToPressAgain],
  );
}
