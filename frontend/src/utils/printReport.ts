// Zero-dependency "Export PDF" — no PDF library exists anywhere in this
// project and a server-side renderer (Puppeteer etc.) is a heavy dependency
// for a free-tier host, so PDF export opens a print-only popup pre-filled
// with the report's markup and the app's own compiled stylesheet, then
// triggers the browser's native "Save as PDF" print dialog. See
// premiumModules.md's Intelligence Pro section for this decision.
export function printReport(elementId: string, title: string) {
  const content = document.getElementById(elementId);
  if (!content) return;

  const printWindow = window.open("", "_blank", "width=900,height=1200");
  if (!printWindow) return;

  // Carry over the app's actual compiled CSS (Tailwind + component styles)
  // instead of hardcoding a duplicate stylesheet — stays correct as the
  // design system evolves.
  const styleTags = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
    .map((el) => el.outerHTML)
    .join("\n");

  printWindow.document.write(`<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>${title}</title>
${styleTags}
<style>
  body { background: #fff; color: #111; padding: 2rem; font-family: system-ui, sans-serif; }
  @media print { body { padding: 0; } }
</style>
</head>
<body>${content.innerHTML}</body>
</html>`);
  printWindow.document.close();
  printWindow.onload = () => {
    printWindow.focus();
    printWindow.print();
  };
}
