import { useEffect, useState, useSyncExternalStore } from "react";

// The Android app runs edge to edge, so its WebView is not made shorter when
// the keyboard opens: anything in the bottom part of the screen stays under the
// keyboard unless the page can scroll it up. These helpers, with the `in-app`
// CSS variant in globals.css, keep the field being typed in visible.

const NOT_TYPED = new Set(["checkbox", "radio", "button", "submit", "reset", "range", "file", "color", "hidden", "image"]);

/** A field that opens the keyboard. */
export function isTextField(target: EventTarget | null): target is HTMLInputElement | HTMLTextAreaElement {
  if (target instanceof HTMLTextAreaElement) return true;
  return target instanceof HTMLInputElement && !NOT_TYPED.has(target.type);
}

// Long enough for the keyboard to finish opening.
const KEYBOARD_OPEN_MS = 300;

/** In the app only: once the keyboard is up, centre the focused field in whatever can scroll. */
export function keepTypedFieldVisible(): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  function handleFocusIn(event: FocusEvent) {
    const field = event.target;
    if (!isTextField(field)) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (document.activeElement === field) field.scrollIntoView({ block: "center" });
    }, KEYBOARD_OPEN_MS);
  }
  document.addEventListener("focusin", handleFocusIn);
  return () => {
    clearTimeout(timer);
    document.removeEventListener("focusin", handleFocusIn);
  };
}

// Less than this is a browser bar moving, not a keyboard.
const MIN_KEYBOARD_PX = 120;

function subscribeToViewport(onChange: () => void): () => void {
  const viewport = window.visualViewport;
  viewport?.addEventListener("resize", onChange);
  viewport?.addEventListener("scroll", onChange);
  return () => {
    viewport?.removeEventListener("resize", onChange);
    viewport?.removeEventListener("scroll", onChange);
  };
}

function readKeyboardHeight(): number {
  const viewport = window.visualViewport;
  if (!viewport) return 0;
  const covered = Math.round(window.innerHeight - viewport.height - viewport.offsetTop);
  return covered >= MIN_KEYBOARD_PX ? covered : 0;
}

/**
 * How much of the bottom of the page the keyboard covers, in px, or 0 when the
 * WebView does not say. Some app WebViews report it through visualViewport,
 * others never do; callers fall back to a fixed layout on 0.
 */
export function useKeyboardHeight(): number {
  return useSyncExternalStore(subscribeToViewport, readKeyboardHeight, () => 0);
}

// The keyboard reports several heights while it slides open.
const KEYBOARD_SETTLE_MS = 400;

/**
 * The keyboard height once it has stopped changing, then fixed for as long as
 * the calling component stays mounted: moving from a number field to a text
 * field swaps the keyboard, and the layout must not jump with it. 0 until then.
 */
export function useSettledKeyboardHeight(): number {
  const live = useKeyboardHeight();
  const [settled, setSettled] = useState(0);
  useEffect(() => {
    if (settled || !live) return;
    const timer = setTimeout(() => setSettled(live), KEYBOARD_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [live, settled]);
  return settled;
}
