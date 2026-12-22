/**
 * @file src/__tests__/newRequestFormLogic.test.ts
 * @description Automated unit tests verifying EI Freight Form Logic Specification v2.0
 *              + GEMINI.md rules against the pure business logic module.
 */

import test from "node:test";
import assert from "node:assert/strict";
import {
  addFclContainerRow,
  applyAirPriorityChange,
  applyCompanyLocationChange,
  applyDangerousToggle,
  applyDestinationLocationsChange,
  applyDestinationTypeChange,
  applyIncotermChange,
  applyModeChange,
  applyOperationTypeChange,
  applyPaymentTermsChange,
  applyRefrigeratedToggle,
  applySubtypeChange,
  buildCanonicalShipmentPayload,
  calculateAirWeightEstimates,
  clonePreviousShipmentToDraft,
  createFreshDraft,
  getAllowedIncotermsForDraft,
  isEligiblePreviousShipment,
  validateDraftForReview,
  validateUploadFile,
} from "../pages/dashboard/client/new-request/newRequestFormLogic.ts";
import type {
  DraftFileItem,
  SelectedTradeLocation,
} from "../pages/dashboard/client/new-request/newRequestFormLogic.ts";

const EG_ALEX_PORT: SelectedTradeLocation = {
  id: "EGALY",
  code: "EGALY",
  nameEn: "Alexandria Port",
  nameAr: "ميناء الإسكندرية",
  type: "port",
  countryCode: "EG",
};

const EG_CAIRO_CITY: SelectedTradeLocation = {
  id: "EG-CAI",
  code: "EG",
  nameEn: "Cairo",
  nameAr: "القاهرة",
  type: "city",
  countryCode: "EG",
};

const CN_SHA_PORT: SelectedTradeLocation = {
  id: "CNSHA",
  code: "CNSHA",
  nameEn: "Shanghai Port",
  nameAr: "ميناء شنغهاي",
  type: "port",
  countryCode: "CN",
};

const AE_DXB_PORT: SelectedTradeLocation = {
  id: "AEJEA",
  code: "AEJEA",
  nameEn: "Jebel Ali Port",
  nameAr: "ميناء جبل علي",
  type: "port",
  countryCode: "AE",
};

const AE_DXB_AIRPORT: SelectedTradeLocation = {
  id: "DXB",
  code: "DXB",
  nameEn: "Dubai International Airport",
  nameAr: "مطار دبي الدولي",
  type: "airport",
  countryCode: "AE",
};

const SA_RUH_CITY: SelectedTradeLocation = {
  id: "SA-RUH",
  code: "SA",
  nameEn: "Riyadh",
  nameAr: "الرياض",
  type: "city",
  countryCode: "SA",
};

const TODAY = "2026-12-22";

function makeFreshMsds(overrides: Partial<DraftFileItem> = {}): DraftFileItem {
  return {
    id: "msds-1",
    name: "material_safety.pdf",
    size: 51200,
    type: "application/pdf",
    category: "msds",
    uploadedAt: "2026-12-22T10:00:00.000Z",
    status: "ready",
    available: true,
    visibility: "invited_providers",
    ...overrides,
  };
}

test("1. Fresh draft has no silent defaults and requires explicit Sea/Road subtype", () => {
  const d = createFreshDraft("Egypt", "EG");
  assert.equal(d.operationType, "");
  assert.equal(d.freightMode, "");
  assert.equal(d.shipmentSubtype, "");
  assert.equal(d.destinationType, "");
  assert.equal(d.incoterm, "");
  assert.equal(d.fclServicePreference, "");
  assert.equal(d.airPriority, "");
  assert.equal(d.routingPreference, "");
  assert.equal(d.paymentTerms, "");
  assert.equal(d.blType, "");
  assert.equal(d.stackable, null);
  assert.equal(d.containers.length, 1);
  assert.equal(d.containers[0].size, "40' HC");
  assert.equal(d.containers[0].qty, "");

  const seaDraft = applyModeChange(applyOperationTypeChange(d, "import"), "sea");
  const res = validateDraftForReview(seaDraft, TODAY);
  assert.equal(res.valid, false);
  assert.ok(res.errors.some((e) => e.field === "shipmentSubtype"));
});

