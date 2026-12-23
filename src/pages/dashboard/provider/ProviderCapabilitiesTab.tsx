/**
 * @file src/pages/dashboard/provider/ProviderCapabilitiesTab.tsx
 * @description 100% Figma-matched Provider (Glass) / Company profile (P6)
 *              (Figma section 1393:18818: Default, Pending changes awaiting approval,
 *               Geographically limited, EN + AR).
 *              - Company Identity glass banner (Verified Partner + ACTIVE pill)
 *              - Operation Scope & FCL service capability (Import/Export, Liner/NVOCC)
 *              - Classification & service modes (Business classification, Sea/Air/Road)
 *              - Geographic coverage (Countries Served, Origin & Destination Locations)
 *              - Additional company documents (Signed Agreement & Additional Document dropzones)
 *              - Verification documents list (CR, Tax card, Company profile)
 */

import React, { useEffect, useState, useRef } from "react";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { db, storage } from "../../../config/firebase";
import { useLanguage } from "../../../contexts/LanguageContext";
import { useAuth } from "../../../contexts/AuthContext";
import { providerRfqAsset } from "./providerRfqAssets";

interface ProviderCapabilitiesTabProps {
  companyName?: string | null;
}

interface VerificationDoc {
  id: string;
  titleEn: string;
  titleAr: string;
  fileName: string;
  meta: string;
  url?: string;
}

