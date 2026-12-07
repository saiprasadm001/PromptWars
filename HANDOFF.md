# MarketMate AI — Execution Handoff (`HANDOFF.md`)

**Branch:** `main`  
**Current Phase:** Business Authentication & Multi-Tenant Isolation Complete

## Completed Work
- **Business Authentication & Security (`server/` & `shared/`):**
  - Added `AuthUser`, `AuthStatusResponse`, `DataMode: 'demo' | 'account' | 'live'`, `RegisterInputSchema`, and `LoginInputSchema` in `shared/types.ts` and `shared/schemas.ts`.
  - Implemented `server/src/services/authService.ts` (`crypto.scrypt` with 16-byte random salt, `crypto.timingSafeEqual`, HMAC-SHA256 signed 7-day `HttpOnly` `SameSite=Lax` cookie `mm_session`, `SESSION_SECRET` env var with ephemeral dev fallback).
  - Implemented `server/src/middleware/auth.ts` (`attachAuthUser`) and `server/src/routes/auth.ts` (`/api/auth/register`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/me`) with strict 10 req / 15 min IP rate limiting on login/register and timing-safe generic 401 errors.
  - Upgraded `server/src/services/localStore.ts` to separate `users[]`, `workspacesByUserId`, and `demoWorkspace` with legacy store migration, strict per-tenant isolation, and `dataMode: "account"` vs `"demo"`.
  - Documented `SESSION_SECRET` in `.env.example` and `README.md`.
- **Frontend Auth UX (`client/`):**
  - Built editorial `client/src/components/AuthScreen.tsx` (Sign In tab, Create Business Account tab, 1-click **Try Demo Shop** entry, conditional Google Live button only when `VITE_FIREBASE_API_KEY` is configured).
  - Updated `client/src/components/AppShell.tsx` (`MY SHOP` badge + email + **Log Out** for business accounts; `DEMO DATA` + **Sign In / Save My Shop** in Demo Mode).
  - Updated `client/src/services/apiClient.ts` (`credentials: 'include'`), `client/src/services/authClient.ts`, and `client/src/App.tsx` (`/api/auth/me` session restore on load, clean state reset on logout/switch).
- **Automated Tests & Build Verification:**
  - Added `tests/auth.test.ts` verifying `HttpOnly` cookie registration, hash non-exposure, duplicate 409, generic 401 login rejection, strict tenant isolation (Business A vs Business B vs Demo Mode), and logout clearing `/api/auth/me`.
  - `npm run typecheck && npm run test && npm run build` passed (`4` test files, `20/20` tests passing).

## Pending Tasks / Owner Actions
- None blocking local completion; set `SESSION_SECRET` in `.env` if you want login cookies to survive `npm run dev` process restarts in development.
- Optional Google Cloud Run / `firestore.rules` deployment remains available via commands in `README.md`.

## Known Bugs / Notes
- `npm run test` passed 20/20 assertions across `profitEngine.test.ts`, `schemas.test.ts`, `api.test.ts`, and `auth.test.ts`.
