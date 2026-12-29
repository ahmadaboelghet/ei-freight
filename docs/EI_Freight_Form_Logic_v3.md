# Spider (EI Freight / SUP-PRO): form and platform logic

Developer handoff. Version 3.0, 26 December 2026 (audited & corrected 27 December 2026). Replaces version 2.0 (30 October 2026).

## 1 How to use this document

This is the current rule set for the New request form and for the platform around it: accounts, stages, offers, execution, amendments, and staff permissions.

**When sources disagree, use this order:**

1. This document.
2. The final Figma file (Spider handoff, pages 01 to 09). Page 09 holds the same rules in short form.
3. `index.html`. It is the older prototype and has not been updated with the changes in Section 2.

**Labels used here**

| Label | Meaning |
| --- | --- |
| Required | The step cannot continue without it |
| Conditional | Required only in the stated case |
| Optional | Never blocks the user |
| PROPOSED | Designed, but the product owner has not confirmed it yet |
| OPEN | No decision yet. Ask before building |
| Recommendation | Engineering advice, not a business rule |

## 2 What changed since version 2

| # | Change | Section |
| --- | --- | --- |
| 1 | Mixed / Multimodal is removed. Modes are Sea, Air and Road only | 3 |
| 2 | Oversized / Heavy Lift is removed. "Overweight cargo" is one checkbox | 7 |
| 3 | Flat Rack and Open Top require weight and dimensions. RORO requires weight only | 7 |
| 4 | Flat Rack, Open Top and RORO get an optional "Attach photo" | 7 |
| 5 | Destination type is shown as two clear option buttons | 4 |
| 6 | Port dropdown closes after each choice, and its search filters the list | 4 |
| 7 | A successful MSDS upload shows a green check, never red | 9 |
| 8 | Execution starts automatically when the client selects an offer. No Admin approval | 13 |
| 9 | New request can start manually, from a previous shipment, or from a packing list | 3 |
| 10 | Optional shipment code for the client's own reference | 3 |
| 11 | Continue / Review request stays disabled until the required fields are complete | 11 |
| 12 | Request amendments and version history | 15 |
| 13 | Shipment dates, B/L release status, vessel name and S/O number | 12, 14 |
| 14 | Provider-initiated offers, Final Call and Best available rate | 12 |
| 15 | Team and permissions: roles, accounts and a permission matrix | 16 |
| 16 | Maritime-only Incoterms (`FAS`, `CFR`, `CIF`) are restricted to Sea freight only | 5, 6 |

## 3 Starting a request

### Who can open the form

- Business clients and Logistics Freelancers use the Business request form described here. Individual clients use the Individual form, which is outside this document.
- Admin and Operations can create a request for a registered client.
- Check the account permission and the monthly allowance before opening the form, and again on submit. When monthly limits are on, `used >= limit` blocks the request. Operations cannot override a client at the limit; only Admin can.

### Entry options

| Option | What it does |
| --- | --- |
| Create manually | Opens the empty form |
| Use previous shipment | Copies the client's own eligible request (Section 10) |
| Upload packing list | Pre-fills the basic data down to and including the Incoterm, plus service type (Liner / NVOCC), route and dangerous goods. It does **not** fill container selection or payment terms |

The user can switch between the options from the form header. Pre-filled values stay editable.

### Shipment code

Optional text field for the client's own reference. When filled, it appears on the request card beside the Spider reference.

### Order of the form

| Step | User action | What appears next |
| --- | --- | --- |
| 1 | Choose Import or Export | Sea, Air, Road |
| 2 | Choose the mode | Sea: FCL or LCL. Road: FTL or LTL. Air: goes straight to the route |
| 3 | Choose the subtype | Company location and Destination type |
| 4 | Choose the destination type and fill it | Incoterm list |
| 5 | Choose the Incoterm | Pickup or departure fields, then cargo, special cargo, preferences, payment and attachments |
| 6 | Review request | Review screen with Edit on every section |
| 7 | Submit request | Request is created and goes to Admin review |

- Do not preselect FCL or FTL on the user's behalf.
- Sections open as soon as the choice above them is made. There is no Next button after every field.
- Closing a form that has data asks for confirmation before discarding it. "Save as draft" is the secondary action.

## 4 Route and destination

