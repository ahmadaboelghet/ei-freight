/**
 * @file shipmentAndValidator.test.ts
 * @description Unit tests for `validateCreateShipmentPayload` and `buildCanonicalRfqFromShipment`.
 */

import { Timestamp } from "firebase-admin/firestore";
import { validateCreateShipmentPayload } from "../validators/createShipment.validator";
import { buildCanonicalRfqFromShipment } from "../services/shipment.service";
import { ShipmentDocument } from "../models/firestore.types";

const validOrigin = {
  label: "Shanghai Port",
  city: "Shanghai",
  governorate: "Shanghai",
  country: "CN",
};

const validDestination = {
  label: "Alexandria Port",
  city: "Alexandria",
  governorate: "Alexandria",
  country: "EG",
};

describe("validators/createShipment.validator", () => {
  it("accepts valid Sea FCL, Air, and Road FTL payloads", () => {
    const seaRes = validateCreateShipmentPayload({
      origin: validOrigin,
      destination: validDestination,
      mode: "sea",
      cargo: {
        description: "Solar panels",
        weightKg: 18000,
        volumeCbm: 32,
        incoterms: "FOB",
        routingPreference: "direct",
      },
      seaDetails: {
        shipmentType: "FCL",
        containerType: "40HC",
        containerCount: 2,
      },
    });
    expect(seaRes.valid).toBe(true);
    expect(seaRes.errors).toEqual([]);

    const airRes = validateCreateShipmentPayload({
      origin: { ...validOrigin, label: "Frankfurt Airport", city: "Frankfurt", governorate: "Hesse", country: "DE" },
      destination: { ...validDestination, label: "Cairo Airport", city: "Cairo", governorate: "Cairo", country: "EG" },
      mode: "air",
      cargo: { description: "Medical devices", weightKg: 450, volumeCbm: 2.5 },
    });
    expect(airRes.valid).toBe(true);

    const roadRes = validateCreateShipmentPayload({
      origin: { label: "Dubai Hub", city: "Dubai", governorate: "Dubai", country: "AE" },
      destination: { label: "Riyadh Warehouse", city: "Riyadh", governorate: "Riyadh", country: "SA" },
      mode: "road",
      cargo: { description: "Electronics", weightKg: 8500 },
      roadDetails: { shipmentType: "FTL" },
    });
    expect(roadRes.valid).toBe(true);
  });

  it("rejects missing address fields, same origin/destination, and invalid mode", () => {
    const res = validateCreateShipmentPayload({
      origin: { label: "", city: "Cairo", governorate: "Cairo", country: "EG" },
      destination: { label: "Cairo Port", city: "Cairo", governorate: "Cairo", country: "EG" },
      mode: "rail",
      cargo: { description: "Cargo", weightKg: 100 },
    });
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes('"origin.label"'))).toBe(true);
    expect(res.errors.some((e) => e.includes("same city/country"))).toBe(true);
    expect(res.errors.some((e) => e.includes('"mode"'))).toBe(true);
  });

  it("enforces weight, volume, Incoterm, and refrigeration temperature bounds", () => {
    const res = validateCreateShipmentPayload({
      origin: validOrigin,
      destination: validDestination,
      mode: "air",
      cargo: {
        description: "Frozen goods",
        weightKg: 600_000,
        volumeCbm: -5,
        incoterms: "XYZ",
        requiresRefrigeration: true,
        temperatureMin: 5,
        temperatureMax: 2,
      },
    });
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes("weightKg"))).toBe(true);
    expect(res.errors.some((e) => e.includes("volumeCbm"))).toBe(true);
    expect(res.errors.some((e) => e.includes("incoterms"))).toBe(true);
    expect(res.errors.some((e) => e.includes("strictly less"))).toBe(true);
  });

  it("requires seaDetails for sea mode (validating FCL containerType/count) and roadDetails for road mode", () => {
    const seaMissing = validateCreateShipmentPayload({
      origin: validOrigin,
      destination: validDestination,
      mode: "sea",
      cargo: { description: "Textiles", weightKg: 12000 },
    });
    expect(seaMissing.valid).toBe(false);
    expect(seaMissing.errors.some((e) => e.includes('"seaDetails"'))).toBe(true);

    const fclInvalid = validateCreateShipmentPayload({
      origin: validOrigin,
      destination: validDestination,
      mode: "sea",
      cargo: { description: "Textiles", weightKg: 12000 },
      seaDetails: { shipmentType: "FCL", containerType: "99XX", containerCount: 0 },
    });
    expect(fclInvalid.valid).toBe(false);
    expect(fclInvalid.errors.some((e) => e.includes("containerType"))).toBe(true);
    expect(fclInvalid.errors.some((e) => e.includes("containerCount"))).toBe(true);

    const roadMissing = validateCreateShipmentPayload({
      origin: validOrigin,
      destination: validDestination,
      mode: "road",
      cargo: { description: "Food", weightKg: 5000 },
    });
    expect(roadMissing.valid).toBe(false);
    expect(roadMissing.errors.some((e) => e.includes('"roadDetails"'))).toBe(true);
  });
});

