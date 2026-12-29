# EI Freight / Spider — Project Guide (`GEMINI.md`)

Unified B2B Freight Quotation & Logistics Management Platform (Sea · Air · Road — Import & Export).
In the UI and Figma handoff, the brand name is always **`Spider`** (in both English and Arabic; do not translate or transliterate it).

---

## Monorepo Structure

```text
ei-freight/
├── .github/workflows/ci.yml  # CI/CD: Web, Playwright E2E, Backend, Rules, Auto Deploy gh-pages + Firebase Hosting
├── .firebaserc               # Default Firebase project alias (ei-freight)
├── firebase.json             # Firebase Hosting config (SPA rewrites, cache & security headers)
├── docs/                     # Specs & review logs (EI_Freight_Form_Logic_v3.md, FIGMA_REVIEW.md)
├── web/                      # React 18 + Vite 5 + TypeScript + Tailwind CSS v3 + Three.js + Firebase + Sentry
├── backend/                  # Firebase Cloud Functions v2 (firebase-functions v7, Node 22, TS),
│                             # Firestore/Storage rules, composite indexes & rules unit tests
└── mobile/                   # Flutter (Dart 3.3+, BLoC, GoRouter, GetIt, Firebase)
```

- **Firebase Project ID**: `ei-freight` (region: `europe-west1`)
- **Sentry Projects** (org: `elnazer`): `spider-web` (`javascript-react`), `spider-backend` (`node`)
- **Live Web App (GitHub Pages)**: `https://ahmadaboelghet.github.io/ei-freight/`
- **Repository**: `https://github.com/ahmadaboelghet/ei-freight.git`

---

## New Machine / Laptop Quickstart

1. **Prerequisites**: Node.js 22, Git (optional: Flutter for `mobile/`; Java 21+ only needed to run the local Firestore Rules emulator).
2. **Clone & Install Dependencies**:
   ```bash
   git clone https://github.com/ahmadaboelghet/ei-freight.git
   cd ei-freight
   cd web && npm install
   cd ../backend/functions && npm install
   ```
   For local Playwright E2E tests:
   ```bash
   cd web && npx playwright install chromium
   ```
3. **Environment Templates** (never commit real keys, DSNs, or tokens — all `.env.local` / `.env.*` except `.env.example` and `.sentryclirc` are gitignored):
   - **Web**: copy `web/.env.example` → `web/.env.local` and fill `VITE_FIREBASE_*` + `VITE_SENTRY_DSN` (leave `SENTRY_AUTH_TOKEN` unset locally unless testing source map uploads).
   - **Backend (Emulator)**: copy `backend/functions/.env.example` → `backend/functions/.env.local` and fill `SENTRY_DSN`.
   - **Backend (Production Deploy)**: copy `backend/functions/.env.example` → `backend/functions/.env.ei-freight` and fill `SENTRY_DSN`, `SENTRY_ENVIRONMENT=production`, and `SENTRY_RELEASE=spider@<short-sha>`.
4. **Optional CLI Auth** (only needed on a new laptop if deploying manually or managing GitHub/Sentry):
   - `gh auth login`
   - `firebase login`
   - `sentry auth login`

---

## Architecture & Conventions

### 1. Web (`web/`)
- **Entry & Performance**:
  - Official 3D Globe landing page (`src/pages/landing/LandingPage.tsx`) lazily loads the Three.js WebGL driver (`src/pages/landing/globe/driver.js`, split into `three-vendor` chunk in `vite.config.ts`). SEO assets live in `web/public/robots.txt`, `web/public/sitemap.xml`, and `web/index.html`.
  - Never add static runtime imports of `firebase/firestore`, `firebase/functions`, `firebase/storage`, or `@sentry/react` to the landing page path. Use lazy loaders from `src/config/firebaseApp.ts` (lightweight Auth), `src/config/firebase.ts` (full SDK), and `src/config/sentry.ts` (async Sentry loader).
  - `DashboardPage.tsx`, `ClientDashboard.tsx`, and `AdminDashboard.tsx` all lazy-load role dashboards, workspace tabs, panels, and modals (`AdminTeamPermissionsTab` RBAC matrix, `AdminRfqSourcingPanel`, `AdminRfqCommercialExecutionPanel`, `AdminAssistedRfqModal`, etc.) using `Suspense` fallbacks / shimmer skeletons.
