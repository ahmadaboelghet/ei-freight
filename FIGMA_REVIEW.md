# Figma Review Checklist — SPIDER Final Developer Handoff V1.0

- **Figma File**: [SPIDER — Final Developer Handoff V1.0](https://www.figma.com/design/qylWHnAXmaxKacg7bj4Zqi/SPIDER-%E2%80%94-Final-Developer-Handoff-V1.0)
- **File Key**: `qylWHnAXmaxKacg7bj4Zqi`
- **Scope**: Pages 5–8 only (`04 — Client`, `05 — Service Provider`, `06 — Admin`, `07 — Operations`)
- **Mandatory Check on Every Page**: Add / verify the **new Spider logo** in all pages.
- **Status Legend**: `Pending` | `In Progress` | `Done` | `Needs Fix` | `Skip`

## Pages Tracker

| # | Node ID | Page Name | Status | Scope / Notes |
|---|---|---|---|---|
| 1 | `0:1` | 00 — Start Here | Skip | Out of scope |
| 2 | `221:16` | 01 — Design System | Skip | Out of scope |
| 3 | `221:17` | 02 — Components & Assets | Skip | Out of scope (check only if new logo lives here) |
| 4 | `2164:16783` | 03 — Landing Page & Authentication | Skip | Out of scope |
| 5 | `1138:116148` | 04 — Client | Done | New Spider logo added; EI Freight strings fixed; domain rules verified |
| 6 | `1393:13994` | 05 — Service Provider | Done | New Spider logo added; Multimodal fallbacks removed; domain rules verified |
| 7 | `1410:20008` | 06 — Admin | Done | New Spider logo added; Multimodal fallback removed; Team & permissions (4539:33034) noted |
| 8 | `221:23` | 07 — Operations | Done | New Spider logo inherited from AdminGlassShell; all rules verified (0 issues) |
| 9 | `1470:440` | 08 — Mobile App | Skip | Out of scope |
| 10 | `4009:206889` | 09 — Business Logic & User Flows | Skip | Out of scope |
| 11 | `2171:67359` | 99 — Temporary Review — Not for Development | Skip | Marked "Not for Development" |
| 12 | `4204:2` | 90 — Dark Mode · Deep Navy Review | Skip | Out of scope |
| 13 | `4219:2` | 91 — Mobile · iPhone 17 Pro Max | Skip | Out of scope |

## Findings Log

*(Each reviewed page will be appended here with concise bullet points: matched, missing, or needs fix.)*

### 5. `04 — Client` (`1138:116148`) — Done
- **Fixed**: Created shared [`SpiderBrandLogo`](file:///Users/Kerolos%20Magdy/Developer/ei-freight/web/src/components/ui/SpiderBrandLogo.tsx) using `web/public/spider-landing/spider/` assets (`spider-horizontal-reverse.svg` + `spider-icon-reverse.svg` at `<=360px`, locked `dir="ltr"`).
- **Fixed**: Replaced `logo-mark-slot-temporary-placeholder.svg` + duplicate `<span>Spider</span>` in [`ClientTopHeaderAndFooter.tsx`](file:///Users/Kerolos%20Magdy/Developer/ei-freight/web/src/pages/dashboard/client/home/ClientTopHeaderAndFooter.tsx) (top header + footer) with `SpiderBrandLogo`.
- **Fixed**: Added `Offers for you` link to Client footer Platform column to match top header navigation.
- **Fixed**: Replaced legacy `"EI Freight"` UI strings with `"Spider"` in [`ClientDashboard.tsx`](file:///Users/Kerolos%20Magdy/Developer/ei-freight/web/src/pages/dashboard/ClientDashboard.tsx) Insights tab.
- **Verified OK vs Figma `04 — Client`**: Home, My Requests, Request Detail (`ATD`/`ATA` tracking, Sea-only B/L release, offer selection/clarification/decline/cancel), New Request popup (`Sea`/`Air`/`Road` only, no Multimodal, no Oversized/Heavy Lift), Offers for You, Account & Shipping Preferences (`ALL_WORLD_COUNTRIES`), Request Amendments & Version History, System States (skeletons/errors), EN LTR + AR RTL.

### 6. `05 — Service Provider` (`1393:13994`) — Done
- **Fixed**: Replaced old `logo-mark.svg` + duplicate `<span>Spider</span>` in [`ProviderGlassShell.tsx`](file:///Users/Kerolos%20Magdy/Developer/ei-freight/web/src/pages/dashboard/provider/ProviderGlassShell.tsx) (top header + footer) with `SpiderBrandLogo` (`spider-horizontal-reverse.svg` + `spider-icon-reverse.svg` at `<=360px`).
- **Fixed**: Removed `"Multimodal"` UI fallback strings in [`ProviderMatchedRfqsTab.tsx`](file:///Users/Kerolos%20Magdy/Developer/ei-freight/web/src/pages/dashboard/provider/ProviderMatchedRfqsTab.tsx) and [`ProviderRfqDetailOfferComposer.tsx`](file:///Users/Kerolos%20Magdy/Developer/ei-freight/web/src/pages/dashboard/provider/ProviderRfqDetailOfferComposer.tsx) (enforcing Sea/Air/Road-only rule).
- **Verified OK vs Figma `05 — Service Provider`**: Opportunity Desk (P1), Analytics (P2), Matched RFQs (P3), RFQ Detail & Offer Composer (P4 — optional `vesselName` on Sea, Final Call countdown, Best Available Rate benchmark, Offer Reconfirmation & Revision on amendments, withdraw dialog), My Quotations (P5), Company Profile (P6), Initiate Offer (`Spot Rate`, `Space on Hand` & `Cancelled Booking` with required `soNumber`, `Price List`), Read-only Shipment Tracking (`ATD`/`ATA`, Sea-only B/L release), EN LTR + AR RTL.

### 7. `06 — Admin` (`1410:20008`) — Done
- **Fixed**: Replaced old `logo-mark.svg` + duplicate `<span>Spider</span>` in [`AdminGlassShell.tsx`](file:///Users/Kerolos%20Magdy/Developer/ei-freight/web/src/components/layout/AdminGlassShell.tsx) (top header + footer, shared with Operations) with `SpiderBrandLogo` (`spider-horizontal-reverse.svg` + `spider-icon-reverse.svg` at `<=360px`).
- **Fixed**: Synced footer links in [`AdminGlassShell.tsx`](file:///Users/Kerolos%20Magdy/Developer/ei-freight/web/src/components/layout/AdminGlassShell.tsx) to include `Provider offers` (Admin) and `Amendment requests` (Operations).
- **Fixed**: Removed `"Multimodal"` UI fallback in [`AdminRfqPipelineTab.tsx`](file:///Users/Kerolos%20Magdy/Developer/ei-freight/web/src/pages/dashboard/admin/AdminRfqPipelineTab.tsx).
- **Verified OK vs Figma `06 — Admin`**: Command Center (D1), Analytics & Financial Analytics (D2, multi-currency separate), RFQ Pipeline (D3), RFQ Workspace Sourcing & Commercial/Execution (D4 — freight-only markup, bulk markup, Final Call, Best Available Rate, Sea-only B/L release, `ATD`/`ATA`), Registrations (D5–D6), Clients & Providers (D7–D10), Locations & Countries (D11), Provider-Initiated Offers (`soNumber` visible to Admin), Request Direct Edit & Version History, Offer Revision Monitoring.
- **Team & permissions (`4539:33034`) — Implemented Full-Stack**: Built `AdminTeamPermissionsTab` (Roles & accounts matrix, Account custom overrides, Compare roles, Add account & New/Rename/Duplicate role dialogs, EN + AR), wired `Team` nav/footer in `AdminGlassShell`, added 5 Admin-only `europe-west1` Cloud Functions (`listTeamAndPermissions`, `saveStaffRole`, `deleteStaffRole`, `createStaffAccount`, `updateStaffAccountPermissions`), updated `backend/firestore.rules`, and added backend + web unit tests.

### 8. `07 — Operations` (`221:23`) — Done
- **Logo**: Inherits `SpiderBrandLogo` (`spider-horizontal-reverse.svg` + `spider-icon-reverse.svg` at `<=360px`) and synced footer links (`Amendment requests`) from [`AdminGlassShell.tsx`](file:///Users/Kerolos%20Magdy/Developer/ei-freight/web/src/components/layout/AdminGlassShell.tsx). Verified zero `logo-mark.svg` / `placeholder.svg` references remain across all of `web/src`.
- **Verified OK vs Figma `07 — Operations`** (sections `413:318` O1–O3 + read-only views & `4392:8363` Request amendments): Operations Desk, Assisted Request Creation (Registered Clients enforcing monthly limit with no override + External / Unregistered Clients), Shipment Tracking (`ETD/ETA` → `ATD` → `ATA`) & Sea-only B/L Release Status (`isSeaFreight`), Two-Stage Client Amendment Review (`Approve Editing` / `Reject` → `Approve & Publish` / `Return for Correction` / `Reject`), Read-only Clients / Providers / Account views, zero legacy `"EI Freight"` or `"Multimodal"` strings, EN LTR + AR RTL.