### Company location

`common.operatingCountryId` is required. Prefill it from the client profile. The client can change it for this request without changing the profile. Do not hard-code Egypt.

- Import: the destination country is the company location. No separate selector is shown.
- Export: the destination country is a separate required field. It may be the same country.

### Destination type

Two option buttons, side by side, each with a visible border, a radio mark and a selected state. They must look clickable before anything is selected.

| Choice | Label | Fields | Rule |
| --- | --- | --- | --- |
| `arrival` | Port (Sea), Airport (Air), Delivery point (Road) | Accepted destinations | At least one active location, in the destination country, of the allowed type |
| `address` | Final address | Written address, optional location link | Written address required, link optional |

Allowed arrival types: Sea = ports. Air = airports. Road = cities, ports or airports.

### Port, airport and city dropdown

1. Clicking the field opens the list with a search box at the top.
2. Typed text must be **visible** in the search box.
3. The list below is **filtered on every keystroke** by that text. Match the name in English or Arabic, the code, and the country.
4. When nothing matches, show "No results". Do not show the full list.
5. Choosing an item adds it as a chip and **closes the dropdown at once**.
6. To add another port, the user clicks the field again and the dropdown reopens. It never stays open for several picks.
7. Items already chosen are marked in the list. Each chip has a remove button.
8. Clear the search text when the dropdown closes.
9. Keyboard: arrows move, Enter chooses, Escape closes only the dropdown and returns focus to the field.

Items 7 to 9, and the list of searchable fields in item 3, are recommendations.

`acceptableDestinationLocationIds` holds all accepted alternatives. `destinationLocationId` is the first one. Alternatives are options for pricing, not extra shipment legs.

### Clearing rules

| When this changes | Clear or recheck |
| --- | --- |
| Import / Export | Destination type, destinations, address and link, Incoterm, Incoterm point, export departure |
| Company location | Accepted departures and Incoterm location. On Import, also the incompatible destinations |
| Destination country | Incompatible destinations, address and link. Then recalculate the export Incoterms |
| Destination type | The fields of the type the user left |
| Mode or subtype | Locations and Incoterm that are no longer valid |

## 5 Import Incoterms

Maritime-only Incoterms (`FAS`, `CFR`, `CIF`) are restricted strictly to **Sea** freight and excluded from Air and Road.

| Mode | Allowed terms |
| --- | --- |
| Sea FCL and LCL | EXW, FCA, FAS, FOB |
| Air | EXW, FCA, FOB |
| Road | EXW, FCA, FOB, CPT, CIP |

Import Road excludes maritime-only `FAS`, `CFR`, `CIF` and excludes `DPU`, `DAP`, `DDP`, in both the list and final validation. Import Air excludes `FAS`.

| Incoterm | Group shown | Required |
| --- | --- | --- |
| EXW, FCA | Shipment pickup location `supplier_pickup` | Country, and a pickup address or a valid http(s) location link |
| FAS, FOB | Departure point `loading_port` | Country, and at least one accepted departure (`FAS` is Sea only) |
| CPT, CIP | Pickup point / current location `named_place` | Country, and a named place or a valid http(s) location link |

Note: `CFR` and `CIF` are Sea-only terms and are not offered on Import (they appear only on Export Sea to a foreign hub port in Section 6).

For FAS and FOB, accepted departures are a multi-select with the same dropdown behaviour as Section 4: Sea = ports, Air = airports, Road = cities or ports. Store the array in `acceptableDepartureLocationIds` and its first item in `incotermLocationId`.

Do not add customs, insurance or duty checkboxes based on the Incoterm.

## 6 Export Incoterms and pickup

| Destination relation | Destination & Mode | Allowed terms |
| --- | --- | --- |
| Same country as company location | Hub — Sea (port) | FAS, FOB |
| Same country as company location | Hub — Air (airport) / Road (port or airport) | FCA, FOB |
| Same country as company location | Not a hub, or final address (all modes) | FCA |
| Different country | Hub — Sea (port) | CFR, CIF |
| Different country | Hub — Air (airport) / Road (port or airport) | CPT, CIP, DPU, DAP, DDP |
| Different country | Not a hub, or final address (all modes) | CPT, CIP, DPU, DAP, DDP |