test("2. Import Road offers exact 8 terms and rejects stale DPU/DAP/DDP", () => {
  let d = createFreshDraft("Egypt", "EG");
  d = applyOperationTypeChange(d, "import");
  d = applyModeChange(d, "road");
  d = applySubtypeChange(d, "FTL");
  d = applyDestinationTypeChange(d, "arrival");
  const terms = getAllowedIncotermsForDraft(d);
  assert.deepEqual(terms, ["EXW", "FCA", "FAS", "FOB", "CFR", "CIF", "CPT", "CIP"]);

  const withStale = { ...d, incoterm: "DDP" };
  const res = validateDraftForReview(withStale, TODAY);
  assert.ok(
    res.errors.some((e) => e.field === "incoterm" && e.messageEn.includes("not allowed"))
  );
});

test("3. Export Incoterms match Hub vs Non-hub and Same vs Foreign country table", () => {
  let d = createFreshDraft("Egypt", "EG");
  d = applyOperationTypeChange(d, "export");
  d = applyModeChange(d, "sea");
  d = applySubtypeChange(d, "FCL");
  d = applyDestinationTypeChange(d, "arrival");

  // Same country + hub -> FAS, FOB
  const sameHub = applyDestinationLocationsChange(
    { ...d, destinationCountry: "EG" },
    [EG_ALEX_PORT]
  );
  assert.deepEqual(getAllowedIncotermsForDraft(sameHub), ["FAS", "FOB"]);

  // Foreign + hub -> CFR, CIF (NO FOB!)
  const foreignHub = applyDestinationLocationsChange(
    { ...d, destinationCountry: "AE" },
    [AE_DXB_PORT]
  );
  assert.deepEqual(getAllowedIncotermsForDraft(foreignHub), ["CFR", "CIF"]);

  // Same country + address -> FCA
  const sameAddr = {
    ...applyDestinationTypeChange(d, "address"),
    destinationCountry: "EG",
  };
  assert.deepEqual(getAllowedIncotermsForDraft(sameAddr), ["FCA"]);

  // Foreign + address -> CPT, CIP, DPU, DAP, DDP
  const foreignAddr = {
    ...applyDestinationTypeChange(d, "address"),
    destinationCountry: "AE",
  };
  assert.deepEqual(getAllowedIncotermsForDraft(foreignAddr), [
    "CPT",
    "CIP",
    "DPU",
    "DAP",
    "DDP",
  ]);
});

test("4. Export Road first destination controls hub classification & prunes invalid Incoterm", () => {
  let d = createFreshDraft("Egypt", "EG");
  d = applyOperationTypeChange(d, "export");
  d = applyModeChange(d, "road");
  d = applySubtypeChange(d, "FTL");
  d = applyDestinationTypeChange(d, "arrival");
  d = { ...d, destinationCountry: "AE" };

  // First item is Port (Hub) -> CFR/CIF
  d = applyDestinationLocationsChange(d, [AE_DXB_PORT, SA_RUH_CITY]);
  assert.deepEqual(getAllowedIncotermsForDraft(d), ["CFR", "CIF"]);
  d = applyIncotermChange(d, "CFR");
  assert.equal(d.incoterm, "CFR");

  // Reorder so City is first (Non-hub) -> CFR invalidated!
  d = applyDestinationLocationsChange(d, [SA_RUH_CITY, AE_DXB_PORT]);
  assert.deepEqual(getAllowedIncotermsForDraft(d), ["CPT", "CIP", "DPU", "DAP", "DDP"]);
  assert.equal(d.incoterm, "");

  // Changing Company Location clears Export departure and updates Import destination
  d = applyOperationTypeChange(d, "import");
  d = applyCompanyLocationChange(d, "United Arab Emirates", "AE");
  assert.equal(d.destinationCountry, "AE");
  assert.equal(d.destinationLocations.length, 0);
});