export function ProviderCapabilitiesTab({
  companyName,
}: ProviderCapabilitiesTabProps) {
  const { t, isArabic } = useLanguage();
  const { user, firebaseUser } = useAuth();
  const isRealAccount = Boolean(firebaseUser);

  // Operation Scope & FCL Service
  const [scopeImport, setScopeImport] = useState(true);
  const [scopeExport, setScopeExport] = useState(true);
  const [fclLiner, setFclLiner] = useState(true);
  const [fclNvocc, setFclNvocc] = useState(false);

  // Classification & Service Modes
  const [classification, setClassification] = useState("freight_forwarder");
  const [modeSea, setModeSea] = useState(true);
  const [modeAir, setModeAir] = useState(false);
  const [modeRoad, setModeRoad] = useState(false);

  // Geographic Coverage (Demo mode gets Figma showcase defaults; real accounts start from their own profile)
  const [countries, setCountries] = useState<string[]>(() =>
    isRealAccount
      ? user?.operatingCountries && user.operatingCountries.length > 0
        ? user.operatingCountries
        : user?.country
        ? [user.country]
        : []
      : ["China", "Egypt", "Germany", "Türkiye", "United Arab Emirates"]
  );
  const [addingCountry, setAddingCountry] = useState(false);
  const [newCountryInput, setNewCountryInput] = useState("");

  const [originLocations, setOriginLocations] = useState<string[]>(() =>
    isRealAccount
      ? []
      : [
          "Shanghai Port",
          "Ningbo Port",
          "Hamburg Port",
          "Mersin Port",
          "Jebel Ali Port",
        ]
  );
  const [addingOrigin, setAddingOrigin] = useState(false);
  const [newOriginInput, setNewOriginInput] = useState("");

  const [destLocations, setDestLocations] = useState<string[]>(() =>
    isRealAccount ? [] : ["Alexandria Port", "Port Said"]
  );
  const [addingDest, setAddingDest] = useState(false);
  const [newDestInput, setNewDestInput] = useState("");

  // Pending Admin Approval state when capabilities change
  const [hasPendingChanges, setHasPendingChanges] = useState(false);
  const [uploadingDocs, setUploadingDocs] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Hydrate saved capabilities & uploaded documents from Firestore on mount
  useEffect(() => {
    const uid = firebaseUser?.uid || user?.uid;
    if (!uid) return;
    let active = true;

    const loadSavedCapabilities = async () => {
      try {
        const [userSnap, provSnap] = await Promise.all([
          getDoc(doc(db, "users", uid)).catch(() => null),
          getDoc(doc(db, "providers", uid)).catch(() => null),
        ]);
        if (!active) return;

        const userData = userSnap?.exists()
          ? (userSnap.data() as Record<string, unknown>)
          : {};
        const provData = provSnap?.exists()
          ? (provSnap.data() as Record<string, unknown>)
          : {};
        const data: Record<string, unknown> = { ...userData, ...provData };
        const caps = (data.capabilities as Record<string, unknown>) || data;

        if (typeof caps.scopeImport === "boolean") {
          setScopeImport(caps.scopeImport);
        } else if (Array.isArray(data.operationScopes)) {
          setScopeImport(data.operationScopes.includes("import"));
        }
        if (typeof caps.scopeExport === "boolean") {
          setScopeExport(caps.scopeExport);
        } else if (Array.isArray(data.operationScopes)) {
          setScopeExport(data.operationScopes.includes("export"));
        }
        if (typeof caps.fclLiner === "boolean") setFclLiner(caps.fclLiner);
        if (typeof caps.fclNvocc === "boolean") {
          setFclNvocc(caps.fclNvocc);
        } else if (data.providerCategory === "nvocc") {
          setFclNvocc(true);
        }
        if (typeof caps.classification === "string" && caps.classification) {
          setClassification(caps.classification);
        } else if (typeof data.providerCategory === "string" && data.providerCategory) {
          const mapped =
            data.providerCategory === "nvocc"
              ? "freight_forwarder"
              : data.providerCategory;
          setClassification(mapped);
        }
        if (typeof caps.modeSea === "boolean") {
          setModeSea(caps.modeSea);
        } else if (Array.isArray(data.shippingModes)) {
          setModeSea(data.shippingModes.includes("sea"));
        }
        if (typeof caps.modeAir === "boolean") {
          setModeAir(caps.modeAir);
        } else if (Array.isArray(data.shippingModes)) {
          setModeAir(data.shippingModes.includes("air"));
        }
        if (typeof caps.modeRoad === "boolean") {
          setModeRoad(caps.modeRoad);
        } else if (Array.isArray(data.shippingModes)) {
          setModeRoad(data.shippingModes.includes("road"));
        }
        if (Array.isArray(caps.countries) && caps.countries.length > 0) {
          setCountries(caps.countries);
        } else if (Array.isArray(data.operatingCountries) && data.operatingCountries.length > 0) {
          setCountries(data.operatingCountries);
        } else if (typeof data.country === "string" && data.country) {
          setCountries([data.country]);
        }
        if (Array.isArray(caps.originLocations) && caps.originLocations.length > 0) {
          setOriginLocations(caps.originLocations);
        }
        if (Array.isArray(caps.destLocations) && caps.destLocations.length > 0) {
          setDestLocations(caps.destLocations);
        }
        if (typeof data.capabilitiesPendingApproval === "boolean") {
          setHasPendingChanges(data.capabilitiesPendingApproval);
        }
        if (Array.isArray(data.verificationDocs) && data.verificationDocs.length > 0) {
          setVerificationDocs(data.verificationDocs as VerificationDoc[]);
        } else if (data.documents && typeof data.documents === "object") {
          const docLabels: Record<string, { en: string; ar: string }> = {
            commercial_registration: {
              en: "Commercial registration",
              ar: "السجل التجاري",
            },
            tax_card: { en: "Tax card", ar: "البطاقة الضريبية" },
            relevant_license: { en: "Operating license", ar: "ترخيص مزاولة النشاط" },
            signed_agreement: { en: "Signed agreement", ar: "الاتفاقية الموقعة" },
            company_profile: { en: "Company profile", ar: "ملف الشركة" },
          };
          const mappedDocs: VerificationDoc[] = Object.entries(
            data.documents as Record<string, Record<string, unknown>>
          )
            .filter(([, v]) => v && typeof v === "object" && v.fileName)
            .map(([k, v]) => {
              const lbl = docLabels[k] || { en: k, ar: k };
              const sizeMb = v.fileSizeBytes
                ? `${Math.max(0.1, Number(v.fileSizeBytes) / (1024 * 1024)).toFixed(1)} MB`
                : "PDF";
              return {
                id: `reg-${k}`,
                titleEn: lbl.en,
                titleAr: lbl.ar,
                fileName: String(v.fileName),
                meta: sizeMb,
              };
            });
          setVerificationDocs(mappedDocs);
        }
      } catch {
        // Non-blocking fallback to defaults
      }
    };

    void loadSavedCapabilities();
    return () => {
      active = false;
    };
  }, [firebaseUser?.uid, user?.uid]);

  // Geographically limited state (from user profile if set)
  const limitedCountries =
    user?.operatingCountries && user.operatingCountries.length > 0
      ? user.operatingCountries
      : null;

  // Document uploads
  const signedAgreementRef = useRef<HTMLInputElement>(null);
  const additionalDocRef = useRef<HTMLInputElement>(null);
  const [signedAgreementFile, setSignedAgreementFile] = useState<File | null>(
    null
  );
  const [additionalDocFile, setAdditionalDocFile] = useState<File | null>(null);

  const effectiveCompanyLabel =
    companyName ||
    user?.companyName ||
    (isRealAccount
      ? user?.displayName || t("Service Provider", "مقدم خدمة")
      : "BlueWave Logistics");
  const safeCompany = effectiveCompanyLabel.replace(/\s+/g, "").slice(0, 14);

  const [verificationDocs, setVerificationDocs] = useState<VerificationDoc[]>(() =>
    isRealAccount
      ? []
      : [
          {
            id: "doc-cr",
            titleEn: "Commercial registration",
            titleAr: "السجل التجاري",
            fileName: `CR_${safeCompany}.pdf`,
            meta: "1.1 MB · PDF",
          },
          {
            id: "doc-tax",
            titleEn: "Tax card",
            titleAr: "البطاقة الضريبية",
            fileName: `Tax_${safeCompany}.pdf`,
            meta: "1.1 MB · PDF",
          },
          {
            id: "doc-profile",
            titleEn: "Company profile",
            titleAr: "ملف الشركة",
            fileName: `Profile_${safeCompany}.pdf`,
            meta: "1.1 MB · PDF",
          },
        ]
  );

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? null : curr));
    }, 3200);
  };

  const persistCapabilityChange = async (patch: Record<string, unknown>) => {
    setHasPendingChanges(true);
    const uid = firebaseUser?.uid || user?.uid;
    if (!uid) return;

    const nextModes: string[] = [];
    const effSea = typeof patch.modeSea === "boolean" ? patch.modeSea : modeSea;
    const effAir = typeof patch.modeAir === "boolean" ? patch.modeAir : modeAir;
    const effRoad = typeof patch.modeRoad === "boolean" ? patch.modeRoad : modeRoad;
    if (effSea) nextModes.push("sea");
    if (effAir) nextModes.push("air");
    if (effRoad) nextModes.push("road");

    const capabilityPayload = {
      scopeImport: typeof patch.scopeImport === "boolean" ? patch.scopeImport : scopeImport,
      scopeExport: typeof patch.scopeExport === "boolean" ? patch.scopeExport : scopeExport,
      fclLiner: typeof patch.fclLiner === "boolean" ? patch.fclLiner : fclLiner,
      fclNvocc: typeof patch.fclNvocc === "boolean" ? patch.fclNvocc : fclNvocc,
      classification:
        typeof patch.classification === "string" ? patch.classification : classification,
      modeSea: effSea,
      modeAir: effAir,
      modeRoad: effRoad,
      countries: Array.isArray(patch.countries) ? patch.countries : countries,
      originLocations: Array.isArray(patch.originLocations)
        ? patch.originLocations
        : originLocations,
      destLocations: Array.isArray(patch.destLocations)
        ? patch.destLocations
        : destLocations,
    };

    // Persist to both `/users/{uid}` (real Firebase Auth profile) and `/providers/{uid}` (legacy/directory)
    await Promise.allSettled([
      setDoc(
        doc(db, "users", uid),
        {
          capabilities: capabilityPayload,
          supportedServices: nextModes,
          operatingCountries: capabilityPayload.countries,
          classification: capabilityPayload.classification,
          capabilitiesPendingApproval: true,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      ),
      setDoc(
        doc(db, "providers", uid),
        {
          id: uid,
          company: companyName || user?.companyName || "Service Provider",
          name: user?.displayName || "Provider",
          email: user?.email || "",
          modes: nextModes.length > 0 ? nextModes : ["sea"],
          ...capabilityPayload,
          capabilitiesPendingApproval: true,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      ),
    ]);
  };

  const handleToggleScope = (which: "import" | "export") => {
    if (which === "import") {
      const next = !scopeImport;
      setScopeImport(next);
      void persistCapabilityChange({ scopeImport: next });
    } else {
      const next = !scopeExport;
      setScopeExport(next);
      void persistCapabilityChange({ scopeExport: next });
    }
  };

  const handleToggleFcl = (which: "liner" | "nvocc") => {
    if (which === "liner") {
      const next = !fclLiner;
      setFclLiner(next);
      void persistCapabilityChange({ fclLiner: next });
    } else {
      const next = !fclNvocc;
      setFclNvocc(next);
      void persistCapabilityChange({ fclNvocc: next });
    }
  };

  const handleToggleMode = (which: "sea" | "air" | "road") => {
    if (which === "sea") {
      const next = !modeSea;
      setModeSea(next);
      void persistCapabilityChange({ modeSea: next });
    } else if (which === "air") {
      const next = !modeAir;
      setModeAir(next);
      void persistCapabilityChange({ modeAir: next });
    } else {
      const next = !modeRoad;
      setModeRoad(next);
      void persistCapabilityChange({ modeRoad: next });
    }
  };

  const handleUploadSelectedDocuments = async () => {
    if (!signedAgreementFile && !additionalDocFile) {
      showToast(
        t(
          "Select a file first to upload.",
          "اختر ملفًا أولًا لرفعه."
        )
      );
      return;
    }

    setUploadingDocs(true);
    const uid = firebaseUser?.uid || user?.uid;

    const uploadOne = async (
      file: File,
      key: "signed_agreement" | "additional_document",
      titleEn: string,
      titleAr: string
    ): Promise<VerificationDoc> => {
      let url: string | undefined;
      if (firebaseUser?.uid) {
        try {
          const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
          const storageRef = ref(
            storage,
            `users/${firebaseUser.uid}/provider_documents/${key}_${Date.now()}_${safeName}`
          );
          await uploadBytes(storageRef, file, {
            contentType: file.type || "application/octet-stream",
          });
          url = await getDownloadURL(storageRef);
        } catch (err) {
          console.warn("[ProviderCapabilitiesTab] Storage upload fallback:", err);
        }
      }
      const sizeMb = Math.max(0.1, file.size / (1024 * 1024)).toFixed(1);
      return {
        id: `doc-${key}-${Date.now()}`,
        titleEn,
        titleAr,
        fileName: file.name,
        meta: `${sizeMb} MB`,
        ...(url ? { url } : {}),
      };
    };

    try {
      const added: VerificationDoc[] = [];
      if (signedAgreementFile) {
        added.push(
          await uploadOne(
            signedAgreementFile,
            "signed_agreement",
            "Signed Agreement",
            "الاتفاقية الموقعة"
          )
        );
      }
      if (additionalDocFile) {
        added.push(
          await uploadOne(
            additionalDocFile,
            "additional_document",
            "Additional Company Document",
            "مستند شركة إضافي"
          )
        );
      }

      const nextDocs = [...added, ...verificationDocs];
      setVerificationDocs(nextDocs);
      setSignedAgreementFile(null);
      setAdditionalDocFile(null);

      if (uid) {
        await Promise.allSettled([
          setDoc(
            doc(db, "users", uid),
            { verificationDocs: nextDocs, updatedAt: serverTimestamp() },
            { merge: true }
          ),
          setDoc(
            doc(db, "providers", uid),
            { verificationDocs: nextDocs, updatedAt: serverTimestamp() },
            { merge: true }
          ),
        ]);
      }

      showToast(
        t(
          "Documents uploaded and queued for Admin verification.",
          "تم رفع المستندات وإرسالها لمراجعة الإدارة."
        )
      );
    } finally {
      setUploadingDocs(false);
    }
  };

  const cardStyle = {
    backgroundImage:
      "linear-gradient(155deg, rgba(255,255,255,0.58) 0%, rgba(255,255,255,0) 50%), linear-gradient(90deg, rgba(255,255,255,0.72) 0%, rgba(255,255,255,0.72) 100%)",
  };

  return (
    <div
      className="max-w-[1440px] mx-auto px-4 sm:px-[32px] py-[24px] flex flex-col gap-[20px]"
      dir={isArabic ? "rtl" : "ltr"}
    >
      {toastMsg && (
        <div className="fixed bottom-5 end-5 z-[60] max-w-sm bg-[#061529] text-white px-4 py-3 rounded-[10px] border border-white/15 shadow-2xl text-[13px] font-semibold">
          {toastMsg}
        </div>
      )}

      {/* Page Header */}
      <div>
        <h1 className="text-[24px] sm:text-[28px] font-extrabold leading-[36px] tracking-[-0.28px] text-[#061426]">
          {t("Company profile", "ملف الشركة")}
        </h1>
        <p className="text-[13px] font-medium leading-[18px] text-[#4e5e75] mt-1">
          {t(
            "These settings determine which RFQs you receive.",
            "تحدد هذه الإعدادات طلبات الأسعار التي تصلك."
          )}
        </p>
      </div>

      {/* Banner 1: Pending changes awaiting Admin approval */}
      {hasPendingChanges && (
        <div className="bg-[#fffbeb] border border-[#f59e0b]/45 rounded-[12px] px-4 py-3 flex items-start gap-3">
          <span className="text-amber-600 text-base leading-none mt-0.5">⚠</span>
          <div>
            <p className="text-[13.5px] font-bold text-[#061426]">
              {t(
                "Changes pending Admin approval",
                "التغييرات بانتظار اعتماد الإدارة"
              )}
            </p>
            <p className="text-[12.5px] font-medium text-[#4e5e75]">
              {t(
                "Your updated operation scope and FCL service capability are saved. They remain pending until Admin approval; your approved capabilities stay in effect until then.",
                "تم حفظ تحديثات نطاق العمليات وخدمة FCL. تبقى قيد الاعتماد؛ وتستمر إمكاناتك المعتمدة سارية حتى ذلك الحين."
              )}
            </p>
          </div>
        </div>
      )}

      {/* Banner 2: Geographically limited */}
      {limitedCountries && (
        <div className="bg-[#eef6ff] border border-[#3f9beb]/45 rounded-[12px] px-4 py-3 flex items-start gap-3">
          <span className="text-[#0050c4] text-base leading-none mt-0.5">ⓘ</span>
          <div>
            <p className="text-[13.5px] font-bold text-[#061426]">
              {t("Coverage limited by our team", "التغطية محدودة من قبل فريقنا")}
            </p>
            <p className="text-[12.5px] font-medium text-[#4e5e75]">
              {t(
                `You currently receive RFQs only for ${limitedCountries.join(", ")}. Other countries in your coverage stay saved.`,
                `تصلك حاليًا طلبات الأسعار لدول ${limitedCountries.join("، ")} فقط. تبقى باقي الدول محفوظة.`
              )}
            </p>
          </div>
        </div>
      )}

      {/* Company Identity Glass Card */}
      <div
        className="rounded-[16px] backdrop-blur-[10px] border border-white/95 px-5 sm:px-[24px] py-[18px] shadow-[2px_8px_22px_rgba(10,31,61,0.08)] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        style={cardStyle}
      >
        <div className="flex items-center gap-[14px]">
          <div className="w-[44px] h-[44px] rounded-[12px] bg-[#eef2f7] border border-[#d0d9e6] flex items-center justify-center text-[#061426] shrink-0">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <rect x="4" y="2" width="16" height="20" rx="2" />
              <path d="M9 22v-4h6v4M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M16 14h.01M8 10h.01M8 14h.01" />
            </svg>
          </div>
          <div>
            <h2 className="text-[17px] font-extrabold text-[#061426]">
              {effectiveCompanyLabel}
            </h2>
            <span
              className={`mt-1 inline-flex items-center gap-[6px] px-[10px] py-[2px] rounded-full text-[10.5px] font-bold tracking-[0.7px] uppercase ${
                user?.status === "pending_approval"
                  ? "bg-[#fff4dc] text-[#8a5a00]"
                  : "bg-[#e8f7ee] text-[#13734d]"
              }`}
            >
              <span
                className={`w-[5px] h-[5px] ${
                  user?.status === "pending_approval"
                    ? "bg-[#8a5a00]"
                    : "bg-[#1f9d55]"
                }`}
              />
              {user?.status === "pending_approval"
                ? t(
                    "PENDING ADMIN VERIFICATION",
                    "قيد مراجعة وتوثيق الإدارة"
                  )
                : t(
                    "VERIFIED FREIGHT PARTNER · FREIGHT FORWARDER",
                    "شريك شحن موثّق · وكيل شحن"
                  )}
            </span>
          </div>
        </div>

        <span
          className={`self-start sm:self-center inline-flex items-center gap-[6px] px-[12px] py-[4px] rounded-full text-[11px] font-bold tracking-[0.8px] uppercase ${
            user?.status === "pending_approval"
              ? "bg-[#fff4dc] text-[#8a5a00]"
              : "bg-[#e8f7ee] text-[#13734d]"
          }`}
        >
          <span
            className={`w-[6px] h-[6px] ${
              user?.status === "pending_approval"
                ? "bg-[#8a5a00]"
                : "bg-[#1f9d55]"
            }`}
          />
          {user?.status === "pending_approval"
            ? t("PENDING REVIEW", "بانتظار الاعتماد")
            : t("ACTIVE", "نشط")}
        </span>
      </div>

      {/* Main 2-Column Layout */}
      <div className="flex flex-col lg:flex-row items-start gap-[20px]">
        {/* LEFT COLUMN (Capabilities & Coverage) */}
        <div className="flex-1 min-w-0 w-full flex flex-col gap-[20px]">
          {/* Card 1: Operation Scope & FCL service capability */}
          <section
            className="rounded-[16px] backdrop-blur-[10px] border border-white/95 p-5 sm:p-[24px] shadow-[2px_8px_22px_rgba(10,31,61,0.08)] flex flex-col gap-[14px]"
            style={cardStyle}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-[16px] font-bold text-[#061426]">
                  {t(
                    "Operation Scope & FCL service capability",
                    "نطاق العمليات وخدمة FCL"
                  )}
                </h3>
                <p className="text-[12.5px] font-medium text-[#4e5e75] mt-0.5">
                  {t(
                    "Import / Export and FCL service types you can quote.",
                    "الاستيراد والتصدير وأنواع خدمة FCL التي يمكنك تسعيرها."
                  )}
                </p>
              </div>

              {hasPendingChanges && (
                <span className="inline-flex items-center gap-[6px] px-[10px] py-[3px] rounded-full bg-[#fef3c7] text-[#92400e] text-[10.5px] font-bold uppercase tracking-[0.6px]">
                  <span className="w-[5px] h-[5px] bg-[#d97706]" />
                  {t("PENDING ADMIN APPROVAL", "بانتظار اعتماد الإدارة")}
                </span>
              )}
            </div>

            <div className="flex flex-col gap-[8px]">
              <span className="text-[13px] font-semibold text-[#061426]">
                {t("Operation scope", "نطاق العمليات")}
              </span>
              <div className="flex flex-wrap gap-[8px]">
                <button
                  type="button"
                  onClick={() => handleToggleScope("import")}
                  className={`h-[34px] px-[16px] rounded-full border text-[13px] font-semibold transition-colors cursor-pointer ${
                    scopeImport
                      ? "bg-[#e8f1ff] border-[#3f9beb] text-[#0050c4]"
                      : "bg-white border-[#d0d9e6] text-[#182436] hover:bg-[#f2f5fa]"
                  }`}
                >
                  {t("Import", "استيراد")}
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleScope("export")}
                  className={`h-[34px] px-[16px] rounded-full border text-[13px] font-semibold transition-colors cursor-pointer ${
                    scopeExport
                      ? "bg-[#e8f1ff] border-[#3f9beb] text-[#0050c4]"
                      : "bg-white border-[#d0d9e6] text-[#182436] hover:bg-[#f2f5fa]"
                  }`}
                >
                  {t("Export", "تصدير")}
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-[8px]">
              <span className="text-[13px] font-semibold text-[#061426]">
                {t("FCL service capability", "خدمة FCL")}
              </span>
              <div className="flex flex-wrap gap-[8px]">
                <button
                  type="button"
                  onClick={() => handleToggleFcl("liner")}
                  className={`h-[34px] px-[16px] rounded-full border text-[13px] font-semibold transition-colors cursor-pointer ${
                    fclLiner
                      ? "bg-[#e8f1ff] border-[#3f9beb] text-[#0050c4]"
                      : "bg-white border-[#d0d9e6] text-[#182436] hover:bg-[#f2f5fa]"
                  }`}
                >
                  {t("Liner", "خط ملاحي")}
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleFcl("nvocc")}
                  className={`h-[34px] px-[16px] rounded-full border text-[13px] font-semibold transition-colors cursor-pointer ${
                    fclNvocc
                      ? "bg-[#e8f1ff] border-[#3f9beb] text-[#0050c4]"
                      : "bg-white border-[#d0d9e6] text-[#182436] hover:bg-[#f2f5fa]"
                  }`}
                >
                  NVOCC
                </button>
              </div>
            </div>

            <p className="text-[12px] font-medium text-[#4e5e75]">
              {t(
                "An empty legacy FCL capability is treated as unknown, not incompatible. Changes remain pending until Admin approval.",
                "تُعامل خدمة FCL الفارغة في الحسابات القديمة كغير معروفة وليست غير متوافقة. تظل التغييرات بانتظار اعتماد الإدارة."
              )}
            </p>
          </section>

          {/* Card 2: Classification & service modes */}
          <section
            className="rounded-[16px] backdrop-blur-[10px] border border-white/95 p-5 sm:p-[24px] shadow-[2px_8px_22px_rgba(10,31,61,0.08)] flex flex-col gap-[14px]"
            style={cardStyle}
          >
            <h3 className="text-[16px] font-bold text-[#061426]">
              {t("Classification & service modes", "التصنيف ووسائل الخدمة")}
            </h3>

            <div className="flex flex-col gap-[6px]">
              <label className="text-[13px] font-semibold text-[#061426]">
                {t("Business classification", "تصنيف النشاط")}{" "}
                <span className="text-[#b42318]">*</span>
              </label>
              <select
                value={classification}
                onChange={(e) => {
                  setClassification(e.target.value);
                  void persistCapabilityChange({
                    classification: e.target.value,
                  });
                }}
                className="w-full h-[42px] px-[14px] rounded-[8px] bg-white border-[1.5px] border-[#aabacf] focus:border-[#0062e6] focus:outline-none text-[14px] font-bold text-[#061426] cursor-pointer"
              >
                <option value="freight_forwarder">
                  {t("Freight Forwarder", "وكيل شحن")}
                </option>
                <option value="shipping_line">
                  {t("Shipping Line", "خط ملاحي")}
                </option>
                <option value="customs_broker">
                  {t("Customs Broker", "مخلص جمركي")}
                </option>
                <option value="trucking">
                  {t("Road Trucking Carrier", "شركة نقل بري")}
                </option>
                <option value="3pl">{t("3PL Logistics Provider", "مزود لوجستي 3PL")}</option>
              </select>
            </div>

            <div className="flex flex-col gap-[8px]">
              <span className="text-[13px] font-semibold text-[#061426]">
                {t("Service modes", "وسائل الخدمة")}
              </span>
              <div className="flex flex-wrap gap-[8px]">
                {[
                  { id: "sea" as const, active: modeSea, en: "Sea", ar: "بحري" },
                  { id: "air" as const, active: modeAir, en: "Air", ar: "جوي" },
                  { id: "road" as const, active: modeRoad, en: "Road", ar: "بري" },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleToggleMode(m.id)}
                    className={`h-[34px] px-[16px] rounded-full border text-[13px] font-semibold transition-colors cursor-pointer ${
                      m.active
                        ? "bg-[#e8f1ff] border-[#3f9beb] text-[#0050c4]"
                        : "bg-white border-[#d0d9e6] text-[#182436] hover:bg-[#f2f5fa]"
                    }`}
                  >
                    {isArabic ? m.ar : m.en}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Card 3: Geographic coverage */}
          <section
            className="rounded-[16px] backdrop-blur-[10px] border border-white/95 p-5 sm:p-[24px] shadow-[2px_8px_22px_rgba(10,31,61,0.08)] flex flex-col gap-[14px]"
            style={cardStyle}
          >
            <div>
              <h3 className="text-[16px] font-bold text-[#061426]">
                {t("Geographic coverage", "التغطية الجغرافية")}
              </h3>
              <p className="text-[12.5px] font-medium text-[#4e5e75] mt-0.5">
                {t(
                  "All values come from the shared location master.",
                  "جميع القيم من قائمة المواقع الموحدة."
                )}
              </p>
            </div>

            {/* Countries Served */}
            <div className="flex flex-col gap-[8px]">
              <span className="text-[13px] font-semibold text-[#061426]">
                {t("Countries Served", "الدول المخدومة")}
              </span>
              <div className="flex flex-wrap items-center gap-[8px]">
                {countries.map((c) => {
                  const isHighlighted =
                    !limitedCountries || limitedCountries.includes(c);
                  return (
                    <span
                      key={c}
                      className={`inline-flex items-center gap-[8px] h-[32px] px-[12px] rounded-full border text-[13px] font-semibold ${
                        isHighlighted
                          ? "bg-[#e8f1ff] border-[#3f9beb] text-[#0050c4]"
                          : "bg-white border-[#d0d9e6] text-[#4e5e75]"
                      }`}
                    >
                      <span>{c}</span>
                      <button
                        type="button"
                        onClick={() => {
                          const next = countries.filter((x) => x !== c);
                          setCountries(next);
                          void persistCapabilityChange({ countries: next });
                        }}
                        aria-label={`Remove ${c}`}
                        className="hover:text-[#061426] font-bold cursor-pointer"
                      >
                        ×
                      </button>
                    </span>
                  );
                })}
                {addingCountry ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const val = newCountryInput.trim();
                      if (val && !countries.includes(val)) {
                        const next = [...countries, val];
                        setCountries(next);
                        void persistCapabilityChange({ countries: next });
                      }
                      setNewCountryInput("");
                      setAddingCountry(false);
                    }}
                    className="inline-flex items-center gap-1"
                  >
                    <input
                      type="text"
                      autoFocus
                      value={newCountryInput}
                      onChange={(e) => setNewCountryInput(e.target.value)}
                      onBlur={() => setAddingCountry(false)}
                      placeholder={t("Country name…", "اسم الدولة…")}
                      className="h-[32px] w-[130px] px-3 rounded-full border border-[#0062e6] bg-white text-[12.5px] font-semibold focus:outline-none"
                    />
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAddingCountry(true)}
                    className="h-[32px] px-3 rounded-full border border-dashed border-[#aabacf] hover:border-[#0050c4] text-[12.5px] font-semibold text-[#0050c4] cursor-pointer"
                  >
                    {t("+ Add", "+ إضافة")}
                  </button>
                )}
              </div>
            </div>

            {/* Origin Locations */}
            <div className="flex flex-col gap-[8px]">
              <span className="text-[13px] font-semibold text-[#061426]">
                {t("Origin Locations", "مواقع المنشأ")}
              </span>
              <div className="flex flex-wrap items-center gap-[8px]">
                {originLocations.map((loc) => (
                  <span
                    key={loc}
                    className="inline-flex items-center gap-[8px] h-[32px] px-[12px] rounded-full bg-[#e8f1ff] border border-[#3f9beb] text-[13px] font-semibold text-[#0050c4]"
                  >
                    <span>{loc}</span>
                    <button
                      type="button"
                      onClick={() => {
                        const next = originLocations.filter((x) => x !== loc);
                        setOriginLocations(next);
                        void persistCapabilityChange({ originLocations: next });
                      }}
                      className="hover:text-[#061426] font-bold cursor-pointer"
                    >
                      ×
                    </button>
                  </span>
                ))}
                {addingOrigin ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const val = newOriginInput.trim();
                      if (val && !originLocations.includes(val)) {
                        const next = [...originLocations, val];
                        setOriginLocations(next);
                        void persistCapabilityChange({ originLocations: next });
                      }
                      setNewOriginInput("");
                      setAddingOrigin(false);
                    }}
                  >
                    <input
                      type="text"
                      autoFocus
                      value={newOriginInput}
                      onChange={(e) => setNewOriginInput(e.target.value)}
                      onBlur={() => setAddingOrigin(false)}
                      placeholder={t("Port / airport…", "ميناء / مطار…")}
                      className="h-[32px] w-[140px] px-3 rounded-full border border-[#0062e6] bg-white text-[12.5px] font-semibold focus:outline-none"
                    />
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAddingOrigin(true)}
                    className="h-[32px] px-3 rounded-full border border-dashed border-[#aabacf] hover:border-[#0050c4] text-[12.5px] font-semibold text-[#0050c4] cursor-pointer"
                  >
                    {t("+ Add", "+ إضافة")}
                  </button>
                )}
              </div>
            </div>

            {/* Destination Locations */}
            <div className="flex flex-col gap-[8px]">
              <span className="text-[13px] font-semibold text-[#061426]">
                {t("Destination Locations", "مواقع الوصول")}
              </span>
              <div className="flex flex-wrap items-center gap-[8px]">
                {destLocations.map((loc) => (
                  <span
                    key={loc}
                    className="inline-flex items-center gap-[8px] h-[32px] px-[12px] rounded-full bg-[#e8f1ff] border border-[#3f9beb] text-[13px] font-semibold text-[#0050c4]"
                  >
                    <span>{loc}</span>
                    <button
                      type="button"
                      onClick={() => {
                        const next = destLocations.filter((x) => x !== loc);
                        setDestLocations(next);
                        void persistCapabilityChange({ destLocations: next });
                      }}
                      className="hover:text-[#061426] font-bold cursor-pointer"
                    >
                      ×
                    </button>
                  </span>
                ))}
                {addingDest ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const val = newDestInput.trim();
                      if (val && !destLocations.includes(val)) {
                        const next = [...destLocations, val];
                        setDestLocations(next);
                        void persistCapabilityChange({ destLocations: next });
                      }
                      setNewDestInput("");
                      setAddingDest(false);
                    }}
                  >
                    <input
                      type="text"
                      autoFocus
                      value={newDestInput}
                      onChange={(e) => setNewDestInput(e.target.value)}
                      onBlur={() => setAddingDest(false)}
                      placeholder={t("Port / airport…", "ميناء / مطار…")}
                      className="h-[32px] w-[140px] px-3 rounded-full border border-[#0062e6] bg-white text-[12.5px] font-semibold focus:outline-none"
                    />
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAddingDest(true)}
                    className="h-[32px] px-3 rounded-full border border-dashed border-[#aabacf] hover:border-[#0050c4] text-[12.5px] font-semibold text-[#0050c4] cursor-pointer"
                  >
                    {t("+ Add", "+ إضافة")}
                  </button>
                )}
              </div>
            </div>

            <p className="text-[12px] font-medium text-[#4e5e75]">
              {t(
                "Changes remain subject to Admin review.",
                "تظل التغييرات خاضعة لمراجعة الإدارة."
              )}
            </p>
          </section>
        </div>

        {/* RIGHT COLUMN (Company Documents + Verification Documents) */}
        <div className="w-full lg:w-[360px] shrink-0 flex flex-col gap-[20px]">
          {/* Card 1: Additional company documents */}
          <section
            className="rounded-[16px] backdrop-blur-[10px] border border-white/95 p-5 sm:p-[22px] shadow-[2px_8px_22px_rgba(10,31,61,0.08)] flex flex-col gap-[14px]"
            style={cardStyle}
          >
            <div>
              <h3 className="text-[16px] font-bold text-[#061426]">
                {t("Additional company documents", "مستندات شركة إضافية")}
              </h3>
              <p className="text-[12.5px] font-medium text-[#4e5e75] mt-0.5">
                {t(
                  "Upload a signed agreement or supporting company document at any time.",
                  "يمكنك رفع اتفاقية موقعة أو مستند داعم للشركة في أي وقت."
                )}
              </p>
            </div>

            {/* Signed Agreement Dropzone */}
            <div className="flex flex-col gap-[6px]">
              <span className="text-[13px] font-semibold text-[#061426]">
                {t("Signed Agreement", "الاتفاقية الموقعة")}
              </span>
              <input
                ref={signedAgreementRef}
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp"
                className="hidden"
                onChange={(e) =>
                  setSignedAgreementFile(e.target.files?.[0] || null)
                }
              />
              <button
                type="button"
                onClick={() => signedAgreementRef.current?.click()}
                className="w-full rounded-[12px] border border-dashed border-[#aabacf] hover:border-[#0062e6] bg-[#f6f9fd]/75 p-4 flex flex-col items-center justify-center text-center gap-1.5 transition-colors cursor-pointer"
              >
                <span className="text-[#0050c4] text-lg">↥</span>
                {signedAgreementFile ? (
                  <span className="text-[12.5px] font-bold text-[#0050c4] truncate max-w-full">
                    {signedAgreementFile.name}
                  </span>
                ) : (
                  <p className="text-[12.5px] font-medium text-[#061426]">
                    {t("Drag and drop files here, or ", "اسحب الملفات وأفلتها هنا، أو ")}
                    <span className="font-bold text-[#0050c4]">
                      {t("Choose file", "اختر ملفًا")}
                    </span>
                  </p>
                )}
                <p className="text-[11.5px] font-medium text-[#4e5e75]">
                  {t(
                    "PDF or images, maximum 10 MB per file.",
                    "PDF أو صور، بحد أقصى 10 ميجابايت لكل ملف."
                  )}
                </p>
              </button>
            </div>

            {/* Additional Company Document Dropzone */}
            <div className="flex flex-col gap-[6px]">
              <span className="text-[13px] font-semibold text-[#061426]">
                {t("Additional Company Document", "مستند شركة إضافي")}
              </span>
              <input
                ref={additionalDocRef}
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp"
                className="hidden"
                onChange={(e) =>
                  setAdditionalDocFile(e.target.files?.[0] || null)
                }
              />
              <button
                type="button"
                onClick={() => additionalDocRef.current?.click()}
                className="w-full rounded-[12px] border border-dashed border-[#aabacf] hover:border-[#0062e6] bg-[#f6f9fd]/75 p-4 flex flex-col items-center justify-center text-center gap-1.5 transition-colors cursor-pointer"
              >
                <span className="text-[#0050c4] text-lg">↥</span>
                {additionalDocFile ? (
                  <span className="text-[12.5px] font-bold text-[#0050c4] truncate max-w-full">
                    {additionalDocFile.name}
                  </span>
                ) : (
                  <p className="text-[12.5px] font-medium text-[#061426]">
                    {t("Drag and drop files here, or ", "اسحب الملفات وأفلتها هنا، أو ")}
                    <span className="font-bold text-[#0050c4]">
                      {t("Choose file", "اختر ملفًا")}
                    </span>
                  </p>
                )}
                <p className="text-[11.5px] font-medium text-[#4e5e75]">
                  {t(
                    "PDF or images, maximum 10 MB per file.",
                    "PDF أو صور، بحد أقصى 10 ميجابايت لكل ملف."
                  )}
                </p>
              </button>
            </div>

            <button
              type="button"
              disabled={uploadingDocs}
              onClick={handleUploadSelectedDocuments}
              className="self-start h-[38px] px-4 rounded-[8px] bg-white border border-[#d0d9e6] hover:border-[#061529] disabled:opacity-60 text-[13px] font-bold text-[#061426] flex items-center gap-2 shadow-2xs transition-colors cursor-pointer"
            >
              <span>↥</span>
              <span>
                {uploadingDocs
                  ? t("Uploading…", "جاري الرفع…")
                  : t("Upload selected documents", "رفع المستندات المحددة")}
              </span>
            </button>
          </section>

          {/* Card 2: Verification documents */}
          <section
            className="rounded-[16px] backdrop-blur-[10px] border border-white/95 p-5 sm:p-[22px] shadow-[2px_8px_22px_rgba(10,31,61,0.08)] flex flex-col gap-[12px]"
            style={cardStyle}
          >
            <div>
              <h3 className="text-[16px] font-bold text-[#061426]">
                {t("Verification documents", "مستندات التحقق")}
              </h3>
              <p className="text-[12.5px] font-medium text-[#4e5e75] mt-0.5">
                {t(
                  "Reviewed by our team during approval.",
                  "يراجعها فريقنا أثناء الاعتماد."
                )}
              </p>
            </div>

            <div className="flex flex-col gap-[10px]">
              {verificationDocs.map((d) => (
                <div
                  key={d.id}
                  className="bg-white/85 border border-[#d0d9e6] rounded-[12px] px-[14px] py-[11px] flex items-center gap-[10px]"
                >
                  <img
                    src={providerRfqAsset("icon-doc-file.svg")}
                    alt=""
                    width={18}
                    height={18}
                    className="w-[18px] h-[18px] shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-bold text-[#061426] truncate">
                      {isArabic ? d.titleAr : d.titleEn}
                    </p>
                    <p className="text-[11.5px] font-medium text-[#4e5e75] truncate">
                      <span className="text-[#0050c4]">{d.fileName}</span>{" "}
                      <span>{d.meta}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      showToast(
                        t(
                          `Previewing ${d.fileName}…`,
                          `جارٍ معاينة ${d.fileName}…`
                        )
                      )
                    }
                    className="text-[12.5px] font-bold text-[#0050c4] hover:underline shrink-0 cursor-pointer"
                  >
                    {t("View", "عرض")}
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