Hub means a port for Sea, an airport for Air, and a port or airport for Road. A final address is never a hub. Export does not offer EXW. Maritime-only terms (`FAS`, `CFR`, `CIF`) are never offered for Air or Road.

With several accepted destinations, the first one decides hub or not. OPEN: whether Road may mix a city and a port in one list.

After the Incoterm, show the actual departure. Its country is the company location.

| Departure choice | Mode | Required |
| --- | --- | --- |
| Sea port | Sea | At least one active port |
| Airport | Air | At least one active airport |
| Transport point / terminal | Road | At least one active city or port |
| Point / address | All | Written address. Location link optional |

Export stores `incotermPointType = export_delivery`. Keep the customer delivery point and the actual pickup as two separate values in review, storage and the provider RFQ.

## 7 Cargo: Sea

### Common to every mode

| Field | Rule |
| --- | --- |
| Commodity / cargo description | Required |
| Cargo ready date | Required, not before today |
| HS code | Optional |
| Dangerous goods, Refrigerated cargo | Yes / No, default No (Section 9) |

### FCL

| Field | Rule |
| --- | --- |
| Container rows | At least one. Type and quantity required. Quantity is a whole number, minimum 1 |
| Container types | 20' GP, 40' GP, 40' HC, Reefer, Flat Rack, Open Top, RORO, Other |
| Other: specification | Required only when the type is Other |
| Overweight cargo | One checkbox, off by default |
| Cargo weight | Conditional. See the table below |
| Dimensions | Conditional. See the table below |
| Cargo volume | Optional, positive if entered |
| Service preference | Required: Liner, NVOCC or Both |
| Routing preference | Required: Direct, Transit or Both |
| Requested free time, special requirements | Optional |

Packaging and stackable do not appear for FCL.

### FCL: what each container type requires

| Container type | Weight | Dimensions | Photo |
| --- | --- | --- | --- |
| 20' GP | **Required** | Optional | Not shown |
| 40' GP, 40' HC, Reefer, Other | Optional | Optional | Not shown |
| **Flat Rack** | **Required** | **Required** | Optional |
| **Open Top** | **Required** | **Required** | Optional |
| **RORO** | **Required** | Optional | Optional |
| Any type with "Overweight cargo" on | **Required** | As in its own row | As in its own row |

- **RORO rule (confirmed 27 December 2026).** RORO requires **cargo weight only**. Dimensions remain **optional**, though any started dimension set must be completed (L, W, H > 0).
- If a request mixes types, the strictest row decides whether weight is required. Dimensions belong to each container row.
- When the type changes, recheck the requirements at once. Clear `otherType` when leaving `Other`, and clear attached photos when leaving `Flat Rack`, `Open Top`, or `RORO`. Update the asterisk and the state of the Review request / Continue button immediately.

### Attach photo

- Shown only when a row is Flat Rack, Open Top or RORO.
- Always optional. It never blocks Continue / Review request.
- Allowed formats: `JPG`, `JPEG`, `PNG`, `WEBP`, up to 10 MB per file, multiple files allowed.
- Visibility: `internal` until the product owner decides whether invited providers can see the photo (OPEN).

### LCL

| Required | Optional |
| --- | --- |
| Cargo weight, cargo volume (CBM), one complete dimension set, packaging type, stackable Yes / No, routing preference | Requested free time, special requirements |

Packaging: Pallets `pallets`, Cartons `cartons`, Crates / Boxes `crates`. OPEN: the prototype accepts whole CBM only. Confirm decimals such as 3.2 CBM.

## 8 Cargo: Air and Road

### Air

| Required | Optional |
| --- | --- |
| Gross weight, one complete dimension set, packaging type, stackable Yes / No, priority | Special handling, live animals, fresh food |

- Priority: High / Express, Medium / Standard, Low / Deferred.
- High and Medium set routing to Direct and hide the routing choice. Low shows Direct, Transit or Both, and it is required.
- Volumetric kg = sum of (L × W × H in cm) / 6000. Estimated chargeable weight = the larger of gross and volumetric, rounded to one decimal. Label it as an estimate.

### Road

