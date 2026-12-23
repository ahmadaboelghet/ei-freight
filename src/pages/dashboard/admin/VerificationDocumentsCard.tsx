import React, { useEffect, useMemo, useRef, useState } from "react";
import { VerificationDocRecord } from "../../../services/masterData";
import { useLanguage } from "../../../contexts/LanguageContext";
import {
  IconDownload,
  IconFileText,
  IconUpload,
} from "../../../components/ui/Icons";
import {
  downloadVerificationDoc,
  extractAccountVerificationDocs,
  resolveVerificationDocUrl,
  uploadAdminAccountDocument,
} from "../../../services/verificationDocs";

interface VerificationDocumentsCardProps {
  role: "client" | "provider";
  accountId: string;
  documents?: Record<string, unknown>;
  verificationDocs?: VerificationDocRecord[];
  titleEn?: string;
  titleAr?: string;
  variant?: "full" | "compact";
  allowAdminUpload?: boolean;
  onDocumentUploaded?: (doc: VerificationDocRecord) => void;
}

const GLASS_CARD_STYLE: React.CSSProperties = {
  backgroundImage:
    "linear-gradient(162deg, rgba(255, 255, 255, 0.55) 0%, rgba(255, 255, 255, 0) 50%), linear-gradient(90deg, rgba(255, 255, 255, 0.72) 0%, rgba(255, 255, 255, 0.72) 100%)",
};