describe("services/shipment.service buildCanonicalRfqFromShipment", () => {
  function makeShipmentDoc(overrides: Partial<ShipmentDocument> = {}): ShipmentDocument {
    const now = Timestamp.now();
    return {
      id: "ship-doc-1",
      referenceNo: "EI-2026-00042",
      clientId: "uid-client-1",
      clientType: "business",
      requestSource: "client",
      origin: validOrigin,
      destination: validDestination,
      mode: "sea",
      shipmentCommon: {
        description: "Furniture parts",
        weightKg: 18500,
        volumeCbm: 40,
        incoterms: "FOB",
      },
      shipmentSpecific: {
        shipmentType: "FCL",
        containerType: "40HC",
        containerCount: 1,
      },
      status: "draft",
      lifecycleStage: "request",
      transitionHistory: [],
      autoMatchedProviderIds: [],
      manuallyInvitedProviderIds: [],
      quotes: [],
      offerBatches: [],
      meta: {
        createdAt: now,
        updatedAt: now,
        createdBy: "uid-client-1",
        updatedBy: "uid-client-1",
      },
      ...overrides,
    };
  }

  it("maps ShipmentDocument into the unified canonical /rfqs shape without leaking clientNotes into adminNotes", () => {
    const doc = makeShipmentDoc();
    const rfq = buildCanonicalRfqFromShipment({
      shipmentDoc: doc,
      clientName: "Nour Hassan",
      clientCompany: "Atlas Homeware",
      clientNotes: "Deliver before Friday",
      createdAtIso: "2026-12-22T12:00:00Z",
    });

    expect(rfq.id).toBe("EI-2026-00042");
    expect(rfq.linkedShipmentId).toBe("ship-doc-1");
    expect(rfq.client).toBe("uid-client-1");
    expect(rfq.clientId).toBe("uid-client-1");
    expect(rfq.clientName).toBe("Nour Hassan");
    expect(rfq.clientCompany).toBe("Atlas Homeware");
    expect(rfq.mode).toBe("sea");
    expect(rfq.shipmentType).toBe("FCL");
    expect(rfq.route).toBe("Shanghai Port -> Alexandria Port");
    expect(rfq.weight).toBe("18,500 kg");
    expect(rfq.stage).toBe("request");
    expect(rfq.status).toBe("submitted");
    expect(rfq.versionNumber).toBe(1);
    expect(rfq.dispatchedProviders).toEqual([]);
    expect(rfq.quotes).toEqual([]);
    expect(rfq.clientNotes).toBe("Deliver before Friday");
    expect(rfq.adminNotes).toBeUndefined();
    expect(rfq.createdAt).toBe("2026-12-22T12:00:00Z");
  });

  it("normalizes legacy multimodal mode to sea and sets AIR shipmentType for air mode", () => {
    const multiRfq = buildCanonicalRfqFromShipment({
      shipmentDoc: makeShipmentDoc({ mode: "multimodal", shipmentSpecific: undefined }),
    });
    expect(multiRfq.mode).toBe("sea");

    const airRfq = buildCanonicalRfqFromShipment({
      shipmentDoc: makeShipmentDoc({ mode: "air", shipmentSpecific: undefined }),
    });
    expect(airRfq.mode).toBe("air");
    expect(airRfq.shipmentType).toBe("AIR");
  });
});