| Type | Required | Optional |
| --- | --- | --- |
| FTL | Truck type (text), cargo volume, packaging, stackable, pickup date, routing preference | Weight, dimensions, delivery date, special handling, multi-stop / cross-docking |
| LTL | Total weight, total volume, one complete dimension set, packaging, stackable, pickup date, preferred service level (text), routing preference | Special requirements, multi-stop / cross-docking |

- **Pickup date** cannot be before **today**, and cannot precede the **Cargo ready date**.
- **Delivery date** cannot be before the **Pickup date**.

OPEN: the Road screens in Figma still show an "Oversized cargo" checkbox. The decision to remove Oversized / Heavy Lift was made for FCL. Confirm whether Road should drop it too.

## 9 Dimensions, dangerous goods and refrigerated cargo

### Dimensions

- Each set is `{id, length, width, height, unit}`. Units are mm, cm or m. Default cm.
- Users can add sets and remove the extra ones. The first set stays visible.
- A started set must be complete, even where dimensions are optional. Empty sets are dropped on submit.
- Changing the unit does not convert the numbers. Always store the unit.

### Dangerous goods and MSDS

- Yes shows the MSDS upload, and at least one available file is required.
- No hides the group and clears its files.

| State | What the user sees |
| --- | --- |
| Uploading | Progress, neutral colour |
| **Uploaded** | **Green check**, file name, size, Replace and Remove |
| Failed or rejected | Red, with the reason and a retry button |
| Missing on Continue or Review | Field error under the upload |

A file copied from a previous shipment has status `reconfirmation_required`. It does not count until the client uploads a fresh file.

### Refrigerated cargo

Yes shows Required temperature, which is required text (for example `2-8 C`). No clears it. Choosing a Reefer container does not switch this field on by itself.

## 10 Payment, attachments and reuse

| Field | Shown when | Rule |
| --- | --- | --- |
| Bill of lading type | Sea | Required: `original_bl`, `sea_waybill` or `telex_release` |
| Payment type | Always | Required: `cash` or `credit`. Nothing preselected |
| Credit days | Payment is Credit | Required, positive whole number. Counted from receipt of the transport document |

**Attachments.** Optional. PDF, JPG, JPEG, PNG, WEBP, up to 10 MB per file, several files allowed. General attachments are `visibility = internal`. Cargo photos are `visibility = internal`. MSDS is `visibility = invited_providers`. Enforce this on the server.

**Use previous shipment.** Offer only the client's own requests, without drafts, cancelled or expired ones. Reset the cargo ready date, container quantities, container cargo photos, pickup and delivery dates, payment type, credit days and general attachments. Recheck locations and the Incoterm. MSDS needs a fresh upload. Resetting the single-mode Road dates is a recommendation, because the prototype keeps them.

The request form never asks the client for a rate, markup, ETD, transit time or offer validity.

## 11 Validation, review and submit

- **Continue / Review request is disabled until every required field in the active branch is complete, then becomes active by itself.** This includes the special container rules (`20' GP`, `Flat Rack`, `Open Top`, `RORO`), fresh MSDS, and temperature.
- While disabled, the summary panel / inline feedback **always shows which required field(s) are still missing** so the user is never left guessing why the button cannot be clicked.
- Keep everything the user typed after a recoverable error.
- Show each error beside its field, with a summary when a long form fails.
- Review shows the operation, mode, route with all accepted alternatives, Incoterm, cargo with units (and any attached container photos), special cargo, preferences, payment and attachments. Edit returns to the same state.
- On submit, recheck the permission, the monthly limit and all active fields on the server. Prevent double submission.
- A submitted request enters `admin_review`. It is not sent to providers until Admin dispatches it.
- Hidden fields must not block validation and must not be sent in the payload.

## 12 Offers and quotations

### Stages

| Internal stage | Client sees | Colour |
| --- | --- | --- |
| Request | Request | Blue |
| RFQ | Request | Violet, internal only |
| Offer | Request | **Orange**, internal only |
| Quotation | Quotation | Gold |
| In progress | Running | Green |
| History | History | Slate |

Clients never see that an RFQ was sent or that offers arrived. Providers never see the client, and clients never see the provider.

### Provider offer

