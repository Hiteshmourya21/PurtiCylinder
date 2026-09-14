# Mail (Configurable Provider) + Onboarding Email + Change Password

**Date**: 2026-09-15

## What was being built or changed

First of the two remaining "core module and setup" pieces (mail, then push notifications) before the user moves to monetization features. Scope confirmed by the user: mail must be provider-swappable (Brevo free tier is the first implementation, not a hardcoded assumption), an onboarding email on account creation carrying credentials + a role-specific portal login link, and a change-password feature added to Settings/Account for all three portals (admin/delivery/user).

## What was implemented

### Backend: mail adapter (`backend/src/common/mail/`)
- `MailProvider` interface + `MAIL_PROVIDER` DI token, same shape as the repository pattern from `backend.md` §17.
- `BrevoMailProvider` — a plain `fetch` POST to Brevo's transactional email REST API (no SDK dependency justified for one endpoint).
- `ConsoleMailProvider` — logs instead of sending; the default whenever `MAIL_PROVIDER` isn't set to `brevo`, so a fresh checkout never hard-fails or accidentally emails someone.
- `MailModule`'s `useFactory` picks the implementation from config — the entire "swap provider later" story is one new class + one new `switch` case.
- `MailService.sendOnboardingEmail()` never throws — wrapped internally, logs a warning on failure. A mail problem must never break account creation, mirroring `NotificationsService.create()`'s realtime-emit discipline.
- New config: `frontendBaseUrl` (`FRONTEND_BASE_URL` env var) and `mail.{provider,brevoApiKey,fromEmail,fromName}`.