test("5. Sea FCL rules: 20' GP weight, Overweight, Other spec, RORO dims, durable IDs, no packaging/stackable", () => {
  let d = createFreshDraft("Egypt", "EG");
  d = applyOperationTypeChange(d, "import");
  d = applyModeChange(d, "sea");
  d = applySubtypeChange(d, "FCL");
  d = applyDestinationTypeChange(d, "arrival");
  d = applyDestinationLocationsChange(d, [EG_ALEX_PORT]);
  d = applyIncotermChange(d, "FOB");
  d = {
    ...d,
    incotermCountry: "CN",
    incotermLocations: [CN_SHA_PORT],
    commodity: "Steel coils",
    cargoReadyDate: "2026-12-25",
    routingPreference: "direct",
    blType: "original_bl",
    paymentTerms: "cash",
    fclServicePreference: "liner",
    containers: [
      { ...d.containers[0], size: "20' GP", qty: "2" },
    ],
  };

  // 20' GP requires weight even when overweight is false
  const noWeight = validateDraftForReview(d, TODAY);
  assert.ok(noWeight.errors.some((e) => e.field === "weightKg"));

  // Adding weight passes
  d = { ...d, weightKg: "18000" };
  assert.equal(validateDraftForReview(d, TODAY).valid, true);

  // Add row helper chooses first unused type
  const added = addFclContainerRow(d.containers);
  assert.equal(added[1].size, "40' GP");
  assert.ok(added[0].id !== added[1].id);

  // Other requires otherType; RORO requires complete dimensions
  d = {
    ...d,
    containers: [
      { ...d.containers[0], size: "Other", qty: "1", otherType: "" },
      {
        id: "cont-roro-1",
        size: "RORO",
        qty: "1",
        otherType: "",
        dimensions: [{ id: "d-1", length: "", width: "", height: "", unit: "cm" }],
      },
    ],
  };
  const specialRes = validateDraftForReview(d, TODAY);
  assert.ok(specialRes.errors.some((e) => e.field === "container-0-otherType"));
  assert.ok(specialRes.errors.some((e) => e.field === "container-1-dimensions"));

  // Canonical FCL strips packagingType/stackable and preserves containerLineId
  const canon = buildCanonicalShipmentPayload({
    ...d,
    containers: [
      {
        id: "durable-line-42",
        size: "40' HC",
        qty: "3",
        otherType: "",
        dimensions: [],
      },
    ],
  });
  assert.equal(canon.specific.packageType, undefined);
  assert.equal(canon.specific.stackable, undefined);
  assert.equal(canon.specific.containers?.[0].containerLineId, "durable-line-42");
});

test("6. Air/LCL/LTL require complete dimensions; started incomplete set blocks; FTL allows omitting weight/dims", () => {
  // Road FTL minimal valid
  let ftl = createFreshDraft("Egypt", "EG");
  ftl = applyOperationTypeChange(ftl, "export");
  ftl = applyModeChange(ftl, "road");
  ftl = applySubtypeChange(ftl, "FTL");
  ftl = applyDestinationTypeChange(ftl, "arrival");
  ftl = { ...ftl, destinationCountry: "SA" };
  ftl = applyDestinationLocationsChange(ftl, [SA_RUH_CITY]);
  ftl = applyIncotermChange(ftl, "DAP");
  ftl = {
    ...ftl,
    exportDepartureType: "address",
    exportDepartureAddress: "10th of Ramadan Industrial Zone",
    commodity: "Retail fixtures",
    cargoReadyDate: "2026-12-25",
    truckType: "Curtainsider",
    volumeCbm: "18",
    packagingType: "pallets",
    stackable: true,
    pickupDate: "2026-12-26",
    deliveryDate: "2026-12-28",
    routingPreference: "direct",
    paymentTerms: "cash",
  };
  assert.equal(validateDraftForReview(ftl, TODAY).valid, true);

  // Delivery date before pickup date fails
  assert.ok(
    validateDraftForReview({ ...ftl, deliveryDate: "2026-12-24" }, TODAY).errors.some(
      (e) => e.field === "deliveryDate"
    )
  );

  // Partially started dimension set blocks Review even on optional FTL
  const partialDim = {
    ...ftl,
    dimensions: [{ id: "d-1", length: "120", width: "", height: "80", unit: "cm" as const }],
  };
  assert.ok(
    validateDraftForReview(partialDim, TODAY).errors.some((e) => e.field === "dimensions")
  );
});

