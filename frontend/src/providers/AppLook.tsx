"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { isInNativeShell, notifyNative } from "@/utils/nativeBridge";

/** "#rrggbb", or null when it lets something show through. Reads every way CSS can write a colour. */
function toHex(color: string): string | null {
  const canvas = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!canvas) return null;
  canvas.fillStyle = color;
  canvas.fillRect(0, 0, 1, 1);
  const [r, g, b, alpha] = canvas.getImageData(0, 0, 1, 1).data;
  return alpha === 255 ? `#${[r, g, b].map((part) => part.toString(16).padStart(2, "0")).join("")}` : null;
}

function colorAt(y: number): string | null {
  for (const element of document.elementsFromPoint(window.innerWidth / 2, y)) {
    const color = toHex(getComputedStyle(element).backgroundColor);
    if (color) return color;
  }
  return null;
}

/**
 * Tells the Android app the colours at the top and bottom of the page, so the
 * strips behind the phone's own bars continue them, in dark mode and with an
 * agency's own colours too.
 */
export function AppLook() {
  const pathname = usePathname();

  useEffect(() => {
    if (!isInNativeShell()) return;
    let sent = "";
    let timer: ReturnType<typeof setTimeout>;
    const send = () => {
      clearTimeout(timer);
      // A dialog or a loading screen covers the page for a moment: the bars stay
      // as they were until it has gone.
      if (document.querySelector("[role=dialog], [data-loading-screen]")) {
        timer = setTimeout(send, 300);
        return;
      }
      const page = toHex(getComputedStyle(document.body).backgroundColor);
      if (!page) return;
      const look = { top: colorAt(1) ?? page, bottom: colorAt(window.innerHeight - 2) ?? page, page };
      if (JSON.stringify(look) === sent) return;
      sent = JSON.stringify(look);
      notifyNative({ type: "LOOK", ...look });
    };

    const frame = requestAnimationFrame(send);
    // Once more when the page's own parts have been drawn.
    const later = setTimeout(send, 1_000);
    // The theme button changes the class, an agency's own colours the style.
    const observer = new MutationObserver(() => {
      clearTimeout(timer);
      // Buttons and bars fade from one colour to the other.
      timer = setTimeout(send, 300);
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style"] });
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      clearTimeout(later);
      observer.disconnect();
    };
  }, [pathname]);

  return null;
}
