import { isInNativeShell, notifyNative } from "./nativeBridge";

// Zero-dependency "Export PDF" — no PDF library exists anywhere in this
// project and a server-side renderer (Puppeteer etc.) is a heavy dependency
// for a free-tier host, so PDF export opens a print-only popup pre-filled
// with the report's markup and the app's own compiled stylesheet, then
// triggers the browser's native "Save as PDF" print dialog. See
// premiumModules.md's Intelligence Pro section for this decision.
//
// Inside the CylinderKhata Android shell neither window.open() nor
// window.print() does anything (Android WebView has no print UI and blocks
// popups), so there the same document is handed to the shell over the
// bridge instead — it renders it in an offscreen WebView and opens Android's
// own print dialog (which also offers Save as PDF). See App/src/bridge/
// nativeBridge.ts and PrintModule.kt.

/** Standalone printable document: the given markup plus the app's actual compiled CSS (stays correct as the design system evolves). */
function buildPrintDocument(innerHtml: string, title: string): string {
  const styleTags = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
    .map((el) => el.outerHTML)
    .join("\n");

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${title}</title>
${styleTags}
<style>
  body { background: #fff; color: #111; padding: 2rem; font-family: system-ui, sans-serif; }
  @media print { body { padding: 0; } }
</style>
</head>
<body>${innerHtml}</body>
</html>`;
}

/** Native-shell print path. Returns false outside the shell so callers fall back to their browser flow. */
export function printHtmlInNativeShell(innerHtml: string, title: string): boolean {
  if (!isInNativeShell()) return false;
  notifyNative({
    type: "PRINT_HTML",
    html: buildPrintDocument(innerHtml, title),
    title,
    // Relative /_next/static stylesheet hrefs resolve against this.
    baseUrl: window.location.origin,
  });
  return true;
}

export function printReport(elementId: string, title: string) {
  const content = document.getElementById(elementId);
  if (!content) return;

  if (printHtmlInNativeShell(content.innerHTML, title)) return;

  const printWindow = window.open("", "_blank", "width=900,height=1200");
  if (!printWindow) return;

  printWindow.document.write(buildPrintDocument(content.innerHTML, title));
  printWindow.document.close();
  printWindow.onload = () => {
    printWindow.focus();
    printWindow.print();
  };
}
