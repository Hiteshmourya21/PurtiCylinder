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
