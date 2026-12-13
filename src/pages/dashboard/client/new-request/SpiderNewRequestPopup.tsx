/**
 * @file src/pages/dashboard/client/new-request/SpiderNewRequestPopup.tsx
 * @description Master Orchestrator for the Figma `Client / New request — popup (EN + AR)` (1248:64424):
 *              - Step 0: Choose how to start (Manual | Packing list | Previous shipment)
 *              - Step 0b: Search & pick a previous shipment to clone
 *              - Step 1–4: Progressive-disclosure Manual Form or Packing List Short Form + Live Summary
 *              - Confirm Submit overlay -> persists real RFQ via `createClientRfq` + fires Request Submitted toast
 *              - Discard Guard overlay -> Save as draft (localStorage + Draft Saved toast) / Keep editing / Discard
 */

import React, { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useAuth } from "../../../../contexts/AuthContext";
import { useLanguage } from "../../../../contexts/LanguageContext";
import { createClientRfq } from "../../../../services/rfqService";
import { CanonicalShipmentData } from "../../../../types/domain";
import {
  ClientHomeRequestCardModel,
  FIGMA_CLIENT_HOME_REQUESTS,
} from "../home/clientHome.types";
import {
  computeRequestCompleteness,
  INITIAL_NEW_REQUEST_DRAFT,
  NewRequestDraftState,
  NewRequestPopupView,
  PACKING_LIST_PREFILL,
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

interface SpiderNewRequestPopupProps {
  open: boolean;
  previousShipments?: ClientHomeRequestCardModel[];
  onClose: () => void;
  onSubmitted: () => void;
  onDraftSaved: () => void;
}

export function SpiderNewRequestPopup({
  open,
  previousShipments = FIGMA_CLIENT_HOME_REQUESTS,
  onClose,
  onSubmitted,
  onDraftSaved,
}: SpiderNewRequestPopupProps) {
  const { user } = useAuth();
  const { isArabic } = useLanguage();
  const [view, setView] = useState<NewRequestPopupView>("choose_start");
  const [draft, setDraft] = useState<NewRequestDraftState>(
    INITIAL_NEW_REQUEST_DRAFT
  );
  const [isDirty, setIsDirty] = useState(false);
  const [showValidation, setShowValidation] = useState(false);
  const [showConfirmSubmit, setShowConfirmSubmit] = useState(false);
  const [showDiscardGuard, setShowDiscardGuard] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [clonedFromId, setClonedFromId] = useState<string | undefined>(
    undefined
  );

  const completeness = useMemo(() => computeRequestCompleteness(draft), [draft]);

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
    setDraft(INITIAL_NEW_REQUEST_DRAFT);
    setIsDirty(false);
    setShowValidation(false);
    setShowConfirmSubmit(false);
    setShowDiscardGuard(false);
    setClonedFromId(undefined);
    onClose();
  };

  const handleCloseAttempt = () => {
    if (isDirty && (view === "manual" || view === "packing_list")) {
      setShowDiscardGuard(true);
      return;
    }
    resetAndClose();
  };

  const handleUploadPackingList = (fileName: string) => {
    setDraft((prev) => ({
      ...prev,
      ...PACKING_LIST_PREFILL,
      packingListFileName: fileName,
    }));
    setIsDirty(true);
    setShowValidation(false);
    setView("packing_list");
  };

  const handleSelectPreviousShipment = (s: ClientHomeRequestCardModel) => {
    setDraft({
      ...INITIAL_NEW_REQUEST_DRAFT,
      operationType: s.direction === "Export" ? "export" : "import",
      freightMode: s.mode,
      shipmentSubtype:
        s.subMode === "FCL" ||
        s.subMode === "LCL" ||
        s.subMode === "FTL" ||
        s.subMode === "LTL"
          ? s.subMode
          : "",
      originLocation: s.originEn,
      destinationLocation: s.destinationEn,
      commodity: s.cargoNameEn,
      cargoReadyDate: "", // Auto-reset date when cloning per product rule
    });
    setClonedFromId(s.code);
    setIsDirty(true);
    setShowValidation(false);
    setView("manual");
  };

  const handleSaveDraft = () => {
    try {
      const existing = JSON.parse(
        localStorage.getItem("spider_client_drafts") || "[]"
      );
      existing.unshift({
        id: `DRAFT-${Date.now()}`,
        savedAt: new Date().toISOString(),
        draft,
      });
      localStorage.setItem(
        "spider_client_drafts",
        JSON.stringify(existing.slice(0, 10))
      );
    } catch {
      // Ignore storage quota errors
    }
    resetAndClose();
    onDraftSaved();
  };

  const handleReviewAndSubmit = () => {
    if (!completeness.isComplete) {
      setShowValidation(true);
      return;
    }
    setShowConfirmSubmit(true);
  };

  const handleConfirmSubmit = async () => {
    setIsSubmitting(true);
    try {
      const canonical: CanonicalShipmentData = {
        common: {
          operationType: draft.operationType || "import",
          operatingCountryId: draft.companyLocation || "EG",
          deliveryType: draft.destinationType === "address" ? "address" : "arrival",
          destinationCountryId: draft.companyLocation || "EG",
          acceptableDestinationLocationIds: draft.destinationLocation
            ? [draft.destinationLocation]
            : [],
          destinationLocationId: draft.destinationLocation,
          incotermLocationId: draft.originLocation,
          incoterm: draft.incoterm || "FOB",
          cargo: draft.commodity || "General cargo",
          hsCode: draft.hsCode || undefined,
          ready: draft.cargoReadyDate || new Date().toISOString().slice(0, 10),
          routingPreference: draft.routingPreference,
          notes: draft.notes || undefined,
        },
        specific: {
          shipmentType: (draft.shipmentSubtype.toLowerCase() || "") as
            | "fcl"
            | "lcl"
            | "ftl"
            | "ltl"
            | "",
          cargoWeight: draft.weightKg || undefined,
          cargoVolume: draft.volumeCbm || undefined,
          truckType: draft.truckType || undefined,
          dangerousGoods: draft.isDangerous ? "yes" : "no",
          refrigeratedCargo: draft.isRefrigerated ? "yes" : "no",
          requiredTemperature: draft.temperatureC || undefined,
        },
        legs: [
          {
            mode: (draft.freightMode || "sea") as "sea" | "air" | "road",
            shipmentType: draft.shipmentSubtype || undefined,
            originCountryId: "",
            originLocationId: draft.originLocation,
            destinationCountryId: draft.companyLocation,
            destinationLocationId: draft.destinationLocation,
          },
        ],
        paymentTerms: {
          type: draft.paymentTerms,
          creditDays: draft.paymentTerms === "credit" ? 30 : null,
          billOfLadingType:
            draft.blType === "Telex Release"
              ? "telex_release"
              : draft.blType === "Sea Waybill"
              ? "sea_waybill"
              : "original_bl",
        },
        attachments: [],
        msds: [],
      };

      await createClientRfq(canonical, user, clonedFromId);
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

  return createPortal(
    <div
      dir={isArabic ? "rtl" : "ltr"}
      className="fixed inset-0 z-[999] bg-[#051426]/55 backdrop-blur-[6px] flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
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
          mostRecent={previousShipments[1] || previousShipments[0]}
        />
      )}

      {view === "previous_shipment" && (
        <NewRequestPreviousPicker
          shipments={previousShipments}
          onBack={() => setView("choose_start")}
          onCancel={resetAndClose}
          onSelectShipment={handleSelectPreviousShipment}
        />
      )}

      {(view === "manual" || view === "packing_list") && (
        <div className="w-full max-w-[1180px] flex flex-col gap-3">
          <ClientSubmitErrorBanner
            message={submitError}
            onRetry={() => {
              setSubmitError(null);
              setShowConfirmSubmit(true);
            }}
            onDismiss={() => setSubmitError(null)}
          />
          <NewRequestManualAndPackingForm
          mode={view}
          companyName={user?.companyName || "Atlas Homeware"}
          draft={draft}
          completeness={completeness}
          showValidationErrors={showValidation}
          onUpdate={updateField}
          onBack={() => setView("choose_start")}
          onSwitchToPackingList={() =>
            handleUploadPackingList(
              draft.packingListFileName || "PL_Atlas_Homeware_Oct.pdf"
            )
          }
          onSwitchToManual={() => setView("manual")}
          onSwitchToPrevious={() => setView("previous_shipment")}
          onReplacePackingFile={(name) =>
            updateField("packingListFileName", name)
          }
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
