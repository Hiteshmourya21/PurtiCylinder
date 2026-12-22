import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Inter, Noto_Sans_Devanagari, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";

// Dual font strategy: the browser substitutes per-glyph between the Latin
// and Devanagari fonts, so a single label can mix English and Hindi text
// correctly with zero per-locale font-switching logic.
const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });

const jakarta = Plus_Jakarta_Sans({ variable: "--font-jakarta", subsets: ["latin"] });

const notoSansDevanagari = Noto_Sans_Devanagari({
  variable: "--font-noto-devanagari",
  subsets: ["devanagari"],
  weight: ["400", "500", "600", "700"],
  // 118 KB that an English page never needs. Hindi text loads it by itself.
  preload: false,
});

// Google keeps the rupee sign in files of 83 and 21 KB, with other rare signs.
// These two hold only that sign, cut from the same fonts (SIL Open Font License).
const interRupee = localFont({
  src: "./fonts/inter-rupee.woff2",
  weight: "100 900",
  variable: "--font-inter-rupee",
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+20B9" }],
});

const jakartaRupee = localFont({
  src: "./fonts/jakarta-rupee.woff2",
  weight: "200 800",
  variable: "--font-jakarta-rupee",
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+20B9" }],
});

export const metadata: Metadata = {
  title: "CylinderKhata",
  description: "SaaS platform for commercial gas cylinder agencies",
};

// Without an explicit viewport meta tag, Android WebView falls back to its
// legacy "wide viewport" heuristic (renders the page as if it were ~980px
// wide, a laptop-era default, then shrinks the whole thing to fit the
// screen) the moment any element — most commonly a wide table — pushes
// layout width past the device width. That's the "UI zooms out" bug: every
// fixed-position element (dialogs included) then gets positioned against
// that wrong, zoomed-out viewport instead of the real device size. This
// pins the viewport to the actual device width so wide tables scroll inside
// their own container (already `overflow-x-auto`, see components/ui/
// table.tsx) instead of blowing out the whole page's layout width.
//
// maximumScale/userScalable lock out pinch-zoom and input-focus auto-zoom so
// the CylinderKhata WebView shell behaves like a native app. Lives here (not
// in the RN shell's WebView props) so it ships with a web deploy, no app
// rebuild needed.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  // The browser's bar matches the dark header.
  themeColor: "#111318",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${jakarta.variable} ${notoSansDevanagari.variable} ${interRupee.variable} ${jakartaRupee.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
