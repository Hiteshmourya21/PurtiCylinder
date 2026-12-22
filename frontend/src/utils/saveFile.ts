import { appCan, isInNativeShell, notifyNative } from "./nativeBridge";

/** False only in an app from before V2-62, which has no way to save a file. */
export const canSaveFiles = () => !isInNativeShell() || appCan("files");

function toBase64(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    // "data:text/csv;base64,<the file>"
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

/** Hands the file to the Android app, which saves it to Downloads or opens the share sheet. */
export async function sendFileToApp(file: Blob, name: string, action: "save" | "share"): Promise<void> {
  // The type without "; charset=utf-8", which Android doesn't know.
  const mimeType = file.type.split(";")[0] || "application/octet-stream";
  notifyNative({ type: "FILE", action, name, mimeType, base64: await toBase64(file) });
}

/** Saves a file from memory: to Downloads in the Android app, as a download in a browser. */
export async function saveFile(file: Blob, filename: string): Promise<void> {
  if (appCan("files")) return sendFileToApp(file, filename, "save");
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Not at once: some browsers read the file a moment after the click.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
