/**
 * @file src/pages/dashboard/client/new-request/NewRequestCargoSection.tsx
 * @description Section 4 of the v2.0 Business Client Request Form:
 *              - Common Cargo (Commodity*, HS Code, Cargo Ready Date* >= today)
 *              - Dangerous Goods (Yes/No -> multi-file MSDS uploader with preview/replace/remove)
 *              - Refrigerated Cargo (Yes/No -> free-text Required Temperature*)
 *              - Sea FCL (exact catalog, integer qty, Other spec, per-row dimensions required for RORO,
 *                Overweight cargo checkbox, conditional weight for 20' GP / Overweight,
 *                indicative payload hints, FCL service preference, NO packaging/stackable)
 *              - Sea LCL (weight*, decimal CBM*, dimensions*, packaging*, explicit stackable*)
 *              - Air (gross weight + kg/t, dimensions*, live volumetric/chargeable estimate,
 *                packaging*, stackable*, priority*, Live Animals, Fresh Food, special handling)
 *              - Road FTL & LTL (truck type / service level free-text, volume, pickup/delivery dates,
 *                multi-stop / cross-docking, NO Oversized checkbox per GEMINI.md)
 */

import React, { useMemo, useRef, useState } from "react";
import { useLanguage } from "../../../../contexts/LanguageContext";
import type { DimensionSet } from "../../../../types/domain";
import {
  addFclContainerRow,
  applyAirPriorityChange,
  applyDangerousToggle,
  applyRefrigeratedToggle,
  calculateAirWeightEstimates,
  ContainerSpecRow,
  createDimensionSet,
  DraftFileItem,
  FCL_CONTAINER_CATALOG,
  FCL_PAYLOAD_HINTS,
  getTodayIsoDate,
  hasFreshAvailableMsds,
  isFclContainerDimensionsRequired,
  isFclContainerPhotoEligible,
  isFclContainerWeightRequired,
  NewRequestDraftState,
  PackagingType,
  updateFclContainerRowSize,
  validateCargoPhotoFile,
  validateUploadFile,
} from "./newRequestFormLogic";

interface Props {
  draft: NewRequestDraftState;
  hasError: (field: string) => boolean;
  onReplaceDraft: (next: NewRequestDraftState) => void;
  onPatchDraft: (patch: Partial<NewRequestDraftState>) => void;
  onAddFile: (category: "msds", file: File, item: DraftFileItem, replaceId?: string) => void;
  onRemoveFile: (category: "msds", fileId: string) => void;
  onAddContainerPhoto: (rowId: string, file: File, item: DraftFileItem, replaceId?: string) => void;
  onRemoveContainerPhoto: (rowId: string, fileId: string) => void;
}

function SectionBadge({ num }: { num: number }) {
  return (
    <span className="w-[26px] h-[26px] rounded-full border-[1.5px] border-[#0062e6] text-[#0062e6] text-[12px] font-bold flex items-center justify-center shrink-0">
      {num}
    </span>
  );
}

const TRUCK_TYPE_SUGGESTIONS = [
  "Curtainsider",
  "Box truck",
  "Flatbed",
  "Reefer truck",
  "Lowbed",
];

