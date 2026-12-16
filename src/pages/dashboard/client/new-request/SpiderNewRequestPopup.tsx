/**
 * @file src/pages/dashboard/client/new-request/SpiderNewRequestPopup.tsx
 * @description Master Orchestrator for the Figma `Client / New request — popup (EN + AR)` (1248:64424):
 *              - Step 0: Choose how to start (Manual | Packing list | Previous shipment)
 *              - Step 0b: Search & pick a previous shipment to clone (full canonical fields, date auto-reset)
 *              - Step 1–4: Progressive-disclosure Manual Form or Packing List Short Form + Live Summary
 *              - Real client-side Packing List parser (CSV/TXT/JSON) & binary file attachment
 *              - World Seaports & Airports dynamic lookup by country
 *              - Persistent resumable Drafts scoped per user + Monthly Quota enforcement
 *              - Confirm Submit overlay -> persists real RFQ via `createClientRfq`
 */

import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useAuth } from "../../../../contexts/AuthContext";
import { useLanguage } from "../../../../contexts/LanguageContext";
import { useBodyScrollLock } from "../../../../hooks/useBodyScrollLock";
import { createClientRfq } from "../../../../services/rfqService";
import { CanonicalShipmentData } from "../../../../types/domain";
import { findCountryByEnName } from "../../../../features/auth/domain/countries";
import { ClientHomeRequestCardModel } from "../home/clientHome.types";
import {
  computeRequestCompleteness,
  ContainerSizeOption,
  INITIAL_NEW_REQUEST_DRAFT,
  NewRequestDraftState,
  NewRequestPopupView,
} from "./newRequestPopup.types";
import {
  NewRequestChooseStart,
  NewRequestPreviousPicker,
} from "./NewRequestStartAndPrevious";
import { NewRequestManualAndPackingForm } from "./NewRequestManualAndPackingForm";
import {
  ConfirmSubmitOverlay,
  DiscardRequestOverlay,
} from "./NewRequestConfirmOverlays";
import { ClientSubmitErrorBanner } from "../shared/ClientSystemStates";
import {
  deleteClientDraft,
  parsePackingListFile,
  saveClientDraft,
  SavedClientDraft,
} from "../shared/clientLogic";

interface SpiderNewRequestPopupProps {
  open: boolean;
  previousShipments?: ClientHomeRequestCardModel[];
  initialDraft?: SavedClientDraft | null;
  isLimitReached?: boolean;
  monthlyLimit?: number;
  onClose: () => void;
  onSubmitted: () => void;
  onDraftSaved: () => void;
}