- **Sentry Observability (`src/config/sentry.ts`)**:
  - Dynamically imports `@sentry/react` v11 into a dedicated `sentry` chunk (`vite.config.ts` `manualChunks`) and initializes once from `src/main.tsx`.
  - Complete no-op when `VITE_SENTRY_DSN` is unset (keeps CI Playwright E2E isolated and silent).
  - Privacy-first double-blind settings: `dataCollection` disables `userInfo`, `cookies`, `httpHeaders`, and `httpBodies`; Session Replay uses `maskAllText: true` and `blockAllMedia: true` (`0.1` session / `1.0` on-error); `tracesSampleRate` is `1.0` in dev / `0.1` in prod; structured logging available via `logSentry` / `Sentry.logger`.
  - `src/components/ui/ErrorBoundary.tsx` forwards caught render crashes via `captureSentryException`.
  - `vite.config.ts` sets `build.sourcemap: "hidden"` and conditionally enables `@sentry/vite-plugin` only when `SENTRY_AUTH_TOKEN` is set (associates `release.name` with `VITE_SENTRY_RELEASE` and deletes `./dist/**/*.map` after upload).
- **Pagination (End-to-End)**:
  - Shared helpers/UI: `src/utils/pagination.ts`, `src/hooks/usePagination.ts`, and `src/components/ui/PaginationBar.tsx` wired across all 4 workspaces (`Client`, `Admin`, `Operations`, `Provider`).
  - Progressive live Firestore window (`maxLimit` / `onMeta`) plus cursor pagination (`fetchRfqsCursorPage`) in `src/services/rfq/subscriptions.ts`, backed by composite indexes in `backend/firestore.indexes.json`.
- **Testing**:
  - Unit tests (`npm test`): Node test runner over `src/__tests__/*.test.ts` (30 tests, covering Form Logic v3.0, pagination, Double-Blind projections, and Team & Permissions RBAC).
  - E2E tests (`npm run test:e2e`): Playwright (`web/playwright.config.ts`, `web/e2e/full-freight-lifecycle.spec.ts`) covering Landing EN/AR RTL, blocked account error, and full 6-stage double-blind lifecycle (`Client → Admin Dispatch → Provider Quote → Admin 10% Freight-Only Markup & Shortlist → Client Select → Execution, Departed Tracking & Sea B/L Release`).
- **Client Shell (`AppLayout.tsx` & `src/pages/dashboard/client/`)**:
  - `home/` — Hero with 4 stage folders, request cards, sidebar, top header & footer.
  - `my-requests/` — Summary banner, stage tabs, filters, view switcher.
  - `offers/` — Curated "Offers for you" feed (`respondToCuratedOffer`).
  - `request-detail/` — Offer comparison, Gantt schedule, confirm/clarify/decline/cancel dialogs.
  - `new-request/` — Multi-step popup rendered via `createPortal(..., document.body)` at `z-[999]`.
  - `account/` — Company profile, shipping preferences (View/Edit modes), document uploads.
  - `shared/` — `ClientSystemStates.tsx` (error panels, banners, spinner, shimmer skeletons).
- **GPU & Rendering Performance**:
  - Do **not** wrap dozens of dashboard cards in simultaneous `backdrop-blur-*` over a `fixed` image background. The client shell uses `.spider-client-fast-glass` in `src/index.css` to keep scrolling and interactions at 60/120 FPS.
  - Avoid putting `z-*` on `<main>` in `AppLayout.tsx` so modals are never trapped beneath the footer.
- **Modals & Portals**:
  - Render full-screen modals/overlays via `createPortal(..., document.body)` and explicitly preserve `dir={isArabic ? "rtl" : "ltr"}`.
- **Real vs. Demo Account Isolation**:
  - Real authenticated Firebase users (`Boolean(firebaseUser)`) must **only** see their own Firestore data (start clean with 0 requests, 0 notifications, and `2/2` monthly allowance if `monthlyShipmentLimit` is `0` or unset).
  - Never merge `FIGMA_CLIENT_HOME_REQUESTS` or `INITIAL_CLIENT_LIVE_NOTIFICATIONS` into real Firebase accounts.
  - Demo accounts (`!firebaseUser`) use local showcase data without Firestore round-trips.