### Backend: onboarding email call sites
- `AuthService.registerAgency()` / `createAgencyForPlatform()` — both share `provisionAgency()`, but the email is sent **after** `unitOfWork.runInTransaction(...)` resolves, not from inside `provisionAgency` itself. This was a deliberate change from the original plan (which said only `registerAgency`): sending from inside the transaction would risk emailing a "welcome" message for an account that a later step in the same transaction then rolls back. `createAgencyForPlatform` (the utility portal creating an agency+admin on someone else's behalf) needed this too, arguably more than self-serve signup — the platform admin sets a password on someone else's behalf, and email is the only way that new admin ever learns it.
- `UsersService.createTenantUser()` (delivery agent / consumer creation) — not transactional, so sending right after the create succeeds is safe as-is.
- Role → login path mapping lives in `MailService`, not hardcoded per call site: `admin`→`/admin/login`, `delivery_agent`→`/delivery/login`, `consumer`→`/user/login`, prefixed with the new `frontendBaseUrl` config.

### Backend: change password
- `PATCH /users/me/password`, no `@Roles` restriction (every role can change their own).
- `UserRepository` gained `findByIdWithPassword`/`setPasswordHash`, mirroring the existing `findByEmailWithPassword`/`setSessionTokens` shapes exactly.
- `UsersService.changePassword()`: `bcrypt.compare` the current password before allowing the change, same as login's verification.

### Frontend
- One shared dumb component, `src/components/ChangePasswordForm.tsx` (current/new/confirm fields, client-side length + match validation, calls an injected `onSubmit`) — avoids writing the same form three times while each portal still owns its own API call via its own `useApiMutation` variant.
- Three thin hooks (`useChangePasswordApi`/`useUserChangePasswordApi`/`useDeliveryChangePasswordApi`), each `PATCH`ing the same `/users/me/password` endpoint through that portal's own mutation factory.
- Wired in: admin gets a new "Account" tab in `SettingsPage.tsx` (it had no self-profile page at all before this); user/delivery get a new `Card` in their existing `UserAccountForm.tsx`/`DeliveryAccountForm.tsx`.

## Problems encountered

- **A near-miss with a real secret**: mid-session, the user pasted a real Brevo API key directly into `backend/.env.example` (the checked-in template file, not the gitignored `backend/.env`) — this repo has a documented prior "rotate leaked secrets" incident from exactly this class of mistake. Caught it via the file-changed-on-disk system reminder, verified `.env.example` is tracked by git while `.env` is gitignored, and confirmed before continuing that the value had already been corrected (moved to `.env`) rather than fixing it myself preemptively.
- The usual CRLF-vs-LF `eslint --fix` fallout when linting whole directories instead of just the touched files — same as the sockets session. Fixed and then reverted the handful of files that turned out to have zero real diff (`git diff --stat` confirmed empty) to keep the commit focused.
- The live-test script assumed NestJS returns `200` for a successful `POST` — it actually returns `201` by default with no `@HttpCode` override. The script's assertions were wrong, not the backend; the actual behavior (password rejected/accepted correctly, login only works with the new password) was confirmed correct by reading the actual statuses/log output.

## Important discovery during verification

The user had already configured **real, live Brevo credentials** in `backend/.env` (`MAIL_PROVIDER=brevo` + a real API key) before this live test ran — so the end-to-end verification actually exercised the real `BrevoMailProvider` path, not the console fallback it was designed to use for safe testing. All three onboarding emails (admin/delivery-agent/consumer, to fake `@example.com` addresses — no real mailbox, zero real-world side effect beyond trivial API quota use) sent successfully with no errors. This is better verification than planned, just worth noting since it wasn't the intended safe-by-default path.

## Tests/build/verification performed

- `tsc --noEmit` + `nest build` clean (backend); `tsc --noEmit` + `eslint` clean (frontend, all touched files).
- Live end-to-end on a standalone instance (port 5099, stopped afterward): registered a throwaway agency (admin onboarding email sent via real Brevo), created a delivery agent and a consumer (their onboarding emails also sent), then verified change-password fully: wrong current password rejected with `INVALID_CURRENT_PASSWORD`, correct flow succeeds, and a subsequent login attempt with the old password fails (401) while the new password succeeds — confirming the hash was actually updated, not just accepted.

## Follow-up: template redesign + password generator (2026-09-15, later same day)

User shared a reference screenshot of a real onboarding email (a different product) and asked for the same look — branded header, welcome heading, credentials shown as plain text (no "Accept Invitation" button, just the link), footer with a support contact and copyright. Rewrote `templates/onboarding-email.ts`'s HTML/text output to match that structure, using colors sampled from the product's actual `Logo.png` (dark navy header, blue links).

**Did not embed the actual logo image**: `Logo.png` is 1.5MB at 1403×1536 — far too large to inline as base64 in a transactional email (bloats every single send, risks Gmail's clip-at-102KB truncation) and there's no asset-hosting pipeline yet to serve a small optimized version from a URL. Used a text wordmark in the brand navy color instead — the reference screenshot's own header does the same (plain bold text, not a logo graphic), so this doesn't compromise the intended look. Flagged as swappable later once a properly-sized hosted logo exists.

Also added `MailService`/`renderOnboardingEmail`'s new `supportEmail` field, sourced from the existing `MAIL_FROM_EMAIL` config rather than a new required env var — reused, not duplicated.

**Frontend**: added a "generate password" button (`generatePassword()` util — excludes ambiguous characters, sent over HTTPS and bcrypt-hashed immediately same as any admin-typed password) plus a show/hide toggle to `CreateTenantUserDialog.tsx` (the admin's create-delivery-agent/create-customer form), so an admin can fill a strong temp password in one click instead of typing one.

**Caught a real secret-leak risk mid-task**: the user had added two real credential files to the working tree — `backend/cylinder-khata-fcm.json` (a genuine Firebase service-account private key — confirmed by checking its top-level JSON keys, not its values) and `App/android/app/google-services.json` — and **neither was gitignored**. Added `*firebase*.json`/`*fcm*.json` patterns to `backend/.gitignore` and `android/app/google-services.json` to `App/.gitignore` before touching anything else, verified via `git check-ignore` that both are now excluded, and confirmed no legitimate same-named file exists that the new patterns would wrongly shadow. This repo already has one prior "rotate leaked secrets" commit in its history from exactly this class of mistake.

Verified live again (standalone instance, `MAIL_PROVIDER=console` override so this test didn't consume real Brevo quota): registered a fresh throwaway agency, confirmed the console-logged text version renders with the correct subject, agency name, credentials, login link, and support contact.