export function VerificationDocumentsCard({
  role,
  accountId,
  documents,
  verificationDocs,
  titleEn = "Verification documents",
  titleAr = "مستندات التحقق",
  variant = "full",
  allowAdminUpload = false,
  onDocumentUploaded,
}: VerificationDocumentsCardProps) {
  const { lang, t } = useLanguage();
  const [localUploaded, setLocalUploaded] = useState<VerificationDocRecord[]>([]);
  const [resolvedUrls, setResolvedUrls] = useState<Record<string, string | null>>({});
  const [loadingUrls, setLoadingUrls] = useState<Record<string, boolean>>({});
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [docErrors, setDocErrors] = useState<Record<string, string>>({});
  const [uploadingAgreement, setUploadingAgreement] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const agreementInputRef = useRef<HTMLInputElement>(null);

  // Clear local uploads when switching reviewed account
  useEffect(() => {
    setLocalUploaded([]);
    setDocErrors({});
    setUploadError(null);
  }, [accountId]);

  const docs = useMemo(() => {
    const mergedVerificationDocs = [
      ...(Array.isArray(verificationDocs) ? verificationDocs : []),
      ...localUploaded,
    ];
    return extractAccountVerificationDocs(
      { documents, verificationDocs: mergedVerificationDocs },
      role
    );
  }, [documents, verificationDocs, localUploaded, role]);

  // Eagerly resolve real Firebase Storage URLs so View opens synchronously without popup blockers
  useEffect(() => {
    let cancelled = false;
    const toResolve = docs.filter(
      (d) => resolvedUrls[d.id] === undefined && (d.url || d.storagePath)
    );
    if (toResolve.length === 0) return;

    toResolve.forEach((docRecord) => {
      setLoadingUrls((prev) => ({ ...prev, [docRecord.id]: true }));
      void resolveVerificationDocUrl(docRecord)
        .then((url) => {
          if (cancelled) return;
          setResolvedUrls((prev) => ({ ...prev, [docRecord.id]: url }));
        })
        .finally(() => {
          if (cancelled) return;
          setLoadingUrls((prev) => ({ ...prev, [docRecord.id]: false }));
        });
    });

    return () => {
      cancelled = true;
    };
  }, [docs, resolvedUrls]);

  const hasSignedAgreement = useMemo(
    () =>
      docs.some(
        (d) =>
          d.key === "signed_agreement" ||
          d.titleEn.toLowerCase().includes("signed agreement") ||
          d.fileName.toLowerCase().includes("agreement")
      ),
    [docs]
  );

  const showMissingSignedAgreement = role === "provider" && !hasSignedAgreement;

  const formatUploadDate = (iso?: string) => {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const handleView = async (docRecord: VerificationDocRecord) => {
    setDocErrors((prev) => {
      const next = { ...prev };
      delete next[docRecord.id];
      return next;
    });

    const cached = resolvedUrls[docRecord.id];
    if (cached) {
      window.open(cached, "_blank", "noopener,noreferrer");
      return;
    }

    setLoadingUrls((prev) => ({ ...prev, [docRecord.id]: true }));
    try {
      const url = await resolveVerificationDocUrl(docRecord);
      setResolvedUrls((prev) => ({ ...prev, [docRecord.id]: url }));
      if (!url) {
        setDocErrors((prev) => ({
          ...prev,
          [docRecord.id]: t(
            "File is unavailable in cloud storage or access is restricted.",
            "الملف غير متاح في التخزين السحابي أو الصلاحية غير متوفرة."
          ),
        }));
        return;
      }
      window.open(url, "_blank", "noopener,noreferrer");
    } finally {
      setLoadingUrls((prev) => ({ ...prev, [docRecord.id]: false }));
    }
  };

  const handleDownload = async (docRecord: VerificationDocRecord) => {
    setDocErrors((prev) => {
      const next = { ...prev };
      delete next[docRecord.id];
      return next;
    });

    setDownloadingId(docRecord.id);
    try {
      const cached = resolvedUrls[docRecord.id];
      const result = await downloadVerificationDoc(docRecord, cached);
      if (!result.ok) {
        setDocErrors((prev) => ({
          ...prev,
          [docRecord.id]: t(
            "File could not be downloaded from cloud storage.",
            "تعذر تنزيل الملف من التخزين السحابي."
          ),
        }));
      }
    } finally {
      setDownloadingId(null);
    }
  };

  const handleAgreementFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploadError(null);
    setUploadingAgreement(true);
    try {
      const uploaded = await uploadAdminAccountDocument(
        accountId,
        "signed_agreement",
        file
      );
      setLocalUploaded((prev) => [...prev, uploaded]);
      if (uploaded.url) {
        setResolvedUrls((prev) => ({ ...prev, [uploaded.id]: uploaded.url || null }));
      }
      onDocumentUploaded?.(uploaded);
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : t(
              "Failed to upload signed agreement.",
              "تعذر رفع الاتفاقية الموقعة."
            )
      );
    } finally {
      setUploadingAgreement(false);
    }
  };

  const isCompact = variant === "compact";

  return (
    <div
      style={GLASS_CARD_STYLE}
      className={`backdrop-blur-[10px] border border-white/95 rounded-[14px] shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] flex flex-col gap-3 ${
        isCompact ? "p-5" : "p-6"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          className={`font-bold text-[#061426] ${
            isCompact ? "text-[15px]" : "text-[16px]"
          }`}
        >
          {t(titleEn, titleAr)}
        </h2>
        {docs.length > 0 && (
          <span className="text-[11.5px] font-semibold text-[#4e5e75]">
            {docs.length}{" "}
            {docs.length === 1 ? t("file", "ملف") : t("files", "ملفات")}
          </span>
        )}
      </div>

      <div className="flex flex-col gap-2.5">
        {docs.length === 0 && !showMissingSignedAgreement ? (
          <div className="rounded-[10px] bg-white/60 border border-[#d0d9e6]/80 px-4 py-5 text-center">
            <p className="text-[13px] font-semibold text-[#4e5e75]">
              {t("No documents uploaded yet.", "لم يتم رفع مستندات بعد.")}
            </p>
          </div>
        ) : (
          docs.map((docRecord) => {
            const urlKnown = resolvedUrls[docRecord.id];
            const isResolving = Boolean(loadingUrls[docRecord.id]);
            const isDownloading = downloadingId === docRecord.id;
            const isUnavailable =
              urlKnown === null || (!docRecord.url && !docRecord.storagePath);
            const uploadDate = formatUploadDate(docRecord.uploadedAtIso);
            const errorMsg = docErrors[docRecord.id];

            return (
              <div
                key={docRecord.id}
                className="rounded-[10px] bg-white/60 border border-white/95 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] px-3.5 sm:px-4 py-3 flex flex-col gap-2"
              >
                <div
                  className={`flex ${
                    isCompact
                      ? "flex-col gap-2.5"
                      : "flex-wrap sm:flex-nowrap items-center justify-between gap-3"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span className="w-8 h-8 rounded-[8px] bg-[#eef5ff] border border-[#cfe2ff] flex items-center justify-center shrink-0">
                      <IconFileText className="w-4 h-4 text-[#0050c4]" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13.5px] font-bold text-[#061426] leading-[20px] truncate">
                        {lang === "ar" ? docRecord.titleAr : docRecord.titleEn}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] leading-[16px]">
                        <button
                          type="button"
                          disabled={isUnavailable || isDownloading}
                          onClick={() => void handleDownload(docRecord)}
                          title={t("Download file", "تنزيل الملف")}
                          className={`font-semibold text-start truncate max-w-full transition-colors ${
                            isUnavailable
                              ? "text-[#64748b] cursor-not-allowed"
                              : "text-[#0050c4] hover:underline cursor-pointer"
                          }`}
                        >
                          {docRecord.fileName}
                        </button>
                        {(docRecord.meta || uploadDate) && (
                          <span className="font-semibold text-[#4e5e75] whitespace-nowrap">
                            {[docRecord.meta, uploadDate]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div
                    className={`flex items-center gap-1.5 shrink-0 ${
                      isCompact ? "justify-end" : ""
                    }`}
                  >
                    <button
                      type="button"
                      disabled={isUnavailable || isResolving}
                      onClick={() => void handleView(docRecord)}
                      className={`h-[34px] px-3 rounded-[8px] text-[12.5px] font-bold transition-colors ${
                        isUnavailable
                          ? "text-[#94a3b8] cursor-not-allowed"
                          : "text-[#0050c4] hover:bg-[#dbe9ff]/70 cursor-pointer"
                      }`}
                    >
                      {isResolving
                        ? t("Loading…", "جارٍ التحميل…")
                        : t("View", "عرض")}
                    </button>

                    <button
                      type="button"
                      disabled={isUnavailable || isDownloading}
                      onClick={() => void handleDownload(docRecord)}
                      aria-label={t(
                        `Download ${docRecord.fileName}`,
                        `تنزيل ${docRecord.fileName}`
                      )}
                      title={t("Download", "تنزيل")}
                      className={`h-[34px] px-3 rounded-[8px] border text-[12.5px] font-bold inline-flex items-center gap-1.5 transition-colors ${
                        isUnavailable
                          ? "border-[#e2e8f0] bg-[#f8fafc] text-[#94a3b8] cursor-not-allowed"
                          : "border-[#d0d9e6] bg-white hover:border-[#0062e6] hover:text-[#0050c4] text-[#061426] cursor-pointer"
                      }`}
                    >
                      <IconDownload
                        size={14}
                        className={isDownloading ? "animate-pulse" : ""}
                      />
                      <span>
                        {isDownloading
                          ? t("Downloading…", "جارٍ التنزيل…")
                          : t("Download", "تنزيل")}
                      </span>
                    </button>
                  </div>
                </div>

                {isUnavailable && !errorMsg && (
                  <p className="text-[11.5px] font-medium text-[#8a5a00] ps-11">
                    {t(
                      "File link unavailable in storage.",
                      "رابط الملف غير متاح حالياً في التخزين السحابي."
                    )}
                  </p>
                )}

                {errorMsg && (
                  <p className="text-[11.5px] font-semibold text-[#b42318] ps-11">
                    {errorMsg}
                  </p>
                )}
              </div>
            );
          })
        )}

        {/* Missing Required Signed Agreement Row (Figma 1410:26990) */}
        {showMissingSignedAgreement && (
          <div className="rounded-[10px] bg-white/55 border border-white/95 px-3.5 sm:px-4 py-3 flex flex-col gap-2">
            <div
              className={`flex ${
                isCompact
                  ? "flex-col gap-2.5"
                  : "flex-wrap sm:flex-nowrap items-center justify-between gap-3"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <span className="w-8 h-8 rounded-[8px] bg-[#fff4dc] border border-[#f5d08a] flex items-center justify-center shrink-0">
                  <IconFileText className="w-4 h-4 text-[#8a5a00]" />
                </span>
                <div className="min-w-0">
                  <p className="text-[13.5px] font-bold text-[#061426] leading-[20px]">
                    {t("Signed Agreement", "الاتفاقية الموقعة")}
                  </p>
                  <p className="text-[12px] font-semibold text-[#8a5a00] leading-[16px]">
                    {t(
                      "Required · not uploaded yet",
                      "مطلوب · لم يُرفع بعد"
                    )}
                  </p>
                </div>
              </div>

              {allowAdminUpload && (
                <>
                  <input
                    ref={agreementInputRef}
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.webp"
                    className="hidden"
                    onChange={handleAgreementFileChange}
                  />
                  <button
                    type="button"
                    disabled={uploadingAgreement}
                    onClick={() => agreementInputRef.current?.click()}
                    className="h-[38px] px-4 rounded-[8px] bg-white border-[1.5px] border-[#061529] hover:bg-[#f8fafc] disabled:opacity-60 text-[#061426] text-[13px] font-bold inline-flex items-center justify-center gap-2 shrink-0 transition-colors cursor-pointer"
                  >
                    <IconUpload size={15} />
                    <span>
                      {uploadingAgreement
                        ? t("Uploading…", "جارٍ الرفع…")
                        : t("Upload", "رفع")}
                    </span>
                  </button>
                </>
              )}
            </div>

            {uploadError && (
              <p className="text-[11.5px] font-semibold text-[#b42318] ps-11">
                {uploadError}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
