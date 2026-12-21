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
- **Exported Cloud Functions v2 (13 total in `src/index.ts`)**:
  - Auth & Profile: `registerAccount`, `reviewAccount`, `updateShippingPreferences`, `getMyProfile`, `listPendingProviders`
  - Shipments: `createShipment`
  - Client Lifecycle: `selectClientOffer`, `requestOfferClarification`, `declineAllOffers`, `cancelClientRequest`, `respondToCuratedOffer`, `attachCompanyDocument`, `markNotificationsRead`
- **Security Rules**:
  - `backend/firestore.rules`: Deny-by-default; `/users` creation is server-only via `registerAccount`; users cannot mutate `role`, `status`, or review metadata; includes rules for `curatedOffers`, `users/{uid}/curatedOfferResponses`, `clarifications`, `notifications`, and `auditLog`.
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
