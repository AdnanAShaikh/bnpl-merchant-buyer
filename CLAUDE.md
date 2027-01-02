# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

- `npm run dev` — start Vite dev server (proxies `/api` to `https://bnpl-server.onrender.com`, see [vite.config.ts](vite.config.ts))
- `npm run build` — type-check (`tsc -b`) then Vite build
- `npm run lint` — ESLint over the repo
- `npm run preview` — serve the built bundle

There is no test runner configured.

## Architecture

Single-page React + TypeScript + Vite app for a BNPL (buy-now-pay-later) platform. The same bundle serves two user roles — **BUYER** and **MERCHANT** — selected at runtime from the authenticated user's `role` field.

### Auth and role-based routing ([src/App.tsx](src/App.tsx))

The backend holds the session in an HttpOnly cookie; the client never sees the token. `App.tsx` owns the whole auth lifecycle:

1. On mount it calls `GET /api/auth/verify/bnplToken` and either hydrates `authSlice` with `setAuthUser(data.user)` or dispatches `logoutUser()`.
2. It re-verifies on every `location.pathname` change — if verification fails mid-session, it logs the user out with a toast.
3. Routes are declared conditionally based on `authUser?.role`. Buyers get `/buyer/*`, merchants get `/merchant/*`, and each role has a catch-all that redirects attempts to visit the other role's routes. Unauthenticated users get `/` → `LoginScreen` and both `/buyer/*` and `/merchant/*` redirect to `/`.

When editing routing, keep the two role branches symmetrical — adding a buyer route usually means adding the merchant counterpart and the cross-role guard redirect.

### API layer ([src/utils/apiFetch.ts](src/utils/apiFetch.ts))

All backend calls go through `apiFetch`, which:

- Prepends `VITE_API_URL` and sets `credentials: "include"` so the HttpOnly session cookie travels on every request.
- On a 401 that isn't itself an auth call, transparently hits `/api/auth/refresh/bnplToken` once (via a shared `refreshPromise` that collapses concurrent refreshes) and retries the original request.
- Treats `/auth/refresh`, `/auth/login`, `/auth/logout` as auth calls that must not trigger the refresh-and-retry loop.

Do not call `fetch` directly from slices or screens — route through `apiFetch` so credentials and the refresh cycle are preserved. When adding new auth endpoints, update the `isAuthCall` guard.

### State ([src/store/](src/store/))

Redux Toolkit with eight slices under [src/store/slices/](src/store/slices/): `auth`, `product`, `order`, `merchant`, `buyer`, `token`, `payment`, `wallet`. Async work lives in `createAsyncThunk` thunks that call `apiFetch` and return typed payloads. `payment` (buyer: order schedule, payments overview, account statement, mock checkout) and `wallet` (merchant payout ledger) are both in-memory.

`auth` is wrapped in `redux-persist` with an explicit localStorage adapter (see [src/store/store.ts](src/store/store.ts)); only the `user` field is whitelisted. The other slices are in-memory only. **`token` must never be persisted** — its `newToken` field holds the one-time raw PAT value; keeping it out of the persist whitelist is deliberate. `FLUSH/REHYDRATE/PAUSE/PERSIST/PURGE/REGISTER` are excluded from the serializable-check middleware — don't re-add them.

Use the typed hooks from [src/store/hooks.ts](src/store/hooks.ts) (`useAppDispatch`, `useAppSelector`) rather than the untyped `react-redux` ones.

Logout flow is backend-dependent: `logoutUser` (authSlice) POSTs to `/api/auth/logout/bnpl`; the reducer only clears Redux on `.fulfilled`. Cookies must be cleared server-side with matching `sameSite` attributes or the next `verify` call will re-hydrate the session.

### Screens and components

Screens are organized by role: [src/screens/buyer/](src/screens/buyer/) and [src/screens/merchant/](src/screens/merchant/), each with `Orders`, plus role-specific subtrees (`Marketplace-Products`, `MerchantList` for buyers; `Product` for merchants). Shared UI primitives (`DataTable`, `Input`, `SelectField`, `DateField`, `FileInput`, two role-specific sidebars) live in [src/components/](src/components/).

One screen serves both roles: [src/screens/settings/SettingsScreen.tsx](src/screens/settings/SettingsScreen.tsx), mounted at `/buyer/settings` and `/merchant/settings` (reached from a "Settings" item in each sidebar). It picks its layout wrapper from the authed `role` and hosts the **"Connect to Claude"** flow — generate / list / revoke Personal Access Tokens (`token` slice → `/api/pat`) and the setup guide for Claude's custom connector. The MCP connector URL is a single `MCP_CONNECTOR_URL` constant at the top of the screen (overridable via `VITE_MCP_URL`). The raw token is revealed once in a modal and then cleared from Redux via `clearNewToken` — never persisted, never re-fetchable.

Money screens (buyer repayments / merchant payouts) are backed by the server's installment-payment feature — see `../documentation/installment-payments-and-ledgers.txt`:
- Buyer **Payments** (`/buyer/payments`, `BuyerPaymentsScreen`): a **Due** tab (pay the next installment per active order via the mock checkout) and a **Statement** tab (account ledger from `/api/payment/statement`). The per-order `RepaymentSchedule` card also appears in the buyer order view.
- Merchant **Wallet** (`/merchant/wallet`, `MerchantWalletScreen`): real payout ledger from `/api/wallet` (was a hardcoded demo stub).
- Both **dashboards** are driven by real data (no demo constants): the buyer dashboard from orders + statement + payments overview + `creditLimit` from `/api/buyer/me`; the merchant dashboard from orders + wallet + buyers. Listing tables render clickable id / reg-no / plan-name links to the relevant view/edit screens (blue + underline).
- Recharts donut **center labels** are rendered as an absolutely-positioned overlay over the chart container (not the `<Pie label>` prop), because recharts only positions a Pie label after its animation finishes, making the number appear late. Keep this pattern for any future center-labelled pie.

UI stack: MUI v9 + Emotion + Tailwind v4 (via `@tailwindcss/vite`), `recharts` for charts, `react-toastify` for notifications, `@mui/x-date-pickers` + `date-fns` for dates.