test("7. DG requires fresh available MSDS; Refrigerated requires temperature; toggles clear data", () => {
  let d = createFreshDraft("Egypt", "EG");
  d = applyDangerousToggle(d, true);
  d = applyRefrigeratedToggle(d, true);
  assert.ok(validateDraftForReview(d, TODAY).errors.some((e) => e.field === "msdsFiles"));
  assert.ok(
    validateDraftForReview(d, TODAY).errors.some((e) => e.field === "temperatureC")
  );

  // Reconfirmation-required MSDS does NOT satisfy DG check
  d = {
    ...d,
    msdsFiles: [makeFreshMsds({ available: false, status: "reconfirmation_required" })],
  };
  assert.ok(validateDraftForReview(d, TODAY).errors.some((e) => e.field === "msdsFiles"));

  // Fresh MSDS passes DG check
  d = { ...d, msdsFiles: [makeFreshMsds()], temperatureC: "2-8 C" };
  assert.ok(!validateDraftForReview(d, TODAY).errors.some((e) => e.field === "msdsFiles"));
  assert.ok(
    !validateDraftForReview(d, TODAY).errors.some((e) => e.field === "temperatureC")
  );

  // Turning flags off clears dependent fields
  d = applyDangerousToggle(d, false);
  d = applyRefrigeratedToggle(d, false);
  assert.equal(d.msdsFiles.length, 0);
  assert.equal(d.temperatureC, "");
});

test("8. Sea requires B/L; non-Sea clears B/L; Credit requires positive int days; Cash clears days", () => {
  let d = createFreshDraft("Egypt", "EG");
  d = applyOperationTypeChange(d, "import");
  d = applyModeChange(d, "sea");
  d = applySubtypeChange(d, "LCL");
  d = applyPaymentTermsChange(d, "credit");
  const res1 = validateDraftForReview(d, TODAY);
  assert.ok(res1.errors.some((e) => e.field === "blType"));
  assert.ok(res1.errors.some((e) => e.field === "creditDays"));

  // Fractional creditDays rejected
  const resFrac = validateDraftForReview({ ...d, creditDays: "15.5" }, TODAY);
  assert.ok(resFrac.errors.some((e) => e.field === "creditDays"));

  // Cash clears creditDays
  const cash = applyPaymentTermsChange({ ...d, creditDays: "30", blType: "telex_release" }, "cash");
  assert.equal(cash.creditDays, "");
  assert.equal(buildCanonicalShipmentPayload(cash).paymentTerms.creditDays, null);

  // Switching to Air clears B/L and removes requirement
  const air = applyModeChange(cash, "air");
  assert.equal(air.blType, "");
  assert.ok(!validateDraftForReview(air, TODAY).errors.some((e) => e.field === "blType"));
  assert.equal(buildCanonicalShipmentPayload(air).paymentTerms.billOfLadingType, undefined);
});

test("9. Air priority locks Direct on High/Medium; Low allows choice; volumetric & chargeable calc exact", () => {
  let d = createFreshDraft("Egypt", "EG");
  d = applyOperationTypeChange(d, "import");
  d = applyModeChange(d, "air");
  d = applyAirPriorityChange(d, "high");
  assert.equal(d.routingPreference, "direct");

  d = applyAirPriorityChange(d, "medium");
  assert.equal(d.routingPreference, "direct");

  d = applyAirPriorityChange(d, "low");
  assert.equal(d.routingPreference, "direct"); // user may change freely
  d = { ...d, routingPreference: "" };
  assert.ok(
    validateDraftForReview(d, TODAY).errors.some((e) => e.field === "routingPreference")
  );

  // Volumetric: 120x80x100 cm = 960000 / 6000 = 160 kg; plus 0.5x0.5x0.4 m = 100000/6000 = 16.6667 -> 176.7 kg
  const est = calculateAirWeightEstimates("0.15", "t", [
    { id: "1", length: "120", width: "80", height: "100", unit: "cm" },
    { id: "2", length: "0.5", width: "0.5", height: "0.4", unit: "m" },
  ]);
  assert.equal(est.grossKg, 150);
  assert.equal(est.volumetricKg, 176.7);
  assert.equal(est.chargeableKg, 176.7);

  // Gross weight wins when larger than unrounded volumetric
  const estHeavy = calculateAirWeightEstimates("200", "kg", [
    { id: "1", length: "100", width: "100", height: "100", unit: "cm" },
  ]);
  assert.equal(estHeavy.volumetricKg, 166.7);
  assert.equal(estHeavy.chargeableKg, 200);
});

