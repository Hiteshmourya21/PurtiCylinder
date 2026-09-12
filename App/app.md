# PurtiCylinder App — Architecture (Current State)

_Last documented: 2026-09-12. This reflects the codebase as it exists today, not the target architecture._

## 1. Tech Stack

| Concern | Choice |
|---|---|
| Framework | Expo SDK 52 (managed workflow), React Native 0.76.9, React 18.3.1 |
| Language | JavaScript (no TypeScript) |
| Navigation | `@react-navigation` v7 — `native-stack` (root) + `bottom-tabs` (role-based tab bars). `drawer` and `stack` packages are installed but unused. |
| Server state | `@tanstack/react-query` v5 |
| Global state | React Context only (`AuthContext`, `LanguageContext`) — no Redux/Zustand |
| HTTP | `axios` with interceptors |
| Local storage | `@react-native-async-storage/async-storage` (token, user, language) |
| Charts | `react-native-chart-kit` + a hand-rolled SVG chart in `UserDashboardScreen.js` |
| Notifications | `react-native-toast-message` (actually rendered) **and** a custom `NotificationManager` singleton (dead — its provider is never mounted) |
| Build/deploy | `eas.json` — EAS Build profiles for development/preview/production Android APKs; `expo-updates` configured with a real EAS project ID |
| Installed but unused anywhere in `src/` | `react-native-maps`, `expo-location`, `jwt-decode`, `lucide-react-native`, `react-native-vector-icons`, `@react-native-community/masked-view`, `@react-navigation/drawer`, `@react-navigation/stack` |

`package.json`'s `"name"` is still `"mallyatra"` — a leftover from an unrelated prior project (a mall app); `app.json` correctly identifies the app as PurtiCylinder.

## 2. Managed vs Bare Workflow

This is an **Expo-managed project** with a checked-in `expo prebuild` output. `android/` exists and is committed to git (Expo-generated boilerplate, package `com.hitesh_mourya.purticylinder`, no hand-written native modules) — treat it as disposable generated output, not a hand-maintained bare RN project. No `ios/` folder exists; iOS is still purely config-driven via `app.json`. For planning purposes, all real functionality lives in JS under `src/`.

## 3. Folder Structure

```
App/
  App.js                     root: providers + role-based navigation
  index.js                   Expo entry (registerRootComponent)
  app.json / eas.json        Expo config / EAS Build profiles
  android/                   generated prebuild output, checked into git
  assets/
    icon.png, adaptive-icon.png, splash-icon.png, favicon.png, image.png, logo.png
    brand/                    brand.png, brandBanner.png
    mall/                     m1-m9.jpg, n1.jpg, 4.jpg, activities.png — leftover from the prior "mallyatra" app, unrelated to this domain
    Offer_images/             4 numbered jpgs + generic stock images, not referenced by any screen
    Ecom Cert.pdf, ecom front.pdf   business/compliance PDFs sitting inside the asset folder, not referenced anywhere — likely misplaced
  src/
    api/
      api.js                  axios instance + interceptors
      services.js              per-endpoint wrapper functions + react-query cache keys
    context/
      AuthContext.js           auth state, login/logout, session persistence
      LanguageContext.js       i18n (en/hi), flat key→string dictionaries, AsyncStorage-persisted
    components/
      AnimatedCard.js          fade/slide/scale/pulse animation wrappers
      NotificationManager.js   custom singleton toast system — dead code, provider never mounted
    screens/
      LoginScreen.js
      DashboardScreen.js, OrdersScreen.js, OrderHistoryScreen.js, ProfileScreen.js,
      SingleOrderScreen.js, CustomerDetailScreen.js        (delivery agent flow)
      User/
        UserDashboardScreen.js, UserOrdersScreen.js, UserProfileScreen.js   (consumer flow)
```

## 4. Roles & Screens

Only **two roles** exist: `delivery_agent` and `consumer` — no admin role/screens anywhere in this app (admin lives in the separate web `frontend/`).

**Delivery Agent** (bottom tabs: Dashboard / Orders / History / Profile):
- `DashboardScreen.js` — stats, weekly delivery chart, full customer list (→ `CustomerDetail`).
- `OrdersScreen.js` — assigned orders list (→ `SingleOrder`).
- `OrderHistoryScreen.js` — completed orders grouped by date.
- `ProfileScreen.js` — profile, delivery stats, truck inventory grid, pickup/drop inventory form, logout.
- `SingleOrderScreen.js` — order detail, call/navigate customer, payment breakdown/history, delivery-update form, status transitions.
- `CustomerDetailScreen.js` — customer's filled-cylinder inventory, pickup form.

**Consumer** (bottom tabs: Dashboard / Orders / Profile):
- `UserDashboardScreen.js` — welcome banner, stat cards, credit balance, custom SVG charts, cylinder-type breakdown, recent orders.
- `UserOrdersScreen.js` — place-order form + order history.
- `UserProfileScreen.js` — profile, filled-cylinder inventory, agency info, settings (language toggle, non-functional notification switch, placeholder help/about).