- **Bilingual Support (EN LTR + AR RTL)**:
  - Every new UI string must support both English and Arabic via `useLanguage()` (`t(en, ar)` / `isArabic`).
  - Use logical Tailwind properties (`ps-`, `pe-`, `start-`, `end-`, `text-start`) so RTL mirrors automatically.
  - Fonts: `Cairo` (Arabic) and `Plus Jakarta Sans` (English), loaded non-blocking in `index.html`.
- **Countries Catalog**:
  - Always import from `src/features/auth/domain/countries.ts` (`ALL_WORLD_COUNTRIES`, 195+ ISO-3166-1 countries with `Intl.DisplayNames` EN/AR names and E.164 calling codes). Do not hardcode short country arrays.
- **Backend Adapter**:
  - Client-side Cloud Function and Storage calls go through `src/services/clientBackendService.ts`.
  - Scoped Firestore RFQ listener in `src/services/rfq/subscriptions.ts` accepts `clientUid` to query `where("client", "==", clientUid)` with `limit(50)` (progressive window) and skip seeding.

### 2. Backend (`backend/`)
- **Runtime & SDK**: Node.js 22, TypeScript (`sourceMap: true` in `tsconfig.json`), `firebase-functions@^7.4.1`, `firebase-admin@^12.0.0`, `@sentry/node@^11.29.0`.
- **Clean Architecture** inside `backend/functions/src/`:
  - `instrument.ts` — Sentry Node.js init (imported **first** in `src/index.ts`); guarded by `SENTRY_DSN` so Jest tests and unconfigured CI stay clean/offline; `dataCollection` disables PII/cookies/headers/bodies; `tracesSampleRate`: `1.0` in emulator/dev, `0.1` in prod. (Native `@sentry/profiling-node` intentionally omitted for clean Cloud Functions/CI portability.)
  - `utils/callable.ts` — Shared `DEFAULT_CALLABLE_OPTIONS` (`region: "europe-west1"`, `maxInstances: 10`, `enforceAppCheck: false` until Firebase App Check is enabled) and auth/RBAC guards (`requireUid`, `requireActiveCaller`, `requireRole`, `requireAdminOrStaff`).
  - `controllers/` — Thin `onCall` (`europe-west1`) handlers: auth, role check, validation, delegate to service.
  - `services/` — Business logic, Firestore transactions, notifications, immutable `auditLog` writes; includes `email.adapter.ts` (ready to connect Resend/SendGrid API key).
  - `validators/` — Strict input sanitization and typed validation outcomes.
  - `repositories/` — Firestore persistence helpers (e.g., `user.repository.ts`).
  - `models/firestore.types.ts` — Canonical schema interfaces.
- **Exported Cloud Functions v2 (29 total in `src/index.ts`)**:
  - Auth & Profile (5): `registerAccount`, `reviewAccount`, `updateShippingPreferences`, `getMyProfile`, `listPendingProviders`
  - Shipments & RFQs (2): `createShipment`, `createRfqRequest`
  - Client Lifecycle (7): `selectClientOffer`, `requestOfferClarification`, `declineAllOffers`, `cancelClientRequest`, `respondToCuratedOffer`, `attachCompanyDocument`, `markNotificationsRead`
  - Provider & Double-Blind Lifecycle (7): `dispatchRfqToProviders`, `submitProviderQuote`, `withdrawProviderQuote`, `sendShortlistedOffersToClient`, `startProviderFinalCall`, `updateProviderShipmentTracking` (staff-only, Sea-only B/L), `submitProactiveProviderOffer`
  - Client Amendments (3): `requestClientAmendment`, `submitClientAmendment`, `reviewClientAmendment`
  - Team & Permissions RBAC (5): `listTeamAndPermissions`, `saveStaffRole`, `deleteStaffRole`, `createStaffAccount`, `updateStaffAccountPermissions`