- Departure and arrival ports.
- Service: Liner uses a shipping-line list. NVOCC uses a free-text name.
- Vessel name: optional, sea offers only, placed right after the ports. No voyage number. Shown on the client offer card when provided.
- FCL lines are priced one by one. Freight must be positive. Discharge is mandatory for sea and may be zero. A missing discharge is not zero.
- Discharge has two currency fields, USD and EGP.
- Optional extra charges: cooling per hour (only with temperature control), BL, EUR.1, courier, VGM, and any number of "Other" rows with a name and a cost.

### Admin pricing and sending

- Admin must select **at least one** valid offer: active, compatible and unexpired. There is **no maximum**. The client receives every selected offer.
- Markup is per offer or in bulk: % of freight, fixed amount, or final client price. It applies to freight only, never to discharge.
- Never add amounts in different currencies together, and never convert them.

### Final Call and Best available rate

- **Final Call:** Admin sets the duration, what providers can see (lowest price per category, transit time, free time, validity) and an optional note. Providers can update their offers until it ends.
- **Best available rate:** Admin shares a benchmark price with chosen providers that already have offers. The client is never identified.

### Provider-initiated offers

- Four types: Spot Rate, Space on Hand, Cancelled Booking, Available Price List (manual table or upload).
- Admin reviews each one before any client sees it, then picks clients with help from their shipping preferences.
- Clients see them under "Offers for you", separate from their own quotations.
- Space on Hand and Cancelled Booking require an **S/O number**. Booking documents are optional. Submit stays disabled until the number is entered. Neither is ever shown to clients.

## 13 Client selection and automatic execution

> **Changed on 26 December 2026.** The Admin approval step after selection is removed. *(Note: Implementation tracked separately from the New Request Form scope.)*

1. The client opens the quotation and presses "Select offer N" on one card.
2. A confirmation shows that offer's own price, discharge and routing.
3. The client confirms.
4. The system does the following in one transaction:
   - marks that offer as selected and closes the others,
   - moves the request straight to **In progress**,
   - records the start time,
   - writes two activity entries: "[Client] selected Offer N" and "Execution started automatically after client selection".
5. The client sees "Offer selected. Execution has started."

**Rules**

- There is no "Start execution" button and no waiting state after selection, for any role.
- The client selects exactly one offer.
- A Business client whose company documents are incomplete cannot select an offer. They can still create requests and receive offers.
- Recheck on the server that the offer is still valid and that nothing was selected before it.
- "Approved" may remain as an internal milestone with the same timestamp, for example in the Operations stage strip and in analytics. It never needs an action.
- Admin closes a finished shipment with "Complete & Move to History". This step stays manual.
- Recommendation: notify Admin, Operations and the selected provider when execution starts.

## 14 Execution

| Item | Who can change it | Rule |
| --- | --- | --- |
| Shipment dates | Admin, Operations | Departure scheduled (ETD / ETA) → departed (ATD) → arrived (ATA). Each update notifies the client. Cards then show ATD / ATA in place of ETD / ETA |
| B/L release status | Admin, Operations | Sea only. Not Released → Pending Release → Released. Released needs a release date and notifies the client. Independent of the shipment dates |
| Close to History | Admin | Manual |

The client and the assigned provider see dates and B/L status as read-only.

## 15 Changing a submitted request

Two paths exist side by side.

| Path | Steps |
| --- | --- |
| Admin direct edit | Admin edits, reviews the changes, saves and publishes. No Operations approval |
| Client amendment | Client asks with a reason → Operations allows editing → client edits and submits → Operations publishes, returns for correction, or rejects |

**After publishing, on both paths**

- The reference stays the same, a new version is created, and all older versions stay read-only.
- The client and the relevant providers are notified and see the exact old and new values.
- Existing offers are kept and marked Pending Reconfirmation. Each provider reconfirms the offer or edits and resubmits it.
- The client never sees internal names or notes.

**Amendment status:** Locked → Pending Authorization → Authorized for Editing → Amendment Draft → Pending Review → Published. Pending Review can also go to Returned for Correction or Rejected. Pending Authorization can go to Rejected.

PROVISIONAL: both paths are available only before the client selects an offer. They are hidden in In progress and History.

OPEN: whether offers pause during an amendment, what happens to quotations already sent, and whether an offer pending reconfirmation can be quoted.

## 16 Accounts, team and permissions

### Client and provider accounts