Shared stack screens (`SingleOrder`, `CustomerDetail`) are registered globally regardless of role, though only meaningfully reachable from the agent flow.

## 5. API Layer

`src/api/api.js` — axios base URL is **hardcoded** to the production Railway URL, with three other candidate URLs left commented out (localhost, LAN IP, two other hostnames) — evidence of unstable backend-environment history. Request interceptor attaches `Authorization: Bearer <token>` from AsyncStorage. Response interceptor clears AsyncStorage on 401 but never forces a navigation/state update — a stale screen can persist until the next query/navigation triggers a re-check.

`src/api/services.js` centralizes delivery-agent and customer(agent-facing) endpoints plus `queryKeys`, but the **consumer screens bypass this file** and call `api.get/post` inline with hardcoded paths (`/users/dashboard`, `/users/orders`, `/users/profile`, `/users/order`) — an inconsistency to normalize during migration. `queryKeys.customer` and `queryKeys.customerDetails` are referenced by screens but never defined in `services.js` (silently become `undefined` cache keys).

## 6. State Management

- **`AuthContext.js`** — `isAuthenticated`, `user`, `loading`, `error`; `login(email, password)` (the `role` argument passed from `LoginScreen` is silently dropped — real role comes back from the backend); `logout()`; persists token+user to AsyncStorage; sets/clears the axios default header; restores session on mount.
- **`LanguageContext.js`** — `language` (`en`/`hi`), `setLanguage`, flat `translations` dictionary hardcoded in the file, persisted to AsyncStorage. Only consumed by the three consumer screens — delivery-agent screens hardcode English inline.
- No cart/order-draft context, no theme context, no real push-notification context.

## 7. Navigation

Single root in `App.js`: `QueryClientProvider` → `SafeAreaProvider` → `AuthProvider` → `LanguageProvider` → `AppNavigator` + global `<Toast/>`. `AppNavigator` shows a spinner while `loading`, an unauthenticated stack (`LoginScreen` only) when logged out, or an authenticated stack (`DeliveryTabs` or `ConsumerTabs` chosen by `user.role === "delivery_agent"`, plus `SingleOrder`/`CustomerDetail` pushed on top) when logged in. No deep linking.

## 8. Authentication Flow

1. `LoginScreen.js` — email/password fields **pre-filled with hardcoded dev credentials** (`hitesh@delivery.com` / `123456`), plus a cosmetic "Account Type" selector that has no real effect (see AuthContext note above).
2. `AuthContext.login()` → `POST /auth/login`, persists token+user, sets axios header.
3. Session restore on app start from AsyncStorage.
4. Logout clears AsyncStorage + axios header.
5. No token refresh, no signup screen (users must be pre-provisioned server-side), no forgot-password handler (button exists, no handler wired).

## 9. Known Gaps / Placeholder Code

- Role selection at login is cosmetic; real role comes from the server.
- `queryKeys.customer` / `queryKeys.customerDetails` referenced but undefined — silent cache-key bugs.
- Consumer screens bypass the `services.js` API layer.
- 401 handling clears storage but doesn't force logout navigation.
- Two parallel toast/notification systems — the custom one (`NotificationManager`) is entirely dead since its provider is never mounted.
- Hardcoded dev login credentials shipped in `LoginScreen.js`.
- Multiple stale, commented-out backend URLs in `api.js`.
- Dead dependencies (see tech stack table).
- `package.json` name still says `"mallyatra"`; `assets/mall/` and `assets/Offer_images/` are leftovers from that unrelated prior app.
- Settings screens are placeholders ("coming soon" toasts); the notification `Switch` has no handler; "Help & Support"/"About" have no navigation target.
- No error boundary / global crash handling.
- Business PDFs (`Ecom Cert.pdf`, `ecom front.pdf`) sitting inside `assets/`, untracked and unreferenced — likely misplaced.

## 10. Migration Note

Everything here is plain JS UI logic on top of a REST API — no native module is actually exercised in practice (maps/location are dead code), so folding this functionality into a webview-hosted web app is very feasible. What needs to carry over: the axios base-URL + Bearer-token pattern, the full endpoint list in `services.js` (plus the three inline `/users/*` calls that should be normalized into it), the two-role branching logic that drives tab/screen selection, the react-query cache-key setup (fixing the undefined-key bugs), and the `en`/`hi` translation dictionary from `LanguageContext.js`.

---

_See `futureImprovement.md` at the repo root: this app's screens/logic are planned to move into the unified web frontend (as user + delivery portals), with the `App/` project becoming a thin WebView shell modeled on `Refrence/MeraDhandaApp` — done last, once the web frontend is ready._
