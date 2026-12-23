# Landing page for phones and desktops (branch `v2/landing-page`)
- **Phone browsers now get the full site.** Before, they saw only the app's slideshow: no features, no prices. The Android app keeps its one screen, without prices (D-13).
- **Shows the product:** a drawn Today page in the hero, one order followed through five steps, stock per size, eight tools, what owner, agent and customer each get, prices, five questions.
- Everything is drawn with the app's own colours and `t()`, so it follows Hindi and dark mode. No image files to load.
- **Prices** (`Pricing.tsx`): the layout fits 1, 2 or 3+ cards. With one plan ticked, the old page had an empty right side. The first paid plan has the orange border.
- On phones "Log in" and "Request a demo" stay at the bottom of the screen.
- **Link preview:** `app/opengraph-image.png` shows when the link is sent on WhatsApp.
- Texts are in `constant/landing.ts` and `component/orderStory.tsx`. Only promise what comes without an add-on.
- A WhatsApp button appears in the last section once `SUPPORT_WHATSAPP` is filled in.
- **Verified:** 360, 740x360, 768, 1366 px; Hindi, dark, app; axe (only the zoom lock left); Lighthouse mobile 99, 588 KB. **Not verified:** the preview in WhatsApp itself, which needs the live site.