- Client types, in this order: Individual, Logistics Freelancer, Business. A Logistics Freelancer registers with the Individual form, then uses the Business request form.
- First name and last name are separate required fields everywhere.
- Business client documents are optional at sign-up (see Section 13).
- Provider categories: Freight Forwarder, Carrier, Booking Agent, NVOCC, Consolidator. All documents and the signed agreement are required. Offers stay locked until the account is approved.
- Shipping preferences are an optional popup at registration and can be edited later.

### Staff roles and accounts

Admin opens **Team & permissions** to manage employees.

- A **role** groups permissions, for example Operations or Sales. Admin can create, rename and duplicate roles. A new role copies its first permissions from an existing one.
- An **account** is one person under one role, for example three people under Sales. It follows its role by default.
- Admin can **allow or block single permissions for one account**. These custom permissions get an orange outline and a count. "Reset to role" removes them.
- **Client access** is set for each role or account: all clients, or assigned clients only. PROPOSED.
- To add an account, Admin enters first name, last name, work email, role and client access. PROPOSED: the person gets an email invitation and sets their own password.
- An account can be suspended without deleting it or its history.
- Team & permissions is for Admin only. The Admin role has full access and is locked.

### How permissions are resolved

1. Admin role: allow everything.
2. A custom permission on the account wins over the role.
3. Otherwise use the role.
4. If nothing is set: block.
5. Then apply client access. With "Assigned clients only", hide records of other clients.

**Recommendations**

- Check permissions on the server for every request, not only in the interface.
- When View is off, hide the area from navigation, search, notifications and exports, and turn off its other actions.
- Hide provider cost price and markup from the response itself when the account cannot see them.
- Apply changes to signed-in accounts without waiting for a new sign-in.
- Keep an audit entry for each change: who, when, old value, new value.
- Always keep at least one active Admin account.

### Default matrix

PROPOSED. The Sales role and these defaults are a starting point for the product owner to confirm. Admin has full access to every row.

V = View, C = Create, E = Edit, A = Approve / send, D = Deactivate.

| Area | Operations | Sales | Meaning of A |
| --- | --- | --- | --- |
| **Requests and pricing** | | | |
| Requests and RFQs | V, C, A | V, C | Approve client change requests |
| Provider offers | V | V | Accept an offer for the client |
| Client quotations | V | V | Send the selected offers |
| Markup and selling price | None | None | |
| Provider cost price | None | None | |
| Final Call and Best available rate | V | V | |
| **Execution** | | | |
| Shipments in progress | V | V | Close to History |
| Shipment dates | V, E | V | |
| B/L release status (sea) | V, E | V | |
| **Clients and providers** | | | |
| Registration requests | None | V | Approve the registration |
| Clients and monthly limit | V | V, C, E | |
| Service providers | V | None | |
| Client name and contact details | V | V | |
| Provider name and contact details | V | None | |
| **Reports and settings** | | | |
| Analytics | None | V | |
| Financial analytics | None | None | |
| Locations and countries | None | V | |
| Team and permissions | None | None | Admin only |

### Suggested data model

Recommendation only.

| Object | Fields |
| --- | --- |
| `role` | id, name, isLocked, clientScope, permissions[] |
| `permission` | area, action (`view`, `create`, `edit`, `approve`, `deactivate`), allowed |
| `staffAccount` | id, firstName, lastName, email, roleId, status, clientScope (empty = use the role), assignedClientIds[], overrides[] |

## 17 Data contract for the form

| Object | Key fields |
| --- | --- |
| `common` | `mode` (`sea \| air \| road`), `shipmentCode`, `operationType`, `operatingCountryId`, `deliveryType`, `destinationCountryId`, `acceptableDestinationLocationIds`, `destinationLocationId`, `destinationAddress`, `destinationLocationUrl`, `incoterm` and its point fields, `acceptableDepartureLocationIds`, export departure fields, `cargo`, `hsCode`, `ready`, `routingPreference`, `notes` |
| `specific` | `shipmentType`, `containers` (with per-row `photos` for eligible types), `overweightStatus`, `cargoWeight` / `grossWeight`, `cargoVolume`, `dimensions`, `packageType`, `stackable`, dangerous goods and refrigerated flags, `requiredTemperature`, mode fields and preferences |
| `paymentTerms` | `type`, `creditDays`, `billOfLadingType` |
| Documents | `attachments` (`visibility: "internal"`), `msds` (`visibility: "invited_providers"`), and `cargoPhotos` (`visibility: "internal"`), each with availability and visibility |