- **Security Rules, Indexes & Tests**:
  - `backend/firestore.rules`: Deny-by-default; splits RBAC into `isAdmin()`, `isOperations()`, and `isAdminOrStaff()`; `/users` creation is server-only via `registerAccount`; users cannot mutate `role`, `status`, review metadata, or RBAC fields (`staffRoleId`, `clientScope`, `assignedClientIds`, `customPermissions`); `/staffRoles/{roleId}` allows Admin/Staff read and server-only write; `/rfqs/{rfqId}` allows clients to update only shortlisted offer decisions and `amendmentRequest`/`amendmentAuditTrail`, and limits Operations to tracking, amendment reviews, and usage counters; `/notifications` is server-only create/delete; includes rules for `providerRfqs`, `curatedOffers`, `users/{uid}/curatedOfferResponses`, `clarifications`, `notifications`, and `auditLog`.
  - `backend/firestore.indexes.json`: 4 composite indexes supporting paginated RFQ queries.
  - `backend/rules-tests/firestore.rules.test.mjs`: Emulator unit tests for Firestore Security Rules (including `/staffRoles` and protected `/users` RBAC fields; executed in CI).
  - `backend/storage.rules`: Document uploads restricted to `users/{userId}/documents/{fileName}` (PDF/PNG/JPG/WEBP, max 10 MB).

### 3. Mobile (`mobile/`)
- Flutter client using `flutter_bloc`, `go_router`, `get_it`, `dartz`, `firebase_core`, `firebase_auth`, and `cloud_functions`.
- Shares the same `ei-freight` Firebase backend and `europe-west1` callable functions.

---

## Common Commands

### Web (`cd web`)
```bash
npm install
npm run dev          # Local Vite dev server
npm run type-check   # tsc --noEmit
npm run lint         # ESLint (--max-warnings 0)
npm test             # Unit tests (30 tests via node --test)
npm run build        # tsc && vite build -> dist/ (hidden sourcemaps)
npm run test:e2e     # Playwright E2E suite (2 full-lifecycle tests)
npm run preview      # Preview production build
```

### Backend (`cd backend`)
```bash
cd functions && npm install && npm run build   # Compile Cloud Functions TS (+ .js.map)
cd functions && npm run lint                   # ESLint
cd functions && npm test                       # Jest unit tests (48 tests / 7 suites)
cd .. && firebase deploy --only firestore:rules,firestore:indexes,storage,functions
# Firestore Rules emulator tests (requires Java 21+):
firebase emulators:exec --project demo-ei-freight --only firestore "node rules-tests/firestore.rules.test.mjs"
```
Local emulator ports (`backend/firebase.json`): Auth `9099`, Functions `5001`, Firestore `8080`, Storage `9199`, UI `4000`.

### Mobile (`cd mobile`)
```bash
flutter pub get
flutter run
flutter test
```

---

## Git, CI/CD & Deployment Workflow

- **`main`**: Full monorepo (`web/`, `backend/`, `mobile/`, `.github/workflows/ci.yml`).
- **`web`**: Optional subtree branch containing only `web/` contents.
- **`gh-pages`**: Compiled `web/dist/` static output (with `404.html` copied from `index.html`, **zero `.map` files**).
- **Never commit** `web/.env.local`, `backend/functions/.env`, `backend/functions/.env.*` (except `.env.example`), `web/.env.sentry-build-plugin`, or `.sentryclirc`.

### Automated CI/CD (`.github/workflows/ci.yml`)
Runs on every push / PR to `main` (and manual `workflow_dispatch`):
1. **`web`**: `type-check` → `lint` → `test` (30 unit tests) → `build`
2. **`web-e2e`**: Builds with isolated dummy `VITE_FIREBASE_*` config (Sentry disabled) and runs Playwright E2E suite
3. **`backend`**: `build` → `lint` → `test` (48 Jest tests)
4. **`firestore-rules`**: Runs `backend/rules-tests/firestore.rules.test.mjs` against the Firestore emulator
5. **`deploy-web`** (only on push to `main` or `workflow_dispatch`, gated on `web` + `web-e2e`):
   - Computes `SENTRY_RELEASE=spider@<short-sha>`
   - Builds production web bundle and uploads hidden source maps to `elnazer/spider-web` via `@sentry/vite-plugin`
   - Strips any residual `*.map` files (fails if any remain) and copies `index.html` → `404.html`
   - Publishes `web/dist` to `gh-pages` as `github-actions[bot]`
   - Deploys `web/dist` to Firebase Hosting when optional secret `FIREBASE_SERVICE_ACCOUNT_EI_FREIGHT` is configured

