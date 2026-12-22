import { appCan } from "./nativeBridge";
import { canSaveFiles, saveFile, sendFileToApp } from "./saveFile";

// Browsers refuse a canvas much taller than this.
const MAX_PIXELS_HIGH = 16_000;

const canShareFiles = () =>
  typeof navigator !== "undefined" &&
  !!navigator.canShare?.({ files: [new File([""], "a.png", { type: "image/png" })] });

/**
 * "share": the phone's own share sheet, with WhatsApp in it. "download": on a
 * computer, where a file is more useful. Null: an old Android app, which can do
 * neither.
 */
export function imageSharing(): "share" | "download" | null {
  if (typeof window === "undefined") return null;
  if (appCan("files")) return "share";
  if (window.matchMedia("(pointer: coarse)").matches && canShareFiles()) return "share";
  return canSaveFiles() ? "download" : null;
}

/** Made in the browser and never stored. */
async function toPng(element: HTMLElement, name: string): Promise<File> {
  // Loaded only when somebody shares.
  const { domToBlob } = await import("modern-screenshot");
  await document.fonts.ready;
  const blob = await domToBlob(element, {
    scale: Math.min(2, MAX_PIXELS_HIGH / element.offsetHeight),
    backgroundColor: "#ffffff",
  });
  return new File([blob], `${name}.png`, { type: "image/png" });
}

export async function shareAsImage(element: HTMLElement, name: string): Promise<void> {
  const file = await toPng(element, name);
  if (appCan("files")) return sendFileToApp(file, file.name, "share");
  if (imageSharing() !== "share") return saveFile(file, file.name);
  try {
    await navigator.share({ files: [file] });
  } catch (error) {
    // Closing the share sheet is not a failure.
    if (error instanceof DOMException && error.name === "AbortError") return;
    await saveFile(file, file.name);
  }
}
