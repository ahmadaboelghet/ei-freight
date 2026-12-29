/**
 * @file src/pages/dashboard/client/new-request/SpiderNewRequestPopup.tsx
 * @description Master Orchestrator for the Spider Business Client Request Popup (v2.0 spec):
 *              - Step 0: Choose how to start (Manual | Packing list | Previous shipment)
 *              - Step 0b: Search & pick an eligible previous shipment to clone
 *              - Step 1: Progressive-disclosure Form + Live Summary Sidebar
 *              - Step 2: Dedicated Commercial Review Screen with Edit-per-section
 *              - Real file upload via `uploadRfqFileApi` (general = internal, MSDS = invited_providers)
 *              - Dirty-close confirmation guard whenever closing a populated workspace
 *              - Monthly allowance enforcement + full branch-aware validation on Review & Submit
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useAuth } from "../../../../contexts/AuthContext";
import { useLanguage } from "../../../../contexts/LanguageContext";
import { useBodyScrollLock } from "../../../../hooks/useBodyScrollLock";
import { createClientRfq } from "../../../../services/rfqService";
import { uploadRfqFileApi } from "../../../../services/clientBackendService";
import { CanonicalAttachment, CanonicalMsds } from "../../../../types/domain";
import { findCountryByEnName } from "../../../../features/auth/domain/countries";
import { ClientHomeRequestCardModel } from "../home/clientHome.types";
import {
  buildCanonicalShipmentPayload,
  clonePreviousShipmentToDraft,
  computeRequestCompleteness,
  createFreshDraft,
  DraftFileItem,
  isEligiblePreviousShipment,
  NewRequestDraftState,
  NewRequestPopupView,
  normalizeLoadedDraft,
  syncCompatibilityStrings,
  validateDraftForReview,
  ValidationSection,
} from "./newRequestPopup.types";
import {
  NewRequestChooseStart,
  NewRequestPreviousPicker,
} from "./NewRequestStartAndPrevious";
import { NewRequestManualAndPackingForm } from "./NewRequestManualAndPackingForm";
import { NewRequestReviewScreen } from "./NewRequestReviewScreen";
import { DiscardRequestOverlay } from "./NewRequestConfirmOverlays";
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
    return { en: found?.en || "Egypt", code: found?.code || "EG" };
  }, [user?.country]);

  const buildFresh = useCallback(
    () => createFreshDraft(defaultCompanyCountry.en, defaultCompanyCountry.code),
    [defaultCompanyCountry.en, defaultCompanyCountry.code]
  );

  const [view, setView] = useState<NewRequestPopupView>(() =>
    initialDraft ? "manual" : "choose_start"
  );
  const [returnMode, setReturnMode] = useState<"manual" | "packing_list">("manual");
  const [draft, setDraft] = useState<NewRequestDraftState>(() =>
    initialDraft
      ? normalizeLoadedDraft(
          initialDraft.draft as unknown as Record<string, unknown>,
          defaultCompanyCountry.en,
          defaultCompanyCountry.code
        )
      : buildFresh()
  );
  const [activeDraftId, setActiveDraftId] = useState<string | undefined>(
    initialDraft?.id
  );
  const [isDirty, setIsDirty] = useState(Boolean(initialDraft));
  const [showValidation, setShowValidation] = useState(false);
  const [focusSection, setFocusSection] = useState<ValidationSection | null>(null);
  const [showDiscardGuard, setShowDiscardGuard] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [clonedFromId, setClonedFromId] = useState<string | undefined>(undefined);

  // Track raw File binaries for real upload & revoke blob preview URLs cleanly
  const pendingFilesRef = useRef<Map<string, File>>(new Map());
  const previewUrlsRef = useRef<Set<string>>(new Set());

  const cleanupBlobUrls = useCallback(() => {
    previewUrlsRef.current.forEach((url) => {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // Ignore
      }
    });
    previewUrlsRef.current.clear();
    pendingFilesRef.current.clear();
  }, []);

  useEffect(() => {
    return () => {
      cleanupBlobUrls();
    };
  }, [cleanupBlobUrls]);

  const initSyncRef = useRef({ initialDraft, buildFresh, defaultCompanyCountry });
  initSyncRef.current = { initialDraft, buildFresh, defaultCompanyCountry };

  // Sync when opening with a saved draft to resume
  useEffect(() => {
    if (!open) return;
    cleanupBlobUrls();
    const {
      initialDraft: draftToLoad,
      buildFresh: createFresh,
      defaultCompanyCountry: companyCountry,
    } = initSyncRef.current;
    if (draftToLoad) {
      setDraft(
        normalizeLoadedDraft(
          draftToLoad.draft as unknown as Record<string, unknown>,
          companyCountry.en,
          companyCountry.code
        )
      );
      setActiveDraftId(draftToLoad.id);
      setReturnMode("manual");
      setView("manual");
      setIsDirty(true);
      setShowValidation(false);
      setSubmitError(null);
      setFocusSection(null);
    } else {
      setDraft(createFresh());
      setActiveDraftId(undefined);
      setReturnMode("manual");
      setView("choose_start");
      setIsDirty(false);
      setShowValidation(false);
      setSubmitError(null);
      setFocusSection(null);
      setClonedFromId(undefined);
    }
  }, [open, initialDraft?.id, cleanupBlobUrls]);

  const validation = useMemo(() => validateDraftForReview(draft), [draft]);
  const completeness = useMemo(() => computeRequestCompleteness(draft), [draft]);

  const eligiblePrevious = useMemo(
    () => previousShipments.filter(isEligiblePreviousShipment),
    [previousShipments]
  );

  const resetAndClose = useCallback(() => {
    cleanupBlobUrls();
    setView("choose_start");
    setReturnMode("manual");
    setDraft(buildFresh());
    setActiveDraftId(undefined);
    setIsDirty(false);
    setShowValidation(false);
    setShowDiscardGuard(false);
    setFocusSection(null);
    setClonedFromId(undefined);
    setSubmitError(null);
    onClose();
  }, [buildFresh, cleanupBlobUrls, onClose]);

  const handleCloseAttempt = useCallback(() => {
    if (isSubmitting) return;
    if (isDirty && (view === "manual" || view === "packing_list" || view === "review")) {
      setShowDiscardGuard(true);
      return;
    }
    resetAndClose();
  }, [isDirty, isSubmitting, resetAndClose, view]);

  useBodyScrollLock(open, () => {
    if (showDiscardGuard) setShowDiscardGuard(false);
    else handleCloseAttempt();
  });

  if (!open) return null;

  const replaceDraft = (next: NewRequestDraftState) => {
    setDraft(syncCompatibilityStrings(next));
    setIsDirty(true);
  };

  const patchDraft = (patch: Partial<NewRequestDraftState>) => {
    setDraft((prev) => syncCompatibilityStrings({ ...prev, ...patch }));
    setIsDirty(true);
  };

  const handleAddFile = (
    category: "general" | "msds",
    file: File,
    item: DraftFileItem,
    replaceId?: string
  ) => {
    pendingFilesRef.current.set(item.id, file);
    if (item.previewUrl) {
      previewUrlsRef.current.add(item.previewUrl);
    }

    setDraft((prev) => {
      const key = category === "msds" ? "msdsFiles" : "attachments";
      const existing = prev[key];
      let nextList: DraftFileItem[];
      if (replaceId) {
        const prevItem = existing.find((f) => f.id === replaceId);
        if (prevItem?.previewUrl && prevItem.previewUrl !== item.previewUrl) {
          URL.revokeObjectURL(prevItem.previewUrl);
          previewUrlsRef.current.delete(prevItem.previewUrl);
        }
        nextList = existing.map((f) => (f.id === replaceId ? item : f));
      } else {
        nextList = [...existing, item];
      }
      return { ...prev, [key]: nextList };
    });
    setIsDirty(true);
  };

  const handleRemoveFile = (category: "general" | "msds", fileId: string) => {
    pendingFilesRef.current.delete(fileId);
    setDraft((prev) => {
      const key = category === "msds" ? "msdsFiles" : "attachments";
      const target = prev[key].find((f) => f.id === fileId);
      if (target?.previewUrl) {
        URL.revokeObjectURL(target.previewUrl);
        previewUrlsRef.current.delete(target.previewUrl);
      }
      return { ...prev, [key]: prev[key].filter((f) => f.id !== fileId) };
    });
    setIsDirty(true);
  };

  const handleAddContainerPhoto = (
    rowId: string,
    file: File,
    item: DraftFileItem,
    replaceId?: string
  ) => {
    pendingFilesRef.current.set(item.id, file);
    if (item.previewUrl) {
      previewUrlsRef.current.add(item.previewUrl);
    }

    setDraft((prev) => ({
      ...prev,
      containers: prev.containers.map((row) => {
        if (row.id !== rowId) return row;
        const existing = row.photos || [];
        let nextPhotos: DraftFileItem[];
        if (replaceId) {
          const prevItem = existing.find((p) => p.id === replaceId);
          if (prevItem?.previewUrl && prevItem.previewUrl !== item.previewUrl) {
            URL.revokeObjectURL(prevItem.previewUrl);
            previewUrlsRef.current.delete(prevItem.previewUrl);
          }
          pendingFilesRef.current.delete(replaceId);
          nextPhotos = existing.map((p) => (p.id === replaceId ? item : p));
        } else {
          nextPhotos = [...existing, item];
        }
        return { ...row, photos: nextPhotos };
      }),
    }));
    setIsDirty(true);
  };

  const handleRemoveContainerPhoto = (rowId: string, fileId: string) => {
    pendingFilesRef.current.delete(fileId);
    setDraft((prev) => ({
      ...prev,
      containers: prev.containers.map((row) => {
        if (row.id !== rowId) return row;
        const existing = row.photos || [];
        const target = existing.find((p) => p.id === fileId);
        if (target?.previewUrl) {
          URL.revokeObjectURL(target.previewUrl);
          previewUrlsRef.current.delete(target.previewUrl);
        }
        return { ...row, photos: existing.filter((p) => p.id !== fileId) };
      }),
    }));
    setIsDirty(true);
  };

  const handleUploadPackingList = async (file: File | null) => {
    if (!file) {
      setReturnMode("packing_list");
      setView("packing_list");
      return;
    }
    const parsed = await parsePackingListFile(file);
    setDraft((prev) =>
      syncCompatibilityStrings({
        ...prev,
        ...parsed.patch,
        packingListFileName: parsed.fileName,
        packingListExtracted: parsed.autoExtracted,
        packingListExtractedFields: parsed.extractedFieldNames,
      })
    );
    setIsDirty(true);
    setShowValidation(false);
    setReturnMode("packing_list");
    setView("packing_list");
  };

  const handleSelectPreviousShipment = (s: ClientHomeRequestCardModel) => {
    cleanupBlobUrls();
    const cloned = clonePreviousShipmentToDraft(
      s,
      defaultCompanyCountry.en,
      defaultCompanyCountry.code
    );
    setDraft(cloned);
    setClonedFromId(s.code);
    setIsDirty(true);
    setShowValidation(false);
    setReturnMode("manual");
    setView("manual");
  };

  const handleSaveDraft = () => {
    // Strip transient blob preview URLs before saving to localStorage
    const cleanDraft: NewRequestDraftState = {
      ...draft,
      attachments: draft.attachments.map((a) => ({ ...a, previewUrl: undefined })),
      msdsFiles: draft.msdsFiles.map((m) => ({ ...m, previewUrl: undefined })),
      containers: draft.containers.map((c) => ({
        ...c,
        photos: (c.photos || []).map((p) => ({ ...p, previewUrl: undefined })),
      })),
    };
    saveClientDraft(cleanDraft, user?.uid, activeDraftId);
    resetAndClose();
    onDraftSaved();
  };

  const handleGoToReview = () => {
    if (isLimitReached) {
      setSubmitError(
        t(
          `Monthly limit reached (${monthlyLimit}/${monthlyLimit}). Save as draft or contact Spider to increase your allowance.`,
          `تم بلوغ الحد الشهري (${monthlyLimit}/${monthlyLimit}). يمكنك حفظ الطلب كمسودة أو التواصل مع فريق Spider لزيادة الرصيد.`
        )
      );
      return;
    }
    const latest = validateDraftForReview(draft);
    if (!latest.valid) {
      setShowValidation(true);
      if (latest.errors[0]) {
        setFocusSection(latest.errors[0].section);
      }
      return;
    }
    setSubmitError(null);
    setView("review");
  };

  const handleFinalSubmit = async () => {
    if (isLimitReached) {
      setSubmitError(
        t(
          `Monthly limit reached (${monthlyLimit}/${monthlyLimit}).`,
          `تم بلوغ الحد الشهري (${monthlyLimit}/${monthlyLimit}).`
        )
      );
      return;
    }
    const latest = validateDraftForReview(draft);
    if (!latest.valid) {
      setShowValidation(true);
      setView(returnMode);
      if (latest.errors[0]) setFocusSection(latest.errors[0].section);
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);
    try {
      // Upload any local general attachments
      const uploadedAttachments: CanonicalAttachment[] = await Promise.all(
        draft.attachments.map(async (item) => {
          const rawFile = pendingFilesRef.current.get(item.id);
          let storageRef = item.storageReference;
          if (rawFile) {
            const uploaded = await uploadRfqFileApi("general", rawFile);
            storageRef = uploaded.storageReference;
          }
          return {
            id: item.id,
            name: item.name,
            size: item.size,
            type: item.type,
            category: item.category,
            uploadedAt: item.uploadedAt,
            storageReference: storageRef,
            visibility: "internal" as const,
            status: "ready",
            available: true,
          };
        })
      );

      // Upload any fresh available MSDS files (DG only)
      const uploadedMsds: CanonicalMsds[] = draft.isDangerous
        ? await Promise.all(
            draft.msdsFiles
              .filter((m) => m.available && m.status !== "reconfirmation_required")
              .map(async (item) => {
                const rawFile = pendingFilesRef.current.get(item.id);
                let storageRef = item.storageReference;
                if (rawFile) {
                  const uploaded = await uploadRfqFileApi("msds", rawFile);
                  storageRef = uploaded.storageReference;
                }
                return {
                  id: item.id,
                  name: item.name,
                  size: item.size,
                  type: item.type,
                  uploadedAt: item.uploadedAt,
                  available: true,
                  status: "ready",
                  storageReference: storageRef,
                  visibility: "invited_providers" as const,
                };
              })
          )
        : [];

      // Upload any optional cargo photos on eligible FCL container rows
      const uploadedCargoPhotosByRowId: Record<string, CanonicalAttachment[]> = {};
      if (draft.freightMode === "sea" && draft.shipmentSubtype === "FCL") {
        await Promise.all(
          draft.containers.map(async (row) => {
            const rowPhotos = row.photos || [];
            if (rowPhotos.length === 0) return;
            uploadedCargoPhotosByRowId[row.id] = await Promise.all(
              rowPhotos.map(async (item) => {
                const rawFile = pendingFilesRef.current.get(item.id);
                let storageRef = item.storageReference;
                if (rawFile) {
                  const uploaded = await uploadRfqFileApi("cargo_photo", rawFile);
                  storageRef = uploaded.storageReference;
                }
                return {
                  id: item.id,
                  name: item.name,
                  size: item.size,
                  type: item.type,
                  category: "cargo_photo",
                  uploadedAt: item.uploadedAt,
                  storageReference: storageRef,
                  visibility: "internal" as const,
                  status: "ready",
                  available: true,
                };
              })
            );
          })
        );
      }

      const canonical = buildCanonicalShipmentPayload(
        draft,
        uploadedAttachments,
        uploadedMsds,
        uploadedCargoPhotosByRowId
      );

      await createClientRfq(
        canonical,
        user,
        clonedFromId,
        draft.shipmentCode.trim() || undefined
      );

      if (activeDraftId) {
        deleteClientDraft(activeDraftId, user?.uid);
      }

      setSubmitError(null);
      resetAndClose();
      onSubmitted();
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : t("Failed to submit request.", "تعذر إرسال الطلب.")
      );
    } finally {
      setIsSubmitting(false);
    }
  };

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
            setReturnMode("manual");
            setView("manual");
          }}
          onUploadPackingList={handleUploadPackingList}
          onChoosePrevious={() => setView("previous_shipment")}
          onClose={resetAndClose}
          mostRecent={eligiblePrevious[0]}
          hasPreviousShipments={eligiblePrevious.length > 0}
        />
      )}

      {view === "previous_shipment" && (
        <NewRequestPreviousPicker
          shipments={eligiblePrevious}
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
              handleGoToReview();
            }}
            onDismiss={() => setSubmitError(null)}
          />
          <NewRequestManualAndPackingForm
            mode={view}
            companyName={user?.companyName || user?.displayName || "My Company"}
            draft={draft}
            completeness={completeness}
            validationErrors={validation.errors}
            showValidationErrors={showValidation}
            focusSection={focusSection}
            onFocusSectionHandled={() => setFocusSection(null)}
            isLimitReached={isLimitReached}
            monthlyLimit={monthlyLimit}
            onReplaceDraft={replaceDraft}
            onPatchDraft={patchDraft}
            onAddFile={handleAddFile}
            onRemoveFile={handleRemoveFile}
            onAddContainerPhoto={handleAddContainerPhoto}
            onRemoveContainerPhoto={handleRemoveContainerPhoto}
            onBack={() => setView("choose_start")}
            onSwitchToPackingList={() => {
              setReturnMode("packing_list");
              setView("packing_list");
            }}
            onSwitchToManual={() => {
              setReturnMode("manual");
              setView("manual");
            }}
            onSwitchToPrevious={() => setView("previous_shipment")}
            onReplacePackingFile={handleUploadPackingList}
            onCloseAttempt={handleCloseAttempt}
            onReviewAndSubmit={handleGoToReview}
            onSaveDraft={handleSaveDraft}
          />
        </div>
      )}

      {view === "review" && (
        <div className="w-full max-w-[980px] flex flex-col gap-2 sm:gap-3 my-auto">
          <ClientSubmitErrorBanner
            message={submitError}
            onRetry={() => {
              setSubmitError(null);
              void handleFinalSubmit();
            }}
            onDismiss={() => setSubmitError(null)}
          />
          <NewRequestReviewScreen
            draft={draft}
            companyName={user?.companyName || user?.displayName || "My Company"}
            isSubmitting={isSubmitting}
            isLimitReached={isLimitReached}
            onEditSection={(section) => {
              setView(returnMode);
              setFocusSection(section);
            }}
            onSubmit={() => void handleFinalSubmit()}
            onCloseAttempt={handleCloseAttempt}
          />
        </div>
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