**Configured GitHub Actions Secrets** (names only; never store values in the repo):
`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, `VITE_FIREBASE_MEASUREMENT_ID`, `VITE_SENTRY_DSN`, `SENTRY_AUTH_TOKEN` (`org:ci` scoped), and optional `FIREBASE_SERVICE_ACCOUNT_EI_FREIGHT` (for Firebase Hosting auto-deploy).

### Manual Backend Deploy & Sentry Source Maps
Backend functions and rules are tested automatically in CI, and deployed intentionally when ready:
```bash
cd backend && firebase deploy --only functions
# Upload matching backend source maps to Sentry (replace <sha> with current commit):
sentry sourcemap upload elnazer/spider-backend backend/functions/lib --no-rewrite --release spider@<sha> --wait
```
(Optional) Sync `web` subtree branch if needed:
```bash
SPLIT_WEB=$(git subtree split --prefix=web)
git branch -f web "$SPLIT_WEB"
git push origin web
```

### Pending Optional Production Toggles
1. **Firebase App Check**: Configure reCAPTCHA Enterprise / App Attest on Web & Mobile, then flip `enforceAppCheck: true` in `backend/functions/src/utils/callable.ts`.
2. **Transactional Email Provider**: Wire a Resend or SendGrid API key into `backend/functions/src/services/email.adapter.ts`.

---

## Business Logic & Domain Rules (Figma Source of Truth)

### 1. Accounts, Registration & Auth States
- **Brand Name**: Always **`Spider`** in both EN and AR (never translate or transliterate).
- **Client Account Types**: `Individual`, `Logistics Freelancer`, `Business` (in that order). A Logistics Freelancer registers with the Individual form, then uses the Business request form inside the app.
- **Provider Categories**: `Freight Forwarder`, `Carrier`, `Booking Agent`, `NVOCC`, `Consolidator`.
- **Registration & Validation Rules**:
  - First name and last name are separate required fields on every registration form.
  - Phone is required; WhatsApp is optional. Each number keeps its own E.164 calling code (`ALL_WORLD_COUNTRIES`).
  - **Business client**: company documents are optional at sign-up. Client can create requests and receive offers, **but cannot select an offer until the file is complete**.
  - **Service provider**: all verification documents and the signed agreement are required at sign-up; offers stay locked until approved.
  - **Shipping preferences**: optional at registration, editable in Account (`Import` / `Export` / `Both`, modes `Sea` / `Air` / `Road`, countries per direction). Used by Admin to suggest clients for provider-initiated offers.
  - **Auth UX states**: preserve entered values on validation errors; disable submit + show loading label while pending to prevent duplicate requests; show per-document upload errors with reselection while preserving successful uploads.
  - **Internal Staff Accounts (`staff` / `operations`, `admin` / `super_admin`)**: self-registration is strictly blocked by `user.validator.ts`. Provisioned via Firebase Console / Admin SDK by setting `role: "staff"`, `internalRole: "operations"`, `status: "approved"` on `/users/{uid}`.

### 2. Modes, Stages & Double-Blind Matching
- **Modes**: `Sea`, `Air`, and `Road` only. **No Multimodal mode** in the UI.
- **Cargo Options**: `"Overweight cargo"` is a checkbox; no Oversized / Heavy Lift option.
- **Internal Lifecycle Stages (7)**: `Request (REQ)` → `RFQ (RFQ)` → `Offer (OFF)` → `Quotation (QUO)` → `Approved (APR)` → `In Progress / Running (RUN)` → `History (HIS)`.
- **Client-Facing Stages (4)**: `Request` (covers Request, RFQ, Offer), `Quotation`, `Running`, `History`.
- **Double-Blind Identity Rule**: Providers **never** see the client's identity (`/providerRfqs` omits client fields), and clients **never** see the provider's identity on shortlisted offers.
- **Monthly Client Allowance**: Clients have a monthly non-converted request limit (default `2/2`, controlled by `limitEnabled`, `used`, `limit`). Operations **cannot** override this limit (Admin only). When reached, Operations cannot create an assisted request for that client.

### 3. Operations Role Permissions (`OperationsDashboard`)
- **Allowed**:
  - Create assisted requests for **Registered Clients** (subject to monthly limit) or **External / Unregistered Clients** (ownership context only; no account/login created).
  - Review & process **Client-Initiated Amendments** (two-stage approval: `Approve Editing` / `Reject Request` → `Approve & Publish` / `Return for Correction` / `Reject Amendment`).
  - Update **Shipment Tracking Dates** (`ETD/ETA`, `ATD`, `ATA`) and **Sea Freight B/L Release Status** (`Not Released` → `Pending Release` → `Released` with release date).
- **Read-Only / Restricted**:
  - RFQ pipeline execution transitions, commercial markups, client allowance overrides, provider geographic limits, and registration/demo controls are **Admin-only**.

### 4. Shipment Tracking & Sea Freight Booking Details
- **Tracking Dates**: `Scheduled (ETD/ETA)` → `Departed (ATD)` (replaces ETD) → `Arrived (ATA)` (replaces ETA). Updated by Operations and Admin only; every update notifies the client.
- **B/L Release Status**: Applies **only** to running **Sea freight** shipments (`FCL` / `LCL`). **Never** show B/L release status for `Air` or `Road` shipments. States: `Not Released` (default) → `Pending Release` → `Released` (records release date and notifies client).
- **Vessel Name (optional)**: Present on all provider sea freight offer forms right after port info (no voyage number).
- **S/O Number (required) & Booking Documents (optional)**: Required on `Space on Hand` and `Cancelled Booking` offers (submit disabled until S/O entered); visible to Admin only, never shown to clients.

### 5. Offers, Quotations, Markup & Currencies
- Admin selects ≥ 1 valid (active, compatible, unexpired) offer; client receives all selected offers and selects **exactly one** (`Select offer N`).
- **Markup**: Set per offer or in bulk (`%` of freight, fixed amount, or final client freight price). **Markup applies to freight only; discharge charges are never marked up.**
- **Multi-Currency Rule**: Never add freight and discharge together across different currencies. Financial analytics keeps currencies separate.
- **Final Call & Best Available Rate**: Admin can start a timed Final Call round (choosing visible benchmark fields) or share a Best Available Rate benchmark with selected providers (client identity never revealed).
- **Provider-Initiated Offers**: `Spot Rate`, `Space on Hand`, `Cancelled Booking`, `Available Price List`. Admin reviews before distributing to matched clients under `"Offers for you"`.

### 6. Request Amendments & Offer Revision (Two Coexisting Workflows)
Both workflows apply **pre-approval only** (`Request`, `RFQ`, `Offer`, `Quotation` — hidden at `Approved`, `Running`, `History`) and share the same post-publication rules:
1. **Admin Direct Edit**: Admin edits, previews changed fields, and publishes immediately (no Operations approval). Client view shows `"Updated by the Spider team"` (never Admin's name or internal notes).
2. **Client-Initiated Amendment (Two Operations Approvals)**:
   - Client clicks `Request Amendment` (reason required) → `Pending Authorization` (Operations notified).
   - Operations reviews → `Approve Editing` (unlocks editing for client; published version stays active) or `Reject Amendment Request` (reason required).
   - Client edits prefilled request → `Submit Amendment for Review` → `Pending Review` (Version 01 remains the only version providers see).
   - Operations reviews (`Changed fields only` or `Full request versions` side-by-side) → `Approve & Publish` (confirmation dialog), `Return for Correction` (feedback required; client edits & resubmits without a new permission request), or `Reject Amendment` (reason required; changes discarded).
3. **Shared Post-Publication Rules**:
   - Same request reference (`REQ/RFQ`), new `Version N` created, full read-only version history preserved.
   - Client and all relevant providers are notified with exact changed fields.
   - Existing active offers are **preserved** (never deleted) and marked **`Pending Reconfirmation`** (separate from commercial offer status).
   - Providers can **`Reconfirm Offer`** (records timestamp & links to latest request version without creating a new offer version) or **`Edit Offer`** (creates new offer version under same offer reference).

