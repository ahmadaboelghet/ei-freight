/**
 * @file src/pages/dashboard/provider/types.ts
 * @description Types and domain models for the Service Provider (Carrier) workspace.
 */

import { BestAvailableRateBenchmark, ShipmentMode } from "../../../types/domain";

export interface ProviderAdditionalCharge {
  id: string;
  label: string;
  currency: string;
  amount: number;
}

export interface ProviderQuoteDetail {
  id?: string;
  freightRate: number;
  originCharges: number;
  destCharges: number;
  totalPrice: number;
  currency?: string;
  transitDays: number;
  routingType: "direct" | "transit";
  serviceType?: "liner" | "nvocc";
  shippingLine?: string;
  departurePort?: string;
  arrivalPort?: string;
  vesselName?: string;
  etd?: string;
  freeTimeDays?: number;
  dischargeTotalsByCurrency?: Record<string, number>;
  additionalCharges?: ProviderAdditionalCharge[];
  validUntil: string;
  carrierNotes?: string;
  submittedAt?: string;
  status: "active" | "selected" | "declined" | "withdrawn";
  offerVersion?: number;
  submittedAgainstVersion?: number;
  reconfirmedVersion?: number;
  reconfirmedAt?: string;
  revisionStatus?: "pending_reconfirmation" | "reconfirmed" | "updated";
  history?: Array<{
    version: number;
    price: number;
    currency: string;
    arrivalPort: string;
    transitDays: number;
    metaEn: string;
    metaAr: string;
    isCurrent?: boolean;
  }>;
}

export interface ProviderRfqContainerSpec {
  id: string;
  label: string;
  quantity: number;
}

export interface ProviderMatchedRfq {
  id: string;
  mode: ShipmentMode;
  modeLabel: string;
  modeIcon: string;
  shipmentType?: string;
  operationType?: "import" | "export";
  route: string;
  origin: string;
  originCode?: string;
  originCountry?: string;
  alsoAcceptedOrigins?: string[];
  destination: string;
  destinationCode?: string;
  destinationCountry?: string;
  deliveryType?: "arrival" | "address";
  incoterm?: string;
  cargo: string;
  hsCode?: string;
  weight: string;
  weightKg: number;
  overweight?: boolean;
  dangerousGoods?: boolean;
  temperatureControl?: string;
  cargoReadyDate?: string;
  createdAt?: string;
  containerType?: string;
  containerSpecs?: ProviderRfqContainerSpec[];
  routingPreference?: string;
  servicePreference?: string;
  documents?: Array<{ name: string; sizeLabel: string; url?: string }>;
  deadlineDays: number;
  stage?: string;
  status?: string;
  finalCallClosed?: boolean;
  finalCallLockLabel?: string;
  finalCall?: {
    active: boolean;
    status?: "active" | "closed";
    endsAt?: string;
    visibleFields?: string[];
    note?: string;
    bestOfferSummary?: string;
  };
  bestAvailableRate?: BestAvailableRateBenchmark;
  versionNumber?: number;
  amendment?: {
    publishedAtEn: string;
    publishedAtAr: string;
    changedFields: Array<{
      fieldEn: string;
      fieldAr: string;
      previousEn: string;
      previousAr: string;
      updatedEn: string;
      updatedAr: string;
      type?: "modified" | "added";
    }>;
  };
  tracking?: {
    status: "scheduled" | "departed" | "arrived";
    atdOrEtd: string;
    plannedEtd?: string;
    etaOrAta: string;
    blStatus?: "not_released" | "pending" | "released";
    blDate?: string;
  };
  hasSubmitted: boolean;
  mySubmittedPrice?: number;
  quote?: ProviderQuoteDetail;
  myQuotes?: ProviderQuoteDetail[];
}

export interface ProviderAnalyticsData {
  timePeriod: string;
  quotesSubmitted: number;
  quotesSelected: number;
  inProgress: number;
  completedShipments: number;
  grossVolumeText: string;
  winRateText: string;
  containersCount: number;
  responseRateText: string;
  chartData: Array<{
    period: string;
    submitted: number;
    selected: number;
  }>;
}

export interface ProviderCapabilities {
  companyName: string;
  isVerified: boolean;
  partnerType: string;
  scope: {
    import: boolean;
    export: boolean;
    liner: boolean;
    nvocc: boolean;
  };
  classification: "freight_forwarder" | "shipping_line" | "customs_broker" | "trucking" | "3pl";
  modes: {
    sea: boolean;
    air: boolean;
    road: boolean;
    multimodal: boolean;
  };
  servedCountries: string[];
  servedLocations: string[];
}
