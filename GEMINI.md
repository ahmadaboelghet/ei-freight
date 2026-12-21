# EI Freight / Spider — Project Guide (`GEMINI.md`)

Unified B2B Freight Quotation & Logistics Management Platform (Sea · Air · Road — Import & Export).
In the UI and Figma handoff, the brand name is always **`Spider`** (in both English and Arabic; do not translate or transliterate it).

---

## Monorepo Structure

```text
ei-freight/
├── web/        # React 18 + Vite 5 + TypeScript + Tailwind CSS v3 + Firebase JS SDK
├── backend/    # Firebase Cloud Functions v2 (Node 22, TS), Firestore & Storage rules
└── mobile/     # Flutter (Dart 3.3+, BLoC, GoRouter, GetIt, Firebase)
```

- **Firebase Project ID**: `ei-freight` (region: `europe-west1`)
- **Live Web App (GitHub Pages)**: `https://ahmadaboelghet.github.io/ei-freight/`
- **Repository**: `https://github.com/ahmadaboelghet/ei-freight.git`

---

## Architecture & Conventions

### 1. Web (`web/`)
- **Entry & Performance**:
  - Keep the landing page entry bundle (`index-*.js`) lightweight (~15–17 kB gzip).
  - Never add static runtime imports of `firebase/firestore`, `firebase/functions`, or `firebase/storage` to the landing page path. Use lazy loaders from `src/config/firebaseApp.ts` (lightweight Auth) and `src/config/firebase.ts` (full SDK).
  - `DashboardPage.tsx` and `ClientDashboard.tsx` lazy-load role dashboards (`Client`, `Provider`, `Operations`, `Admin`) and client tabs (`MyRequests`, `OffersForYou`, `RequestDetail`, `Account`, `NewRequestPopup`) with `ClientHomeLoadingSkeleton` / `ClientRequestDetailSkeleton` (`spider-shimmer` GPU sweep).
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
  - Scoped Firestore RFQ listener in `src/services/rfq/subscriptions.ts` accepts `clientUid` to query `where("client", "==", clientUid)` with `limit(50)` and skip seeding.

### 2. Backend (`backend/`)
- **Clean Architecture** inside `backend/functions/src/`:
  - `controllers/` — Thin `onCall` (`europe-west1`) handlers: auth, role check, validation, delegate to service.
  - `services/` — Business logic, Firestore transactions, notifications, immutable `auditLog` writes.
  - `validators/` — Strict input sanitization and typed validation outcomes.
  - `repositories/` — Firestore persistence helpers (e.g., `user.repository.ts`).
  - `models/firestore.types.ts` — Canonical schema interfaces.
- **Exported Cloud Functions v2 (23 total in `src/index.ts`)**:
  - Auth & Profile (5): `registerAccount`, `reviewAccount`, `updateShippingPreferences`, `getMyProfile`, `listPendingProviders`
  - Shipments (1): `createShipment`
  - Client Lifecycle (7): `selectClientOffer`, `requestOfferClarification`, `declineAllOffers`, `cancelClientRequest`, `respondToCuratedOffer`, `attachCompanyDocument`, `markNotificationsRead`
  - Provider & Double-Blind Lifecycle (7): `dispatchRfqToProviders`, `submitProviderQuote`, `withdrawProviderQuote`, `sendShortlistedOffersToClient`, `startProviderFinalCall`, `updateProviderShipmentTracking` (staff-only, Sea-only B/L), `submitProactiveProviderOffer`
  - Client Amendments (3): `requestClientAmendment`, `submitClientAmendment`, `reviewClientAmendment`
- **Security Rules**:
  - `backend/firestore.rules`: Deny-by-default; splits RBAC into `isAdmin()`, `isOperations()`, and `isAdminOrStaff()`; `/users` creation is server-only via `registerAccount`; users cannot mutate `role`, `status`, or review metadata; `/rfqs/{rfqId}` allows clients to update only shortlisted offer decisions and `amendmentRequest`/`amendmentAuditTrail`, and limits Operations to tracking, amendment reviews, and usage counters; `/notifications` is server-only create/delete; includes rules for `providerRfqs`, `curatedOffers`, `users/{uid}/curatedOfferResponses`, `clarifications`, `notifications`, and `auditLog`.
  - Deploy backend updates via `cd backend && firebase deploy --only firestore:rules,functions`.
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
npm run build        # tsc && vite build -> dist/
npm run preview      # Preview production build
npm run lint         # ESLint (--max-warnings 0)
```

### Backend (`cd backend`)
```bash
cd functions && npm install && npm run build   # Compile Cloud Functions TS
cd functions && npm run lint                   # ESLint
cd functions && npm test                       # Jest unit tests
cd .. && firebase deploy --only firestore:rules,storage,functions
```
Local emulator ports (`backend/firebase.json`): Auth `9099`, Functions `5001`, Firestore `8080`, Storage `9199`, UI `4000`.

### Mobile (`cd mobile`)
```bash
flutter pub get
flutter run
flutter test
```

---

## Git & Deployment Workflow

- **`main`**: Full monorepo (`web/`, `backend/`, `mobile/`).
- **`web`**: Subtree branch containing only `web/` contents.
- **`gh-pages`**: Compiled `web/dist/` static output (with `404.html` copied from `index.html`).
- **Never commit** `web/.env.local` or secrets.

To sync `web` and deploy `gh-pages` after committing to `main`:
```bash
SPLIT_WEB=$(git subtree split --prefix=web)
git branch -f web "$SPLIT_WEB"

git worktree add /tmp/gh-pages-sync gh-pages
find /tmp/gh-pages-sync -mindepth 1 -maxdepth 1 ! -name '.git' -exec rm -rf {} +
cp -R web/dist/. /tmp/gh-pages-sync/
cp /tmp/gh-pages-sync/index.html /tmp/gh-pages-sync/404.html
cd /tmp/gh-pages-sync && git add -A && git commit -m "deploy(gh-pages): <summary>"
cd - && git worktree remove /tmp/gh-pages-sync

git push origin main web gh-pages
```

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