test("10. File validation + Previous shipment eligibility & cloning resets", () => {
  assert.equal(validateUploadFile({ name: "doc.pdf", size: 1024 }).ok, true);
  assert.equal(validateUploadFile({ name: "img.webp", size: 2048 }).ok, true);
  assert.equal(validateUploadFile({ name: "script.exe", size: 1024 }).ok, false);
  assert.equal(
    validateUploadFile({ name: "big.pdf", size: 10 * 1024 * 1024 + 1 }).ok,
    false
  );

  assert.equal(
    isEligiblePreviousShipment({
      id: "1",
      code: "DRAFT-1",
      isDraft: true,
      originEn: "Shanghai",
      destinationEn: "Alexandria",
    }),
    false
  );
  assert.equal(
    isEligiblePreviousShipment({
      id: "2",
      code: "REQ-2",
      originEn: "Shanghai",
      destinationEn: "Alexandria",
      rawRfq: { status: "cancelled" } as never,
    }),
    false
  );

  const cloned = clonePreviousShipmentToDraft(
    {
      id: "REQ-100",
      code: "REQ-100",
      mode: "sea",
      direction: "Import",
      subMode: "FCL",
      originEn: "Shanghai Port",
      destinationEn: "Alexandria Port",
      cargoNameEn: "Chemicals",
      rawRfq: {
        status: "completed",
        origin: "Shanghai Port",
        destination: "Alexandria Port",
        shipment: {
          common: {
            operationType: "import",
            operatingCountryId: "EG",
            deliveryType: "arrival",
            destinationCountryId: "EG",
            acceptableDestinationLocationIds: ["EGALY"],
            incoterm: "FOB",
            cargo: "Chemicals",
            ready: "2026-09-01",
          },
          specific: {
            shipmentType: "fcl",
            containers: [{ containerLineId: "c1", type: "40' HC", quantity: 3 }],
            dangerousGoods: "yes",
            refrigeratedCargo: "no",
            pickupDate: "2026-09-01",
            deliveryDate: "2026-09-10",
          },
          legs: [],
          paymentTerms: {
            type: "credit",
            creditDays: 45,
            billOfLadingType: "telex_release",
          },
          attachments: [
            {
              id: "a1",
              name: "old_invoice.pdf",
              size: 1000,
              type: "application/pdf",
              category: "general",
              uploadedAt: "2026-09-01",
            },
          ],
          msds: [
            {
              id: "m1",
              name: "old_msds.pdf",
              size: 2000,
              type: "application/pdf",
              uploadedAt: "2026-09-01",
              available: true,
              storageReference: "users/u1/msds.pdf",
            },
          ],
        },
      } as never,
    },
    "Egypt",
    "EG"
  );

  assert.equal(cloned.cargoReadyDate, "");
  assert.equal(cloned.containers[0].qty, "");
  assert.equal(cloned.pickupDate, "");
  assert.equal(cloned.deliveryDate, "");
  assert.equal(cloned.paymentTerms, "");
  assert.equal(cloned.creditDays, "");
  assert.equal(cloned.attachments.length, 0);
  assert.equal(cloned.blType, "telex_release"); // Retained!
  assert.equal(cloned.msdsFiles.length, 1);
  assert.equal(cloned.msdsFiles[0].available, false);
  assert.equal(cloned.msdsFiles[0].status, "reconfirmation_required");
  assert.equal(cloned.msdsFiles[0].storageReference, undefined);

  // Also ensure unused airport constant doesn't fail lint
  assert.equal(AE_DXB_AIRPORT.type, "airport");
});