export function SpiderNewRequestPopup({
  open,
  previousShipments = [],
  initialDraft = null,
  isLimitReached = false,
  monthlyLimit = 2,
  onClose,
  onSubmitted,
  onDraftSaved,
}: SpiderNewRequestPopupProps) {
  const { user } = useAuth();
  const { isArabic, t } = useLanguage();

  const defaultCompanyCountry = useMemo(() => {
    const found = user?.country ? findCountryByEnName(user.country) : undefined;
    return found?.en || "Egypt";
  }, [user?.country]);

  const buildFreshDraft = (): NewRequestDraftState => {
    const compIso = findCountryByEnName(defaultCompanyCountry)?.code || "EG";
    return {
      ...INITIAL_NEW_REQUEST_DRAFT,
      companyLocation: defaultCompanyCountry,
      destinationCountry: compIso,
      originCountry: compIso === "CN" ? "EG" : "CN",
    };
  };

  const [view, setView] = useState<NewRequestPopupView>(() =>
    initialDraft ? "manual" : "choose_start"
  );
  const [draft, setDraft] = useState<NewRequestDraftState>(() =>
    initialDraft ? { ...buildFreshDraft(), ...initialDraft.draft } : buildFreshDraft()
  );
  const [activeDraftId, setActiveDraftId] = useState<string | undefined>(
    initialDraft?.id
  );
  const [isDirty, setIsDirty] = useState(Boolean(initialDraft));
  const [showValidation, setShowValidation] = useState(false);
  const [showConfirmSubmit, setShowConfirmSubmit] = useState(false);
  const [showDiscardGuard, setShowDiscardGuard] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [clonedFromId, setClonedFromId] = useState<string | undefined>(
    undefined
  );

  // Sync when opening with a saved draft to resume
  useEffect(() => {
    if (!open) return;
    if (initialDraft) {
      setDraft({ ...buildFreshDraft(), ...initialDraft.draft });
      setActiveDraftId(initialDraft.id);
      setView("manual");
      setIsDirty(true);
      setShowValidation(false);
      setSubmitError(null);
    } else {
      setDraft(buildFreshDraft());
      setActiveDraftId(undefined);
      setView("choose_start");
      setIsDirty(false);
      setShowValidation(false);
      setSubmitError(null);
      setClonedFromId(undefined);
    }
  }, [open, initialDraft?.id]);

  const completeness = useMemo(() => computeRequestCompleteness(draft), [draft]);

  const handleCloseAttempt = () => {
    if (isDirty && (view === "manual" || view === "packing_list")) {
      setShowDiscardGuard(true);
      return;
    }
    resetAndClose();
  };

  useBodyScrollLock(open, () => {
    if (showConfirmSubmit) setShowConfirmSubmit(false);
    else if (showDiscardGuard) setShowDiscardGuard(false);
    else handleCloseAttempt();
  });

  if (!open) return null;

  const updateField = <K extends keyof NewRequestDraftState>(
    key: K,
    val: NewRequestDraftState[K]
  ) => {
    setDraft((prev) => ({ ...prev, [key]: val }));
    setIsDirty(true);
  };

  const resetAndClose = () => {
    setView("choose_start");
    setDraft(buildFreshDraft());
    setActiveDraftId(undefined);
    setIsDirty(false);
    setShowValidation(false);
    setShowConfirmSubmit(false);
    setShowDiscardGuard(false);
    setClonedFromId(undefined);
    setSubmitError(null);
    onClose();
  };

  const handleUploadPackingList = async (file: File | null) => {
    if (!file) {
      setView("packing_list");
      return;
    }
    const parsed = await parsePackingListFile(file);
    setDraft((prev) => ({
      ...prev,
      ...parsed.patch,
      packingListFileName: parsed.fileName,
      packingListExtracted: parsed.autoExtracted,
      packingListExtractedFields: parsed.extractedFieldNames,
    }));
    setIsDirty(true);
    setShowValidation(false);
    setView("packing_list");
  };

  const handleSelectPreviousShipment = (s: ClientHomeRequestCardModel) => {
    const raw = s.rawRfq;
    const canon = raw?.shipment;
    const validSizes: ContainerSizeOption[] = [
      "20' GP",
      "40' GP",
      "40' HC",
      "20' Reefer",
      "40' Reefer",
      "Flat Rack",
      "Open Top",
      "RORO",
    ];
    const clonedContainers =
      canon?.specific?.containers && canon.specific.containers.length > 0
        ? canon.specific.containers.map((c, idx) => ({
            id: `c-clone-${idx}-${Date.now()}`,
            size: (validSizes.includes(c.type as ContainerSizeOption)
              ? c.type
              : "40' HC") as ContainerSizeOption,
            qty: Number(c.quantity) || 1,
          }))
        : INITIAL_NEW_REQUEST_DRAFT.containers;

    const opType =
      canon?.common?.operationType === "export" || s.direction === "Export"
        ? "export"
        : "import";
    const originIso =
      canon?.legs?.[0]?.originCountryId ||
      raw?.originCode ||
      (opType === "export" ? "EG" : "CN");
    const destIso =
      canon?.legs?.[0]?.destinationCountryId ||
      canon?.common?.destinationCountryId ||
      raw?.destinationCode ||
      (opType === "export" ? "AE" : "EG");

    setDraft({
      ...buildFreshDraft(),
      operationType: opType,
      freightMode: s.mode,
      shipmentSubtype:
        s.subMode === "FCL" ||
        s.subMode === "LCL" ||
        s.subMode === "FTL" ||
        s.subMode === "LTL"
          ? s.subMode
          : "",
      originCountry: originIso,
      destinationCountry: destIso,
      originLocation: s.originEn,
      destinationLocation: s.destinationEn,
      incoterm: canon?.common?.incoterm || raw?.incoterm || "FOB",
      commodity: canon?.common?.cargo || s.cargoNameEn,
      hsCode: canon?.common?.hsCode || "",
      cargoReadyDate: "", // Auto-reset date when cloning per product rule
      containers: clonedContainers,
      weightKg:
        canon?.specific?.cargoWeight ||
        canon?.specific?.grossWeight ||
        (raw?.weightKg ? String(raw.weightKg) : ""),
      volumeCbm:
        canon?.specific?.cargoVolume ||
        (raw?.volumeCbm ? String(raw.volumeCbm) : ""),
      truckType: canon?.specific?.truckType || "Curtainsider",
      isDangerous: canon?.specific?.dangerousGoods === "yes",
      isRefrigerated: canon?.specific?.refrigeratedCargo === "yes",
      temperatureC: canon?.specific?.requiredTemperature || "",
      routingPreference: canon?.common?.routingPreference || "both",
      paymentTerms: canon?.paymentTerms?.type === "credit" ? "credit" : "cash",
      creditDays: canon?.paymentTerms?.creditDays
        ? String(canon.paymentTerms.creditDays)
        : "30",
      notes: canon?.common?.notes || raw?.clientNotes || "",
    });
    setClonedFromId(s.code);
    setIsDirty(true);
    setShowValidation(false);
    setView("manual");
  };

  const handleSaveDraft = () => {
    saveClientDraft(draft, user?.uid, activeDraftId);
    resetAndClose();
    onDraftSaved();
  };

  const handleReviewAndSubmit = () => {
    if (isLimitReached) {
      setSubmitError(
        t(
          `Monthly limit reached (${monthlyLimit}/${monthlyLimit}). Save as draft or contact Spider to increase your allowance.`,
          `تم بلوغ الحد الشهري (${monthlyLimit}/${monthlyLimit}). يمكنك حفظ الطلب كمسودة أو التواصل مع فريق Spider لزيادة الرصيد.`
        )
      );
      return;
    }
    if (!completeness.isComplete) {
      setShowValidation(true);
      return;
    }
    setSubmitError(null);
    setShowConfirmSubmit(true);
  };

  const handleConfirmSubmit = async () => {
    if (isLimitReached) {
      setShowConfirmSubmit(false);
      return;
    }
    setIsSubmitting(true);
    try {
      const compIso = findCountryByEnName(draft.companyLocation)?.code || "EG";
      const hasDims = Boolean(draft.dimLength && draft.dimWidth && draft.dimHeight);
      const composedNotes = [
        draft.notes.trim(),
        draft.isDangerous && draft.dgUnClass.trim()
          ? `DG: ${draft.dgUnClass.trim()}`
          : "",
        draft.freeTimeDays.trim()
          ? `Requested free time: ${draft.freeTimeDays.trim()} days`
          : "",
      ]
        .filter(Boolean)
        .join(" | ");

      const canonical: CanonicalShipmentData = {
        common: {
          operationType: draft.operationType || "import",
          operatingCountryId: compIso,
          deliveryType: draft.destinationType === "address" ? "address" : "arrival",
          destinationCountryId: draft.destinationCountry || compIso,
          acceptableDestinationLocationIds:
            draft.destinationCodes.length > 0
              ? draft.destinationCodes
              : draft.destinationLocation
              ? [draft.destinationLocation]
              : [],
          destinationLocationId: draft.destinationLocation,
          destinationAddress:
            draft.destinationType === "address" ? draft.destinationLocation : undefined,
          incotermCountryId: draft.originCountry || "CN",
          incotermLocationId: draft.originLocation,
          acceptableDepartureLocationIds:
            draft.originCodes.length > 0
              ? draft.originCodes
              : draft.originLocation
              ? [draft.originLocation]
              : [],
          exportDepartureType:
            draft.operationType === "export"
              ? draft.freightMode === "air"
                ? "airport"
                : draft.freightMode === "road"
                ? "address"
                : "port"
              : "",
          exportDepartureAddress:
            draft.operationType === "export" ? draft.originLocation : undefined,
          incoterm: draft.incoterm || "FOB",
          cargo: draft.commodity || "General cargo",
          hsCode: draft.hsCode || undefined,
          ready: draft.cargoReadyDate || new Date().toISOString().slice(0, 10),
          routingPreference: draft.routingPreference,
          notes: composedNotes || undefined,
        },
        specific: {
          shipmentType: (draft.shipmentSubtype.toLowerCase() || "") as
            | "fcl"
            | "lcl"
            | "ftl"
            | "ltl"
            | "",
          containers:
            draft.freightMode === "sea" && draft.shipmentSubtype === "FCL"
              ? draft.containers.map((c) => ({
                  containerLineId: c.id,
                  type: c.size,
                  quantity: c.qty,
                }))
              : undefined,
          overweightStatus: draft.overweight ? "overweight" : "no_overweight",
          cargoWeight: draft.weightKg || undefined,
          cargoVolume: draft.volumeCbm || undefined,
          dimensions: hasDims
            ? [
                {
                  id: "dim-1",
                  length: draft.dimLength,
                  width: draft.dimWidth,
                  height: draft.dimHeight,
                  unit: draft.dimUnit,
                },
              ]
            : undefined,
          packageType: draft.packagingType || undefined,
          stackable: draft.stackable,
          priority: draft.freightMode === "air" ? draft.airPriority : undefined,
          truckType: draft.freightMode === "road" ? draft.truckType : undefined,
          pickupDate: draft.pickupDate || undefined,
          deliveryDate: draft.deliveryDate || undefined,
          dangerousGoods: draft.isDangerous ? "yes" : "no",
          refrigeratedCargo: draft.isRefrigerated ? "yes" : "no",
          requiredTemperature: draft.temperatureC || undefined,
          specialHandling: draft.isDangerous && draft.dgUnClass ? draft.dgUnClass : undefined,
        },
        legs: [
          {
            mode: (draft.freightMode || "sea") as "sea" | "air" | "road",
            shipmentType: draft.shipmentSubtype || undefined,
            originCountryId: draft.originCountry || "",
            originLocationId: draft.originLocation,
            destinationCountryId: draft.destinationCountry || compIso,
            destinationLocationId: draft.destinationLocation,
          },
        ],
        paymentTerms: {
          type: draft.paymentTerms,
          creditDays:
            draft.paymentTerms === "credit"
              ? parseInt(draft.creditDays, 10) || 30
              : null,
          billOfLadingType:
            draft.blType === "Telex Release"
              ? "telex_release"
              : draft.blType === "Sea Waybill"
              ? "sea_waybill"
              : "original_bl",
        },
        attachments: draft.packingListFileName
          ? [
              {
                id: `pl-${Date.now()}`,
                name: draft.packingListFileName,
                size: 0,
                type: "packing_list",
                category: "packing_list",
                uploadedAt: new Date().toISOString(),
                visibility: "internal",
              },
            ]
          : [],
        msds: [],
      };

      await createClientRfq(canonical, user, clonedFromId, draft.shipmentCode.trim() || undefined);

      // Remove resumed draft once successfully submitted
      if (activeDraftId) {
        deleteClientDraft(activeDraftId, user?.uid);
      }

      setSubmitError(null);
      resetAndClose();
      onSubmitted();
    } catch (err) {
      setShowConfirmSubmit(false);
      setSubmitError(
        err instanceof Error ? err.message : "Failed to submit request"
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const nonDraftPrevious = useMemo(
    () => previousShipments.filter((s) => !s.isDraft),
    [previousShipments]
  );

  return createPortal(
    <div
      dir={isArabic ? "rtl" : "ltr"}
      className="fixed inset-0 z-[999] bg-[#051426]/65 flex items-start sm:items-center justify-center p-0 sm:p-4 lg:p-6 overflow-y-auto overscroll-contain"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleCloseAttempt();
      }}
    >
      {view === "choose_start" && (
        <NewRequestChooseStart
          onStartManual={() => {
            setShowValidation(false);
            setView("manual");
          }}
          onUploadPackingList={handleUploadPackingList}
          onChoosePrevious={() => setView("previous_shipment")}
          onClose={resetAndClose}
          mostRecent={nonDraftPrevious[0]}
          hasPreviousShipments={nonDraftPrevious.length > 0}
        />
      )}

      {view === "previous_shipment" && (
        <NewRequestPreviousPicker
          shipments={nonDraftPrevious}
          onBack={() => setView("choose_start")}
          onCancel={resetAndClose}
          onSelectShipment={handleSelectPreviousShipment}
        />
      )}

      {(view === "manual" || view === "packing_list") && (
        <div className="w-full max-w-[1180px] flex flex-col gap-2 sm:gap-3 my-auto">
          <ClientSubmitErrorBanner
            message={submitError}
            onRetry={() => {
              setSubmitError(null);
              if (!isLimitReached) setShowConfirmSubmit(true);
            }}
            onDismiss={() => setSubmitError(null)}
          />
          <NewRequestManualAndPackingForm
            mode={view}
            companyName={user?.companyName || user?.displayName || "My Company"}
            draft={draft}
            completeness={completeness}
            showValidationErrors={showValidation}
            isLimitReached={isLimitReached}
            monthlyLimit={monthlyLimit}
            onUpdate={updateField}
            onBack={() => setView("choose_start")}
            onSwitchToPackingList={() => setView("packing_list")}
            onSwitchToManual={() => setView("manual")}
            onSwitchToPrevious={() => setView("previous_shipment")}
            onReplacePackingFile={handleUploadPackingList}
            onCloseAttempt={handleCloseAttempt}
            onReviewAndSubmit={handleReviewAndSubmit}
            onSaveDraft={handleSaveDraft}
          />
        </div>
      )}

      {showConfirmSubmit && (
        <ConfirmSubmitOverlay
          isSubmitting={isSubmitting}
          onBackToEdit={() => setShowConfirmSubmit(false)}
          onConfirm={handleConfirmSubmit}
        />
      )}

      {showDiscardGuard && (
        <DiscardRequestOverlay
          onSaveAsDraft={handleSaveDraft}
          onKeepEditing={() => setShowDiscardGuard(false)}
          onDiscard={resetAndClose}
        />
      )}
    </div>,
    document.body
  );
}