- New since version 2: `common.mode`, `common.shipmentCode`, per-row `containers[].photos`, and top-level `cargoPhotos`.
- Remove `legs` and the `multimodal` value from new requests. Downstream readers must fall back from `common.mode` to `legs[0].mode` for legacy records only.
- Store IDs and codes, not translated labels. Give each container row a permanent ID and keep it through request, offer and quotation.
- Support Arabic (RTL) and English (LTR) with the same rules. Keep codes, units and currencies readable in RTL. Switching language must not lose data.

## 18 Acceptance checks

**Form**

1. The first screen shows Import / Export only. Then exactly three modes. Sea asks for FCL or LCL before the route.
2. Destination type shows two buttons that look clickable before selection, in both languages.
3. Choosing a port closes the dropdown. Clicking again reopens it and lets the user add a second port.
4. Typing in the port search shows the text and filters the list. Text with no match shows "No results".
5. Flat Rack or Open Top without weight or without dimensions keeps Review request / Continue disabled. RORO without weight does the same; RORO without dimensions is allowed (half-filled dimension sets still block).
6. "Attach photo" appears only for Flat Rack, Open Top and RORO, accepts JPG/JPEG/PNG/WEBP ≤ 10 MB, and never blocks Continue.
7. 20' GP, Flat Rack, Open Top, RORO, or any type with Overweight cargo on requires weight.
8. A successful MSDS upload shows a green check. A failed one shows red with a reason and retry. Dangerous goods without a fresh MSDS blocks Continue.
9. Import Sea allows `EXW, FCA, FAS, FOB`; Import Air allows `EXW, FCA, FOB`; Import Road allows 5 terms (`EXW, FCA, FOB, CPT, CIP`) and rejects `FAS, CFR, CIF, DPU, DAP, DDP`. Export terms follow the Sea vs Air/Road Hub table in Section 6.
10. Air, LCL and LTL require dimensions. FTL can leave weight and dimensions empty. A half-filled set blocks Continue.
11. Air High and Medium force Direct. Low lets the user choose.
12. A packing list does not fill containers or payment terms.
13. Closing a form with data asks for confirmation.

**Platform**

14. After the client confirms an offer, the request is In progress at once, with no Admin action. The activity log shows both entries.
15. No role sees "Start execution" or a waiting state after selection.
16. A Business client with incomplete documents cannot select an offer.
17. Admin can send one offer or many. There is no upper limit.
18. Markup never changes discharge. Different currencies are never added together.
19. A Sales account blocked from provider cost price does not receive it in the server response.
20. A custom permission on one account does not change other accounts in the same role. "Reset to role" removes it.
21. "Assigned clients only" hides other clients in lists, search and direct links.

## 19 Points waiting for the product owner

| # | Question | Status |
| --- | --- | --- |
| 1 | RORO: keep dimensions required, or weight only? | **Resolved (27 Dec 2026): Weight required, dimensions optional (Section 7)** |
| 2 | Default Sales and Operations permissions, and "Assigned clients only" | OPEN |
| 3 | Cargo photo: file types, size limit, and whether providers can see it | PROPOSED: JPG/JPEG/PNG/WEBP ≤ 10 MB, internal until confirmed |
| 4 | Remove the Oversized checkbox from Road as well? | OPEN |
| 5 | Decimal CBM for LCL | OPEN |
| 6 | Mixing a city and a port in Road destinations | OPEN |
| 7 | Amendments: offers during an amendment, quotations already sent, amendments after selection | OPEN |
| 8 | When to show the "offer expires soon" warning | OPEN |
| 9 | The list of clarification reasons ("Other" with free text is already agreed) | OPEN |
| 10 | Logistics Freelancer: approval flow, whether the signed agreement is mandatory, and whether country is required | OPEN |
| 11 | Bulk "Final price" markup across offers in different currencies | OPEN |
| 12 | Best available rate: may it exceed the client price, and can providers see earlier shares? | OPEN |
| 13 | Terms of Service, Privacy Policy, freelancer agreement, and the footer contact links | OPEN |
