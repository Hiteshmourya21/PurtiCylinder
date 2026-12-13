@AGENTS.md

# frontend/: working rules
Deep reference: `frontend.md` (read only the section you need).

- **Pages are dumb.** `src/app/**/page.tsx` are thin wrappers; logic lives in `src/module/<feature>/` (components, hooks, utils).
- **Per-portal isolation.** `/admin`, `/user`, `/delivery` and `/utility` each have their own auth wrapper, Redux slice, token-storage prefix and axios instance.
  - A hook must import **its own portal's** `useApiQuery` / `useApiMutation`. Using the admin one from `/user` or `/delivery` sends the wrong token.
- **Gating:** read features and limits from the agency configuration query. Never check a plan code. A UI hide is UX only.
- **i18n:** literal-English keys, `t("English text")`, with fallback to the literal. `/user` must stay fully EN/HI. Errors translate by backend `code`.
- **Native shell:** inside the Android app, `window.print()`, `window.open()` and popups do nothing.
  - Use `utils/nativeBridge.ts` (`isInNativeShell`, `notifyNative`); the print path is `utils/printReport.ts`.
  - The bridge message types must match `App/src/bridge/nativeBridge.ts`.
- **UI:** shadcn/ui primitives live in `src/components/ui`, and tokens in `src/app/globals.css`. Make every screen mobile-first and handle loading, empty and error states (`EmptyState`, `Skeleton`).
- **Verify:** `npx tsc --noEmit -p .` and `npx eslint <files>`. Don't start a second `next dev` while the user's is running, because they share a lockfile.