function DimensionsRepeater({
  sets,
  required,
  hasError,
  onChangeSets,
}: {
  sets: DimensionSet[];
  required: boolean;
  hasError: boolean;
  onChangeSets: (next: DimensionSet[]) => void;
}) {
  const { t } = useLanguage();
  const safeSets = sets.length > 0 ? sets : [createDimensionSet()];

  const updateSet = (id: string, patch: Partial<DimensionSet>) => {
    onChangeSets(safeSets.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const addSet = () => onChangeSets([...safeSets, createDimensionSet()]);

  const removeSet = (id: string) => {
    if (safeSets.length <= 1) return;
    onChangeSets(safeSets.filter((s) => s.id !== id));
  };

  return (
    <div
      className={`space-y-2 rounded-[10px] p-3 border ${
        hasError
          ? "border-rose-400 bg-rose-50/30"
          : "border-[#e2e8f0] bg-[#f8fafd]"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[12px] font-bold text-[#061426]">
          {t("Dimensions (L × W × H)", "الأبعاد (الطول × العرض × الارتفاع)")}{" "}
          {required && <span className="text-rose-500">*</span>}
          {!required && (
            <span className="text-[11px] font-medium text-[#64748b] ms-1">
              {t("(optional)", "(اختياري)")}
            </span>
          )}
        </span>
        <button
          type="button"
          onClick={addSet}
          className="text-[11.5px] font-bold text-[#0050c4] hover:underline cursor-pointer"
        >
          + {t("Add dimension set", "إضافة أبعاد")}
        </button>
      </div>

      <div className="space-y-2">
        {safeSets.map((dim, idx) => (
          <div
            key={dim.id}
            className="grid grid-cols-2 sm:grid-cols-[1fr_1fr_1fr_84px_auto] gap-2 items-end"
          >
            <div>
              {idx === 0 && (
                <label className="block text-[10.5px] font-bold text-[#4e5e75] mb-0.5">
                  {t("Length", "الطول")}
                </label>
              )}
              <input
                type="number"
                dir="ltr"
                min="0.01"
                step="any"
                value={dim.length}
                onChange={(e) => updateSet(dim.id, { length: e.target.value })}
                placeholder="120"
                className="w-full h-[34px] px-2.5 rounded-[7px] border border-[#c9d5e6] bg-white text-[12.5px] font-mono"
              />
            </div>
            <div>
              {idx === 0 && (
                <label className="block text-[10.5px] font-bold text-[#4e5e75] mb-0.5">
                  {t("Width", "العرض")}
                </label>
              )}
              <input
                type="number"
                dir="ltr"
                min="0.01"
                step="any"
                value={dim.width}
                onChange={(e) => updateSet(dim.id, { width: e.target.value })}
                placeholder="80"
                className="w-full h-[34px] px-2.5 rounded-[7px] border border-[#c9d5e6] bg-white text-[12.5px] font-mono"
              />
            </div>
            <div>
              {idx === 0 && (
                <label className="block text-[10.5px] font-bold text-[#4e5e75] mb-0.5">
                  {t("Height", "الارتفاع")}
                </label>
              )}
              <input
                type="number"
                dir="ltr"
                min="0.01"
                step="any"
                value={dim.height}
                onChange={(e) => updateSet(dim.id, { height: e.target.value })}
                placeholder="100"
                className="w-full h-[34px] px-2.5 rounded-[7px] border border-[#c9d5e6] bg-white text-[12.5px] font-mono"
              />
            </div>
            <div>
              {idx === 0 && (
                <label className="block text-[10.5px] font-bold text-[#4e5e75] mb-0.5">
                  {t("Unit", "الوحدة")}
                </label>
              )}
              <select
                dir="ltr"
                value={dim.unit}
                onChange={(e) =>
                  updateSet(dim.id, {
                    unit: e.target.value as DimensionSet["unit"],
                  })
                }
                className="w-full h-[34px] px-2 rounded-[7px] border border-[#c9d5e6] bg-white text-[12px] font-bold"
              >
                <option value="cm">cm</option>
                <option value="mm">mm</option>
                <option value="m">m</option>
              </select>
            </div>
            <div className="flex items-center justify-end pb-0.5">
              {idx > 0 ? (
                <button
                  type="button"
                  onClick={() => removeSet(dim.id)}
                  className="h-[34px] px-2 rounded-[7px] text-[12px] font-bold text-rose-600 hover:bg-rose-50 cursor-pointer"
                  aria-label={t("Remove dimension set", "حذف الأبعاد")}
                >
                  ✕
                </button>
              ) : (
                <span className="w-[26px]" />
              )}
            </div>
          </div>
        ))}
      </div>
      <p className="text-[10.5px] font-medium text-[#64748b]">
        {t(
          "Changing the unit updates the label only and does not convert entered numbers.",
          "تغيير الوحدة يغيّر وحدة القياس المسجلة فقط ولا يحوّل الأرقام المُدخلة تلقائياً."
        )}
      </p>
    </div>
  );
}

export function NewRequestCargoSection({
  draft,
  hasError,
  onReplaceDraft,
  onPatchDraft,
  onAddFile,
  onRemoveFile,
  onAddContainerPhoto,
  onRemoveContainerPhoto,
}: Props) {
  const { t } = useLanguage();
  const msdsInputRef = useRef<HTMLInputElement>(null);
  const replaceMsdsIdRef = useRef<string | undefined>(undefined);
  const photoInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const replacePhotoIdRef = useRef<{ rowId: string; photoId: string } | null>(null);
  const [msdsErrors, setMsdsErrors] = useState<string[]>([]);
  const [photoErrors, setPhotoErrors] = useState<Record<string, string[]>>({});
  const [expandedDimsRows, setExpandedDimsRows] = useState<Record<string, boolean>>({});

  const todayIso = useMemo(() => getTodayIsoDate(), []);
  const isSeaFcl = draft.freightMode === "sea" && draft.shipmentSubtype === "FCL";
  const isSeaLcl = draft.freightMode === "sea" && draft.shipmentSubtype === "LCL";
  const isAir = draft.freightMode === "air";
  const isRoadFtl = draft.freightMode === "road" && draft.shipmentSubtype === "FTL";
  const isRoadLtl = draft.freightMode === "road" && draft.shipmentSubtype === "LTL";

  const weightTriggerSizes = useMemo(
    () =>
      isSeaFcl
        ? Array.from(
            new Set(
              draft.containers
                .map((c) => c.size)
                .filter((sz) => isFclContainerWeightRequired(sz))
            )
          )
        : [],
    [isSeaFcl, draft.containers]
  );
  const fclWeightRequired = weightTriggerSizes.length > 0 || draft.overweight;

  const airEstimates = useMemo(
    () =>
      isAir
        ? calculateAirWeightEstimates(
            draft.weightKg,
            draft.airWeightUnit,
            draft.dimensions
          )
        : null,
    [isAir, draft.weightKg, draft.airWeightUnit, draft.dimensions]
  );

  const handleMsdsFilesSelected = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const errors: string[] = [];
    const targetReplaceId = replaceMsdsIdRef.current;
    replaceMsdsIdRef.current = undefined;

    Array.from(fileList).forEach((file, idx) => {
      const check = validateUploadFile(file);
      if (!check.ok) {
        errors.push(t(check.errorEn, check.errorAr));
        return;
      }
      const item: DraftFileItem = {
        id:
          targetReplaceId && idx === 0
            ? targetReplaceId
            : `msds-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        name: file.name,
        size: file.size,
        type: check.mime,
        category: "msds",
        uploadedAt: new Date().toISOString(),
        status: "ready",
        available: true,
        visibility: "invited_providers",
        previewUrl: URL.createObjectURL(file),
      };
      onAddFile("msds", file, item, targetReplaceId && idx === 0 ? targetReplaceId : undefined);
    });
    setMsdsErrors(errors);
  };

  const handleContainerPhotosSelected = (rowId: string, fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const errors: string[] = [];
    const target =
      replacePhotoIdRef.current && replacePhotoIdRef.current.rowId === rowId
        ? replacePhotoIdRef.current.photoId
        : undefined;
    replacePhotoIdRef.current = null;

    Array.from(fileList).forEach((file, idx) => {
      const check = validateCargoPhotoFile(file);
      if (!check.ok) {
        errors.push(t(check.errorEn, check.errorAr));
        return;
      }
      const item: DraftFileItem = {
        id:
          target && idx === 0
            ? target
            : `photo-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        name: file.name,
        size: file.size,
        type: check.mime,
        category: "cargo_photo",
        uploadedAt: new Date().toISOString(),
        status: "ready",
        available: true,
        visibility: "internal",
        previewUrl: URL.createObjectURL(file),
      };
      onAddContainerPhoto(rowId, file, item, target && idx === 0 ? target : undefined);
    });
    setPhotoErrors((prev) => ({ ...prev, [rowId]: errors }));
  };

  const updateContainerRow = (id: string, patch: Partial<ContainerSpecRow>) => {
    onPatchDraft({
      containers: draft.containers.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    });
  };

  const handleContainerSizeChange = (id: string, nextSize: ContainerSpecRow["size"]) => {
    onPatchDraft({
      containers: draft.containers.map((r) =>
        r.id === id ? updateFclContainerRowSize(r, nextSize) : r
      ),
    });
    if (!isFclContainerPhotoEligible(nextSize)) {
      setPhotoErrors((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }
  };

  const needsReuploadMsds =
    draft.isDangerous &&
    draft.msdsFiles.length > 0 &&
    !hasFreshAvailableMsds(draft.msdsFiles);

  return (
    <div
      data-section-id="cargo"
      className="bg-white rounded-[16px] border border-[#dce4ef] p-[22px] shadow-[0px_4px_14px_rgba(10,31,61,0.04)] space-y-[18px]"
    >
      <div className="flex items-center gap-3">
        <SectionBadge num={3} />
        <div>
          <h3 className="text-[15.5px] font-bold text-[#061426]">
            {t("Cargo Information & Specifications", "بيانات ومواصفات البضاعة")}
          </h3>
          <p className="text-[12px] font-medium text-[#4e5e75]">
            {t(
              "Commodity details, equipment, dimensions, and special handling conditions.",
              "وصف البضاعة والمعدات والأبعاد وشروط المناولة الخاصة."
            )}
          </p>
        </div>
      </div>

      {/* Common Cargo Fields */}
      <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_140px_170px] gap-3">
        <div className="min-w-0">
          <label className="block text-[12px] font-bold text-[#061426] mb-1">
            {t("Commodity / cargo description", "وصف البضاعة")}{" "}
            <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            value={draft.commodity}
            onChange={(e) => onPatchDraft({ commodity: e.target.value })}
            placeholder={t("e.g. Furniture components", "مثال: مكونات أثاث")}
            className={`w-full h-[38px] px-3 rounded-[8px] border text-[13px] font-semibold text-[#061426] focus:outline-none ${
              hasError("commodity")
                ? "border-rose-500 bg-rose-50/40"
                : "border-[#c9d5e6] focus:border-[#0062e6]"
            }`}
          />
        </div>
        <div>
          <label className="block text-[12px] font-bold text-[#061426] mb-1 whitespace-nowrap">
            {t("HS Code (optional)", "رمز HS (اختياري)")}
          </label>
          <input
            type="text"
            dir="ltr"
            value={draft.hsCode}
            onChange={(e) => onPatchDraft({ hsCode: e.target.value })}
            placeholder="9403.60"
            className="w-full h-[38px] px-3 rounded-[8px] border border-[#c9d5e6] focus:border-[#0062e6] focus:outline-none text-[13px] font-mono text-[#061426]"
          />
        </div>
        <div>
          <label className="block text-[12px] font-bold text-[#061426] mb-1 whitespace-nowrap">
            {t("Cargo Ready Date", "تاريخ الجاهزية")}{" "}
            <span className="text-rose-500">*</span>
          </label>
          <input
            type="date"
            dir="ltr"
            min={todayIso}
            value={draft.cargoReadyDate}
            onChange={(e) => onPatchDraft({ cargoReadyDate: e.target.value })}
            className={`w-full h-[38px] px-2.5 rounded-[8px] border text-[13px] font-semibold text-[#061426] focus:outline-none ${
              hasError("cargoReadyDate")
                ? "border-rose-500 bg-rose-50/40"
                : "border-[#c9d5e6] focus:border-[#0062e6]"
            }`}
          />
        </div>
      </div>

      {/* Cargo Conditions: DG (with MSDS uploader) & Refrigerated (with Temperature*) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-2 border-t border-slate-100">
        {/* Dangerous Goods */}
        <div
          className={`rounded-[12px] border p-3.5 space-y-2.5 ${
            hasError("msdsFiles")
              ? "border-rose-400 bg-rose-50/20"
              : "border-[#dce4ef] bg-[#fbfcfe]"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-bold text-[#061426]">
              {t("Dangerous goods (DG)?", "بضائع خطرة (DG)؟")}
            </span>
            <div className="inline-flex p-0.5 rounded-[7px] bg-[#edf2f8] border border-[#dce4ef]">
              <button
                type="button"
                onClick={() => onReplaceDraft(applyDangerousToggle(draft, false))}
                className={`px-3 h-[28px] rounded-[5px] text-[12px] font-bold cursor-pointer transition-colors ${
                  !draft.isDangerous
                    ? "bg-white text-[#061426] shadow-2xs"
                    : "text-[#4e5e75]"
                }`}
              >
                {t("No", "لا")}
              </button>
              <button
                type="button"
                onClick={() => onReplaceDraft(applyDangerousToggle(draft, true))}
                className={`px-3 h-[28px] rounded-[5px] text-[12px] font-bold cursor-pointer transition-colors ${
                  draft.isDangerous
                    ? "bg-rose-600 text-white shadow-2xs"
                    : "text-[#4e5e75]"
                }`}
              >
                {t("Yes", "نعم")}
              </button>
            </div>
          </div>

          {draft.isDangerous && (
            <div className="space-y-2 pt-2 border-t border-slate-200/70">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11.5px] font-bold text-[#061426]">
                  {t("MSDS documents (required)", "ملفات MSDS (إلزامية)")}{" "}
                  <span className="text-rose-500">*</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    replaceMsdsIdRef.current = undefined;
                    msdsInputRef.current?.click();
                  }}
                  className="h-[30px] px-2.5 rounded-[7px] bg-white border border-[#cbd5e1] text-[#0050c4] hover:bg-[#f4f8ff] text-[11.5px] font-bold cursor-pointer transition-colors"
                >
                  + {t("Upload MSDS", "رفع MSDS")}
                </button>
                <input
                  ref={msdsInputRef}
                  type="file"
                  multiple
                  accept=".pdf,.jpg,.jpeg,.png,.webp"
                  className="hidden"
                  onChange={(e) => {
                    handleMsdsFilesSelected(e.target.files);
                    e.target.value = "";
                  }}
                />
              </div>

              <p className="text-[10.5px] font-medium text-[#64748b]">
                {t(
                  "PDF, JPG, JPEG, PNG, or WEBP (max 10 MB per file). Shared with invited providers only.",
                  "الصيغ: PDF, JPG, JPEG, PNG, WEBP (حد أقصى 10 ميجابايت). يُشارك مع المقدمين المدعوين فقط."
                )}
              </p>

              {needsReuploadMsds && (
                <div className="rounded-[8px] bg-amber-50 border border-amber-300 px-2.5 py-2 text-[11.5px] font-semibold text-amber-900">
                  {t(
                    "Copied MSDS must be re-uploaded and confirmed before submitting this new DG request.",
                    "يجب إعادة رفع ملف MSDS جديد وتأكيده قبل إرسال طلب البضاعة الخطرة."
                  )}
                </div>
              )}

              {msdsErrors.length > 0 && (
                <div className="rounded-[8px] bg-rose-50 border border-rose-300 px-2.5 py-2 space-y-1">
                  {msdsErrors.map((err, i) => (
                    <p key={i} className="text-[11px] font-semibold text-rose-700">
                      {err}
                    </p>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      replaceMsdsIdRef.current = undefined;
                      msdsInputRef.current?.click();
                    }}
                    className="text-[11px] font-bold text-rose-800 underline cursor-pointer"
                  >
                    {t("Retry upload", "إعادة المحاولة")}
                  </button>
                </div>
              )}

              {draft.msdsFiles.length > 0 && (
                <div className="space-y-1.5">
                  {draft.msdsFiles.map((file) => {
                    const needsReconfirm =
                      !file.available || file.status === "reconfirmation_required";
                    const isUploading = file.status === "uploading";
                    return (
                      <div
                        key={file.id}
                        className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-[8px] border text-[11.5px] ${
                          needsReconfirm
                            ? "bg-amber-50 border-amber-300"
                            : isUploading
                            ? "bg-[#f8fafd] border-[#cbd5e1]"
                            : "bg-[#ecfdf3] border-[#a6f4c5]"
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {needsReconfirm ? (
                            <span className="w-[22px] h-[22px] rounded-full bg-amber-500 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                              !
                            </span>
                          ) : isUploading ? (
                            <span className="w-[22px] h-[22px] rounded-full border-2 border-[#cbd5e1] border-t-[#0062e6] animate-spin shrink-0" />
                          ) : (
                            <span className="w-[22px] h-[22px] rounded-full bg-[#13734d] text-white text-[12px] font-bold flex items-center justify-center shrink-0">
                              ✓
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="font-bold text-[#061426] truncate">{file.name}</p>
                            <p
                              className={`text-[10.5px] font-semibold ${
                                needsReconfirm
                                  ? "text-amber-800"
                                  : isUploading
                                  ? "text-[#4e5e75]"
                                  : "text-[#13734d]"
                              }`}
                            >
                              {needsReconfirm
                                ? t("Re-upload required", "يلزم إعادة الرفع")
                                : isUploading
                                ? t("Uploading…", "جارٍ الرفع…")
                                : `${(file.size / 1024).toFixed(0)} KB · ${t("Uploaded", "تم الرفع")}`}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {file.previewUrl && (
                            <a
                              href={file.previewUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#0050c4] font-bold hover:underline"
                            >
                              {t("Preview", "معاينة")}
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              replaceMsdsIdRef.current = file.id;
                              msdsInputRef.current?.click();
                            }}
                            className="text-[#0050c4] font-bold hover:underline cursor-pointer"
                          >
                            {t("Replace", "استبدال")}
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveFile("msds", file.id)}
                            className="text-rose-600 font-bold hover:underline cursor-pointer"
                          >
                            {t("Remove", "حذف")}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {hasError("msdsFiles") && !hasFreshAvailableMsds(draft.msdsFiles) && (
                <p className="text-[11px] font-semibold text-rose-700">
                  {t(
                    "Please upload at least one valid MSDS file to continue.",
                    "يرجى رفع ملف MSDS واحد صالح على الأقل للمتابعة."
                  )}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Refrigerated Cargo */}
        <div
          className={`rounded-[12px] border p-3.5 space-y-2.5 ${
            hasError("temperatureC")
              ? "border-rose-400 bg-rose-50/20"
              : "border-[#dce4ef] bg-[#fbfcfe]"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-bold text-[#061426]">
              {t("Refrigerated cargo?", "بضاعة مبردة؟")}
            </span>
            <div className="inline-flex p-0.5 rounded-[7px] bg-[#edf2f8] border border-[#dce4ef]">
              <button
                type="button"
                onClick={() => onReplaceDraft(applyRefrigeratedToggle(draft, false))}
                className={`px-3 h-[28px] rounded-[5px] text-[12px] font-bold cursor-pointer transition-colors ${
                  !draft.isRefrigerated
                    ? "bg-white text-[#061426] shadow-2xs"
                    : "text-[#4e5e75]"
                }`}
              >
                {t("No", "لا")}
              </button>
              <button
                type="button"
                onClick={() => onReplaceDraft(applyRefrigeratedToggle(draft, true))}
                className={`px-3 h-[28px] rounded-[5px] text-[12px] font-bold cursor-pointer transition-colors ${
                  draft.isRefrigerated
                    ? "bg-sky-600 text-white shadow-2xs"
                    : "text-[#4e5e75]"
                }`}
              >
                {t("Yes", "نعم")}
              </button>
            </div>
          </div>

          {draft.isRefrigerated && (
            <div className="pt-2 border-t border-slate-200/70">
              <label className="block text-[11.5px] font-bold text-sky-900 mb-1">
                {t("Required temperature", "درجة الحرارة المطلوبة")}{" "}
                <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                dir="ltr"
                value={draft.temperatureC}
                onChange={(e) => onPatchDraft({ temperatureC: e.target.value })}
                placeholder="e.g. 2-8 C or -18 C"
                className={`w-full h-[36px] px-3 rounded-[8px] border text-[13px] font-semibold bg-white focus:outline-none ${
                  hasError("temperatureC")
                    ? "border-rose-500 bg-rose-50/40"
                    : "border-[#c9d5e6] focus:border-sky-600"
                }`}
              />
            </div>
          )}
        </div>
      </div>

      {/* ── SEA FCL (No Packaging / Stackable!) ── */}
      {isSeaFcl && (
        <div className="space-y-4 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[13px] font-bold text-[#061426]">
              {t("Container rows", "الحاويات المطلوبة")}{" "}
              <span className="text-rose-500">*</span>
            </span>
            <button
              type="button"
              onClick={() =>
                onPatchDraft({ containers: addFclContainerRow(draft.containers) })
              }
              className="text-[12.5px] font-bold text-[#0050c4] hover:underline cursor-pointer"
            >
              + {t("Add container row", "إضافة نوع حاوية")}
            </button>
          </div>

          <div className="space-y-3">
            {draft.containers.map((row, idx) => {
              const dimsRequired = isFclContainerDimensionsRequired(row.size);
              const photoEligible = isFclContainerPhotoEligible(row.size);
              const showDims = dimsRequired || Boolean(expandedDimsRows[row.id]);
              const qtyErr = hasError(`container-${idx}-qty`);
              const otherErr = hasError(`container-${idx}-otherType`);
              const dimErr = hasError(`container-${idx}-dimensions`);
              const payloadHint = FCL_PAYLOAD_HINTS[row.size];
              const rowPhotoErrors = photoErrors[row.id] || [];
              const rowPhotos = row.photos || [];

              return (
                <div
                  key={row.id}
                  className="p-3.5 rounded-[12px] bg-[#f8fafd] border border-[#dce4ef] space-y-3"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_130px_auto] gap-3 items-end">
                    <div>
                      <label className="block text-[11px] font-bold text-[#4e5e75] mb-1">
                        {t("Container type", "نوع الحاوية")} #{idx + 1} *
                      </label>
                      <select
                        value={row.size}
                        onChange={(e) =>
                          handleContainerSizeChange(
                            row.id,
                            e.target.value as ContainerSpecRow["size"]
                          )
                        }
                        className="w-full h-[38px] px-3 rounded-[8px] border border-[#c9d5e6] bg-white text-[13px] font-bold text-[#061426]"
                      >
                        {FCL_CONTAINER_CATALOG.map((sz) => (
                          <option key={sz} value={sz}>
                            {sz}
                          </option>
                        ))}
                      </select>
                      {payloadHint && (
                        <p className="mt-0.5 text-[10.5px] font-medium text-[#64748b]">
                          {t(
                            `Indicative max payload: ${payloadHint} (reference only)`,
                            `حمولة استرشادية: ${payloadHint} (مرجعية فقط)`
                          )}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-[#4e5e75] mb-1">
                        {t("Quantity", "الكمية")} *
                      </label>
                      <input
                        type="number"
                        dir="ltr"
                        min={1}
                        step={1}
                        value={row.qty}
                        onChange={(e) => updateContainerRow(row.id, { qty: e.target.value })}
                        placeholder="e.g. 2"
                        className={`w-full h-[38px] px-3 rounded-[8px] border text-[13px] font-mono font-bold bg-white focus:outline-none ${
                          qtyErr
                            ? "border-rose-500 bg-rose-50/40"
                            : "border-[#c9d5e6] focus:border-[#0062e6]"
                        }`}
                      />
                    </div>

                    <div className="flex items-center gap-2 pb-0.5">
                      {!dimsRequired && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedDimsRows((prev) => ({
                              ...prev,
                              [row.id]: !prev[row.id],
                            }))
                          }
                          className="h-[34px] px-2.5 rounded-[7px] border border-[#cbd5e1] bg-white text-[11.5px] font-bold text-[#33445c] hover:bg-slate-50 cursor-pointer"
                        >
                          {showDims
                            ? t("Hide dims", "إخفاء الأبعاد")
                            : t("+ Dimensions", "+ أبعاد")}
                        </button>
                      )}
                      {draft.containers.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            onPatchDraft({
                              containers: draft.containers.filter((r) => r.id !== row.id),
                            })
                          }
                          className="h-[34px] px-2.5 rounded-[7px] text-[12px] font-bold text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          {t("Remove", "حذف")}
                        </button>
                      )}
                    </div>
                  </div>

                  {row.size === "Other" && (
                    <div>
                      <label className="block text-[11.5px] font-bold text-[#061426] mb-1">
                        {t("Specify other container type", "حدد مواصفات الحاوية الأخرى")}{" "}
                        <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={row.otherType}
                        onChange={(e) =>
                          updateContainerRow(row.id, { otherType: e.target.value })
                        }
                        placeholder={t("e.g. 45' HC Pallet Wide", "مثال: 45' HC Pallet Wide")}
                        className={`w-full h-[36px] px-3 rounded-[8px] border text-[13px] bg-white focus:outline-none ${
                          otherErr
                            ? "border-rose-500 bg-rose-50/40"
                            : "border-[#c9d5e6] focus:border-[#0062e6]"
                        }`}
                      />
                    </div>
                  )}

                  {showDims && (
                    <DimensionsRepeater
                      sets={row.dimensions}
                      required={dimsRequired}
                      hasError={dimErr}
                      onChangeSets={(next) =>
                        updateContainerRow(row.id, { dimensions: next })
                      }
                    />
                  )}

                  {/* Optional Attach Photo (Flat Rack, Open Top, RORO only) */}
                  {photoEligible && (
                    <div className="rounded-[10px] border border-[#dce4ef] bg-white p-3 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="text-[12px] font-bold text-[#061426]">
                            {t("Attach photo", "إرفاق صورة")}{" "}
                            <span className="text-[11px] font-medium text-[#64748b]">
                              {t("(optional)", "(اختياري)")}
                            </span>
                          </span>
                          <p className="text-[10.5px] font-medium text-[#64748b]">
                            {t(
                              "JPG, JPEG, PNG, or WEBP (max 10 MB each). Internal visibility.",
                              "الصيغ: JPG, JPEG, PNG, WEBP (حد أقصى 10 ميجابايت). مرئية لفريق Spider فقط."
                            )}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            replacePhotoIdRef.current = null;
                            photoInputRefs.current[row.id]?.click();
                          }}
                          className="h-[30px] px-2.5 rounded-[7px] bg-white border border-[#cbd5e1] text-[11.5px] font-bold text-[#0050c4] hover:bg-[#f4f8ff] cursor-pointer"
                        >
                          + {t("Attach photo", "إرفاق صورة")}
                        </button>
                        <input
                          ref={(el) => {
                            photoInputRefs.current[row.id] = el;
                          }}
                          type="file"
                          multiple
                          accept=".jpg,.jpeg,.png,.webp"
                          className="hidden"
                          onChange={(e) => {
                            handleContainerPhotosSelected(row.id, e.target.files);
                            e.target.value = "";
                          }}
                        />
                      </div>

                      {rowPhotoErrors.length > 0 && (
                        <div className="rounded-[8px] bg-rose-50 border border-rose-300 px-2.5 py-1.5 space-y-0.5">
                          {rowPhotoErrors.map((err, i) => (
                            <p key={i} className="text-[11px] font-semibold text-rose-700">
                              {err}
                            </p>
                          ))}
                        </div>
                      )}

                      {rowPhotos.length > 0 && (
                        <div className="space-y-1.5">
                          {rowPhotos.map((photo) => (
                            <div
                              key={photo.id}
                              className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[8px] border border-[#a6f4c5] bg-[#ecfdf3] text-[11.5px]"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="w-[20px] h-[20px] rounded-full bg-[#13734d] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                                  ✓
                                </span>
                                <div className="min-w-0">
                                  <p className="font-bold text-[#061426] truncate">
                                    {photo.name}
                                  </p>
                                  <p className="text-[10.5px] font-semibold text-[#13734d]">
                                    {(photo.size / 1024).toFixed(0)} KB
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                {photo.previewUrl && (
                                  <a
                                    href={photo.previewUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-[#0050c4] font-bold hover:underline"
                                  >
                                    {t("Preview", "معاينة")}
                                  </a>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    replacePhotoIdRef.current = {
                                      rowId: row.id,
                                      photoId: photo.id,
                                    };
                                    photoInputRefs.current[row.id]?.click();
                                  }}
                                  className="text-[#0050c4] font-bold hover:underline cursor-pointer"
                                >
                                  {t("Replace", "استبدال")}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onRemoveContainerPhoto(row.id, photo.id)}
                                  className="text-rose-600 font-bold hover:underline cursor-pointer"
                                >
                                  {t("Remove", "حذف")}
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Overweight checkbox + Weight + Optional Volume & Free Time */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
            <label className="flex items-center justify-between gap-2 px-3 h-[38px] rounded-[8px] border border-[#dce4ef] bg-[#f8fafd] cursor-pointer">
              <span className="text-[12.5px] font-bold text-[#061426]">
                {t("Overweight cargo", "حمولة زائدة")}
              </span>
              <input
                type="checkbox"
                checked={draft.overweight}
                onChange={(e) => onPatchDraft({ overweight: e.target.checked })}
                className="w-4 h-4 accent-[#0062e6]"
              />
            </label>

            <div>
              <label className="block text-[12px] font-bold text-[#061426] mb-1">
                {t("Cargo weight (kg)", "وزن البضاعة (كجم)")}{" "}
                {fclWeightRequired ? (
                  <span className="text-rose-500">*</span>
                ) : (
                  <span className="text-[10.5px] font-medium text-[#64748b]">
                    {t("(optional)", "(اختياري)")}
                  </span>
                )}
              </label>
              <input
                type="number"
                dir="ltr"
                min="0.01"
                step="any"
                value={draft.weightKg}
                onChange={(e) => onPatchDraft({ weightKg: e.target.value })}
                placeholder="e.g. 18500"
                className={`w-full h-[38px] px-3 rounded-[8px] border text-[13px] font-mono bg-white focus:outline-none ${
                  hasError("weightKg")
                    ? "border-rose-500 bg-rose-50/40"
                    : "border-[#c9d5e6] focus:border-[#0062e6]"
                }`}
              />
            </div>

            <div>
              <label className="block text-[12px] font-bold text-[#061426] mb-1">
                {t("Cargo volume (CBM)", "الحجم (CBM)")}{" "}
                <span className="text-[10.5px] font-medium text-[#64748b]">
                  {t("(optional)", "(اختياري)")}
                </span>
              </label>
              <input
                type="number"
                dir="ltr"
                min="0.01"
                step="any"
                value={draft.volumeCbm}
                onChange={(e) => onPatchDraft({ volumeCbm: e.target.value })}
                placeholder="e.g. 54"
                className="w-full h-[38px] px-3 rounded-[8px] border border-[#c9d5e6] text-[13px] font-mono bg-white focus:outline-none focus:border-[#0062e6]"
              />
            </div>

            <div>
              <label className="block text-[12px] font-bold text-[#061426] mb-1">
                {t("Requested free time (days)", "أيام السماح (اختياري)")}
              </label>
              <input
                type="number"
                dir="ltr"
                min={0}
                step={1}
                value={draft.freeTimeDays}
                onChange={(e) => onPatchDraft({ freeTimeDays: e.target.value })}
                placeholder="e.g. 14"
                className="w-full h-[38px] px-3 rounded-[8px] border border-[#c9d5e6] text-[13px] font-mono bg-white focus:outline-none focus:border-[#0062e6]"
              />
            </div>
          </div>

          {weightTriggerSizes.length > 0 && !draft.overweight && (
            <p className="text-[11.5px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-[8px] px-3 py-1.5">
              {t(
                `Cargo weight is mandatory for ${weightTriggerSizes.join(", ")}, even if Overweight cargo is unchecked.`,
                `وزن البضاعة إلزامي عند اختيار ${weightTriggerSizes.join("، ")} حتى لو لم يتم اختيار حمولة زائدة.`
              )}
            </p>
          )}

          {/* FCL Service Preference (Mandatory, no default) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
            <div>
              <label className="block text-[12px] font-bold text-[#061426] mb-1.5">
                {t("FCL service preference", "تفضيل خدمة الحاويات (FCL)")}{" "}
                <span className="text-rose-500">*</span>
              </label>
              <div
                className={`grid grid-cols-3 gap-2 ${
                  hasError("fclServicePreference") ? "p-1 rounded-[10px] ring-1 ring-rose-500" : ""
                }`}
              >
                {(
                  [
                    { id: "liner", en: "Liner", ar: "خط ملاحي" },
                    { id: "nvocc", en: "NVOCC", ar: "NVOCC" },
                    { id: "both", en: "Both", ar: "كلاهما" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onPatchDraft({ fclServicePreference: opt.id })}
                    className={`h-[36px] rounded-[8px] border text-[12.5px] font-bold cursor-pointer transition-colors ${
                      draft.fclServicePreference === opt.id
                        ? "border-[#0062e6] bg-[#eef4ff] text-[#0050c4]"
                        : "border-[#cbd5e1] bg-white text-[#33445c] hover:border-[#94aac8]"
                    }`}
                  >
                    {t(opt.en, opt.ar)}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[12px] font-bold text-[#061426] mb-1">
                {t("Special requirements (optional)", "متطلبات خاصة (اختياري)")}
              </label>
              <input
                type="text"
                value={draft.specialRequirements}
                onChange={(e) => onPatchDraft({ specialRequirements: e.target.value })}
                placeholder={t("e.g. Clean food-grade container", "مثال: حاوية مخصصة للأغذية")}
                className="w-full h-[36px] px-3 rounded-[8px] border border-[#c9d5e6] bg-white text-[13px] focus:outline-none focus:border-[#0062e6]"
              />
            </div>
          </div>
        </div>
      )}

      {/* ── SEA LCL ── */}
      {isSeaLcl && (
        <div className="space-y-4 pt-2 border-t border-slate-100">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[12px] font-bold text-[#061426] mb-1">
                {t("Cargo weight (kg)", "وزن البضاعة (كجم)")}{" "}
                <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                dir="ltr"
                min="0.01"
                step="any"
                value={draft.weightKg}
                onChange={(e) => onPatchDraft({ weightKg: e.target.value })}
                placeholder="e.g. 1850"
                className={`w-full h-[38px] px-3 rounded-[8px] border text-[13px] font-mono bg-white focus:outline-none ${
                  hasError("weightKg")
                    ? "border-rose-500 bg-rose-50/40"
                    : "border-[#c9d5e6] focus:border-[#0062e6]"
                }`}
              />
            </div>
            <div>
              <label className="block text-[12px] font-bold text-[#061426] mb-1">
                {t("Cargo volume (CBM)", "حجم الشحنة (CBM)")}{" "}
                <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                dir="ltr"
                min="0.01"
                step="any"
                value={draft.volumeCbm}
                onChange={(e) => onPatchDraft({ volumeCbm: e.target.value })}
                placeholder="e.g. 2.5"
                className={`w-full h-[38px] px-3 rounded-[8px] border text-[13px] font-mono bg-white focus:outline-none ${
                  hasError("volumeCbm")
                    ? "border-rose-500 bg-rose-50/40"
                    : "border-[#c9d5e6] focus:border-[#0062e6]"
                }`}
              />
            </div>
            <div>
              <label className="block text-[12px] font-bold text-[#061426] mb-1">
                {t("Requested free time (days)", "أيام السماح (اختياري)")}
              </label>
              <input
                type="number"
                dir="ltr"
                min={0}
                step={1}
                value={draft.freeTimeDays}
                onChange={(e) => onPatchDraft({ freeTimeDays: e.target.value })}
                placeholder="e.g. 7"
                className="w-full h-[38px] px-3 rounded-[8px] border border-[#c9d5e6] text-[13px] font-mono bg-white focus:outline-none focus:border-[#0062e6]"
              />
            </div>
          </div>

          <DimensionsRepeater
            sets={draft.dimensions}
            required
            hasError={hasError("dimensions")}
            onChangeSets={(next) => onPatchDraft({ dimensions: next })}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[12px] font-bold text-[#061426] mb-1">
                {t("Packaging type", "نوع التعبئة")}{" "}
                <span className="text-rose-500">*</span>
              </label>
              <select
                value={draft.packagingType}
                onChange={(e) =>
                  onPatchDraft({ packagingType: e.target.value as PackagingType })
                }
                className={`w-full h-[38px] px-3 rounded-[8px] border bg-white text-[13px] font-semibold focus:outline-none ${
                  hasError("packagingType")
                    ? "border-rose-500 bg-rose-50/40"
                    : "border-[#c9d5e6] focus:border-[#0062e6]"
                }`}
              >
                <option value="">{t("Select packaging…", "اختر التعبئة…")}</option>
                <option value="pallets">{t("Pallets", "بالتات")}</option>
                <option value="cartons">{t("Cartons", "كراتين")}</option>
                <option value="crates">{t("Crates / Boxes", "صناديق خشبية")}</option>
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-bold text-[#061426] mb-1">
                {t("Stackable?", "قابلة للرص؟")}{" "}
                <span className="text-rose-500">*</span>
              </label>
              <div
                className={`grid grid-cols-2 gap-2 ${
                  hasError("stackable") ? "p-1 rounded-[10px] ring-1 ring-rose-500" : ""
                }`}
              >
                <button
                  type="button"
                  onClick={() => onPatchDraft({ stackable: true })}
                  className={`h-[38px] rounded-[8px] border text-[13px] font-bold cursor-pointer ${
                    draft.stackable === true
                      ? "border-[#0062e6] bg-[#eef4ff] text-[#0050c4]"
                      : "border-[#cbd5e1] bg-white text-[#33445c]"
                  }`}
                >
                  {t("Yes", "نعم")}
                </button>
                <button
                  type="button"
                  onClick={() => onPatchDraft({ stackable: false })}
                  className={`h-[38px] rounded-[8px] border text-[13px] font-bold cursor-pointer ${
                    draft.stackable === false
                      ? "border-[#0062e6] bg-[#eef4ff] text-[#0050c4]"
                      : "border-[#cbd5e1] bg-white text-[#33445c]"
                  }`}
                >
                  {t("No", "لا")}
                </button>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-bold text-[#061426] mb-1">
              {t("Special requirements (optional)", "متطلبات خاصة (اختياري)")}
            </label>
            <input
              type="text"
              value={draft.specialRequirements}
              onChange={(e) => onPatchDraft({ specialRequirements: e.target.value })}
              placeholder={t("e.g. Keep dry, top stow", "مثال: يحفظ بعيداً عن الرطوبة")}
              className="w-full h-[38px] px-3 rounded-[8px] border border-[#c9d5e6] bg-white text-[13px] focus:outline-none focus:border-[#0062e6]"
            />
          </div>
        </div>
      )}

      {/* ── AIR FREIGHT ── */}
      {isAir && (
        <div className="space-y-4 pt-2 border-t border-slate-100">
          <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_1fr] gap-4">
            <div>
              <label className="block text-[12px] font-bold text-[#061426] mb-1">
                {t("Gross weight", "الوزن الإجمالي الفعلي")}{" "}
                <span className="text-rose-500">*</span>
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  dir="ltr"
                  min="0.01"
                  step="any"
                  value={draft.weightKg}
                  onChange={(e) => onPatchDraft({ weightKg: e.target.value })}
                  placeholder="e.g. 320"
                  className={`flex-1 h-[38px] px-3 rounded-[8px] border text-[13px] font-mono bg-white focus:outline-none ${
                    hasError("weightKg")
                      ? "border-rose-500 bg-rose-50/40"
                      : "border-[#c9d5e6] focus:border-[#0062e6]"
                  }`}
                />
                <select
                  dir="ltr"
                  value={draft.airWeightUnit}
                  onChange={(e) =>
                    onPatchDraft({
                      airWeightUnit: e.target.value as "kg" | "t",
                    })
                  }
                  className="w-[70px] h-[38px] px-2 rounded-[8px] border border-[#c9d5e6] bg-white text-[13px] font-bold"
                >
                  <option value="kg">kg</option>
                  <option value="t">t</option>
                </select>
              </div>
            </div>

            {airEstimates && (
              <div className="rounded-[10px] bg-[#eff6ff] border border-[#cde0fc] px-3.5 py-2 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[10.5px] font-bold text-[#1d4f91]">
                    {t("Volumetric weight", "الوزن الحجمي")}
                  </p>
                  <p dir="ltr" className="text-[14px] font-extrabold font-mono text-[#061426]">
                    {airEstimates.volumetricKg > 0
                      ? `${airEstimates.volumetricKg} kg`
                      : "—"}
                  </p>
                </div>
                <div className="text-end">
                  <p className="text-[10.5px] font-bold text-[#1d4f91]">
                    {t("Est. chargeable weight", "الوزن القابل للشحن (تقديري)")}
                  </p>
                  <p dir="ltr" className="text-[15px] font-extrabold font-mono text-[#0050c4]">
                    {airEstimates.chargeableKg !== null
                      ? `${airEstimates.chargeableKg} kg`
                      : "—"}
                  </p>
                </div>
              </div>
            )}
          </div>
          <p className="text-[10.5px] font-medium text-[#64748b] -mt-2">
            {t(
              "Preliminary estimate (L × W × H in cm ÷ 6000). Not a guaranteed billed weight.",
              "تقدير مبدئي (الطول × العرض × الارتفاع بالسنتيمتر ÷ 6000). ليس الوزن النهائي المعتمد للفوترة."
            )}
          </p>

          <DimensionsRepeater
            sets={draft.dimensions}
            required
            hasError={hasError("dimensions")}
            onChangeSets={(next) => onPatchDraft({ dimensions: next })}
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[12px] font-bold text-[#061426] mb-1">
                {t("Packaging type", "نوع التعبئة")}{" "}
                <span className="text-rose-500">*</span>
              </label>
              <select
                value={draft.packagingType}
                onChange={(e) =>
                  onPatchDraft({ packagingType: e.target.value as PackagingType })
                }
                className={`w-full h-[38px] px-3 rounded-[8px] border bg-white text-[13px] font-semibold focus:outline-none ${
                  hasError("packagingType")
                    ? "border-rose-500 bg-rose-50/40"
                    : "border-[#c9d5e6] focus:border-[#0062e6]"
                }`}
              >
                <option value="">{t("Select packaging…", "اختر التعبئة…")}</option>
                <option value="pallets">{t("Pallets", "بالتات")}</option>
                <option value="cartons">{t("Cartons", "كراتين")}</option>
                <option value="crates">{t("Crates / Boxes", "صناديق خشبية")}</option>
              </select>
            </div>

            <div>
              <label className="block text-[12px] font-bold text-[#061426] mb-1">
                {t("Stackable?", "قابلة للرص؟")}{" "}
                <span className="text-rose-500">*</span>
              </label>
              <div
                className={`grid grid-cols-2 gap-2 ${
                  hasError("stackable") ? "p-1 rounded-[10px] ring-1 ring-rose-500" : ""
                }`}
              >
                <button
                  type="button"
                  onClick={() => onPatchDraft({ stackable: true })}
                  className={`h-[38px] rounded-[8px] border text-[13px] font-bold cursor-pointer ${
                    draft.stackable === true
                      ? "border-[#0062e6] bg-[#eef4ff] text-[#0050c4]"
                      : "border-[#cbd5e1] bg-white text-[#33445c]"
                  }`}
                >
                  {t("Yes", "نعم")}
                </button>
                <button
                  type="button"
                  onClick={() => onPatchDraft({ stackable: false })}
                  className={`h-[38px] rounded-[8px] border text-[13px] font-bold cursor-pointer ${
                    draft.stackable === false
                      ? "border-[#0062e6] bg-[#eef4ff] text-[#0050c4]"
                      : "border-[#cbd5e1] bg-white text-[#33445c]"
                  }`}
                >
                  {t("No", "لا")}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[12px] font-bold text-[#061426] mb-1">
                {t("Priority", "أولوية الشحن الجوي")}{" "}
                <span className="text-rose-500">*</span>
              </label>
              <select
                value={draft.airPriority}
                onChange={(e) =>
                  onReplaceDraft(
                    applyAirPriorityChange(
                      draft,
                      e.target.value as NewRequestDraftState["airPriority"]
                    )
                  )
                }
                className={`w-full h-[38px] px-3 rounded-[8px] border bg-white text-[13px] font-semibold focus:outline-none ${
                  hasError("airPriority")
                    ? "border-rose-500 bg-rose-50/40"
                    : "border-[#c9d5e6] focus:border-[#0062e6]"
                }`}
              >
                <option value="">{t("Select priority…", "اختر الأولوية…")}</option>
                <option value="high">{t("High / Express", "عالية / سريع (Express)")}</option>
                <option value="medium">{t("Medium / Standard", "متوسطة / قياسي (Standard)")}</option>
                <option value="low">{t("Low / Deferred", "منخفضة / اقتصادي (Deferred)")}</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <label className="inline-flex items-center gap-2 px-3 h-[36px] rounded-[8px] border border-[#dce4ef] bg-[#f8fafd] cursor-pointer text-[12.5px] font-bold text-[#061426]">
              <input
                type="checkbox"
                checked={draft.liveAnimals}
                onChange={(e) => onPatchDraft({ liveAnimals: e.target.checked })}
                className="w-4 h-4 accent-[#0062e6]"
              />
              <span>{t("Live animals", "حيوانات حية")}</span>
            </label>
            <label className="inline-flex items-center gap-2 px-3 h-[36px] rounded-[8px] border border-[#dce4ef] bg-[#f8fafd] cursor-pointer text-[12.5px] font-bold text-[#061426]">
              <input
                type="checkbox"
                checked={draft.freshFood}
                onChange={(e) => onPatchDraft({ freshFood: e.target.checked })}
                className="w-4 h-4 accent-[#0062e6]"
              />
              <span>{t("Fresh food", "أغذية طازجة")}</span>
            </label>
          </div>

          <div>
            <label className="block text-[12px] font-bold text-[#061426] mb-1">
              {t("Special handling requirements (optional)", "متطلبات المناولة الخاصة (اختياري)")}
            </label>
            <textarea
              rows={2}
              value={draft.airSpecialHandling}
              onChange={(e) => onPatchDraft({ airSpecialHandling: e.target.value })}
              placeholder={t(
                "Fragile cargo, orientation, dry ice, or airport handling instructions…",
                "بضاعة قابلة للكسر، تعليمات التعامل في المطار، إلخ…"
              )}
              className="w-full px-3 py-2 rounded-[8px] border border-[#c9d5e6] bg-white text-[13px] focus:outline-none focus:border-[#0062e6]"
            />
          </div>
        </div>
      )}

      {/* ── ROAD FTL / LTL (No Oversized checkbox per GEMINI.md!) ── */}
      {(isRoadFtl || isRoadLtl) && (
        <div className="space-y-4 pt-2 border-t border-slate-100">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {isRoadFtl ? (
              <div>
                <label className="block text-[12px] font-bold text-[#061426] mb-1">
                  {t("Truck type", "نوع الشاحنة")}{" "}
                  <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  list="spider-truck-types"
                  value={draft.truckType}
                  onChange={(e) => onPatchDraft({ truckType: e.target.value })}
                  placeholder={t("e.g. Curtainsider", "مثال: Curtainsider")}
                  className={`w-full h-[38px] px-3 rounded-[8px] border text-[13px] font-semibold bg-white focus:outline-none ${
                    hasError("truckType")
                      ? "border-rose-500 bg-rose-50/40"
                      : "border-[#c9d5e6] focus:border-[#0062e6]"
                  }`}
                />
                <datalist id="spider-truck-types">
                  {TRUCK_TYPE_SUGGESTIONS.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              </div>
            ) : (
              <div>
                <label className="block text-[12px] font-bold text-[#061426] mb-1">
                  {t("Preferred service level", "مستوى الخدمة المفضل")}{" "}
                  <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={draft.preferredServiceLevel}
                  onChange={(e) =>
                    onPatchDraft({ preferredServiceLevel: e.target.value })
                  }
                  placeholder={t("e.g. Express, Standard", "مثال: سريع، قياسي")}
                  className={`w-full h-[38px] px-3 rounded-[8px] border text-[13px] font-semibold bg-white focus:outline-none ${
                    hasError("preferredServiceLevel")
                      ? "border-rose-500 bg-rose-50/40"
                      : "border-[#c9d5e6] focus:border-[#0062e6]"
                  }`}
                />
              </div>
            )}

            <div>
              <label className="block text-[12px] font-bold text-[#061426] mb-1">
                {isRoadLtl
                  ? t("Total cargo volume (CBM)", "الحجم الإجمالي (CBM)")
                  : t("Cargo volume (CBM)", "حجم البضاعة (CBM)")}{" "}
                <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                dir="ltr"
                min="0.01"
                step="any"
                value={draft.volumeCbm}
                onChange={(e) => onPatchDraft({ volumeCbm: e.target.value })}
                placeholder="e.g. 18"
                className={`w-full h-[38px] px-3 rounded-[8px] border text-[13px] font-mono bg-white focus:outline-none ${
                  hasError("volumeCbm")
                    ? "border-rose-500 bg-rose-50/40"
                    : "border-[#c9d5e6] focus:border-[#0062e6]"
                }`}
              />
            </div>

            <div>
              <label className="block text-[12px] font-bold text-[#061426] mb-1">
                {isRoadLtl
                  ? t("Total cargo weight (kg)", "الوزن الإجمالي (كجم)")
                  : t("Cargo weight (kg)", "وزن البضاعة (كجم)")}{" "}
                {isRoadLtl ? (
                  <span className="text-rose-500">*</span>
                ) : (
                  <span className="text-[10.5px] font-medium text-[#64748b]">
                    {t("(optional)", "(اختياري)")}
                  </span>
                )}
              </label>
              <input
                type="number"
                dir="ltr"
                min="0.01"
                step="any"
                value={draft.weightKg}
                onChange={(e) => onPatchDraft({ weightKg: e.target.value })}
                placeholder="e.g. 2100"
                className={`w-full h-[38px] px-3 rounded-[8px] border text-[13px] font-mono bg-white focus:outline-none ${
                  hasError("weightKg")
                    ? "border-rose-500 bg-rose-50/40"
                    : "border-[#c9d5e6] focus:border-[#0062e6]"
                }`}
              />
            </div>
          </div>

          <DimensionsRepeater
            sets={draft.dimensions}
            required={isRoadLtl}
            hasError={hasError("dimensions")}
            onChangeSets={(next) => onPatchDraft({ dimensions: next })}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[12px] font-bold text-[#061426] mb-1">
                {t("Packaging type", "نوع التعبئة")}{" "}
                <span className="text-rose-500">*</span>
              </label>
              <select
                value={draft.packagingType}
                onChange={(e) =>
                  onPatchDraft({ packagingType: e.target.value as PackagingType })
                }
                className={`w-full h-[38px] px-3 rounded-[8px] border bg-white text-[13px] font-semibold focus:outline-none ${
                  hasError("packagingType")
                    ? "border-rose-500 bg-rose-50/40"
                    : "border-[#c9d5e6] focus:border-[#0062e6]"
                }`}
              >
                <option value="">{t("Select packaging…", "اختر التعبئة…")}</option>
                <option value="pallets">{t("Pallets", "بالتات")}</option>
                <option value="cartons">{t("Cartons", "كراتين")}</option>
                <option value="crates">{t("Crates / Boxes", "صناديق خشبية")}</option>
              </select>
            </div>

            <div>
              <label className="block text-[12px] font-bold text-[#061426] mb-1">
                {t("Stackable?", "قابلة للرص؟")}{" "}
                <span className="text-rose-500">*</span>
              </label>
              <div
                className={`grid grid-cols-2 gap-2 ${
                  hasError("stackable") ? "p-1 rounded-[10px] ring-1 ring-rose-500" : ""
                }`}
              >
                <button
                  type="button"
                  onClick={() => onPatchDraft({ stackable: true })}
                  className={`h-[38px] rounded-[8px] border text-[13px] font-bold cursor-pointer ${
                    draft.stackable === true
                      ? "border-[#0062e6] bg-[#eef4ff] text-[#0050c4]"
                      : "border-[#cbd5e1] bg-white text-[#33445c]"
                  }`}
                >
                  {t("Yes", "نعم")}
                </button>
                <button
                  type="button"
                  onClick={() => onPatchDraft({ stackable: false })}
                  className={`h-[38px] rounded-[8px] border text-[13px] font-bold cursor-pointer ${
                    draft.stackable === false
                      ? "border-[#0062e6] bg-[#eef4ff] text-[#0050c4]"
                      : "border-[#cbd5e1] bg-white text-[#33445c]"
                  }`}
                >
                  {t("No", "لا")}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[12px] font-bold text-[#061426] mb-1">
                {t("Pickup date", "تاريخ التحميل")}{" "}
                <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                dir="ltr"
                min={
                  draft.cargoReadyDate && draft.cargoReadyDate >= todayIso
                    ? draft.cargoReadyDate
                    : todayIso
                }
                value={draft.pickupDate}
                onChange={(e) => onPatchDraft({ pickupDate: e.target.value })}
                className={`w-full h-[38px] px-2.5 rounded-[8px] border text-[13px] font-semibold bg-white focus:outline-none ${
                  hasError("pickupDate")
                    ? "border-rose-500 bg-rose-50/40"
                    : "border-[#c9d5e6] focus:border-[#0062e6]"
                }`}
              />
            </div>

            <div>
              <label className="block text-[12px] font-bold text-[#061426] mb-1">
                {t("Delivery date (optional)", "تاريخ التسليم (اختياري)")}
              </label>
              <input
                type="date"
                dir="ltr"
                min={draft.pickupDate || undefined}
                value={draft.deliveryDate}
                onChange={(e) => onPatchDraft({ deliveryDate: e.target.value })}
                className={`w-full h-[38px] px-2.5 rounded-[8px] border text-[13px] font-semibold bg-white focus:outline-none ${
                  hasError("deliveryDate")
                    ? "border-rose-500 bg-rose-50/40"
                    : "border-[#c9d5e6] focus:border-[#0062e6]"
                }`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
            <label className="flex items-center justify-between gap-2 px-3 h-[38px] rounded-[8px] border border-[#dce4ef] bg-[#f8fafd] cursor-pointer">
              <span className="text-[12.5px] font-bold text-[#061426]">
                {t("Multi-stop / Cross-docking", "توقفات متعددة / Cross-docking")}
              </span>
              <input
                type="checkbox"
                checked={draft.multiStop}
                onChange={(e) => onPatchDraft({ multiStop: e.target.checked })}
                className="w-4 h-4 accent-[#0062e6]"
              />
            </label>

            <input
              type="text"
              value={draft.specialRequirements}
              onChange={(e) => onPatchDraft({ specialRequirements: e.target.value })}
              placeholder={t(
                "Special handling / requirements (optional)…",
                "متطلبات خاصة للشاحنة أو التحميل (اختياري)…"
              )}
              className="w-full h-[38px] px-3 rounded-[8px] border border-[#c9d5e6] bg-white text-[13px] focus:outline-none focus:border-[#0062e6]"
            />
          </div>
        </div>
      )}
    </div>
  );
}
