import React, { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { ClientProfile, createAssistedRfq } from "../../../services/rfqService";
import { useLanguage } from "../../../contexts/LanguageContext";
import { useAuth } from "../../../contexts/AuthContext";
import { IncotermsCode, ShipmentMode } from "../../../types/domain";
import { OpsBanner } from "./operationsShared";

interface OperationsCreateRequestFlowProps {
  clients: ClientProfile[];
  initialClientId?: string | null;
  onClose: () => void;
  onCreated: (rfqId: string) => void;
}

type FlowStep = "method" | "registered" | "external" | "form";
type ClientEntryKind = "registered" | "external";

export function OperationsCreateRequestFlow({
  clients,
  initialClientId,
  onClose,
  onCreated,
}: OperationsCreateRequestFlowProps) {
  const { user } = useAuth();
  const { isArabic, t } = useLanguage();

  const initialClient = useMemo(
    () =>
      initialClientId
        ? clients.find((c) => c.id === initialClientId) || null
        : null,
    [clients, initialClientId]
  );

  const isClientLimitReached = (c: ClientProfile) => {
    const limit = c.limit ?? 2;
    const used = c.used ?? 0;
    const enabled = c.limitEnabled !== false;
    return enabled && used >= limit;
  };

  const [step, setStep] = useState<FlowStep>(() => {
    if (initialClient) {
      return isClientLimitReached(initialClient) ? "registered" : "form";
    }
    return "method";
  });
  const [entryKind, setEntryKind] = useState<ClientEntryKind>("registered");

  // Registered client state
  const [clientSearch, setClientSearch] = useState(
    initialClient ? initialClient.company : ""
  );
  const [selectedClient, setSelectedClient] = useState<ClientProfile | null>(
    initialClient
  );
  const [limitWarnedClient, setLimitWarnedClient] =
    useState<ClientProfile | null>(
      initialClient && isClientLimitReached(initialClient)
        ? initialClient
        : null
    );

  // External client state
  const [extCompany, setExtCompany] = useState("");
  const [extContact, setExtContact] = useState("");
  const [extJobTitle, setExtJobTitle] = useState("");
  const [extEmail, setExtEmail] = useState("");

  // Assisted RFQ form state
  const [mode, setMode] = useState<ShipmentMode>("sea");
  const [shipmentType, setShipmentType] = useState<string>("FCL");
  const [containerType, setContainerType] = useState<string>("40HC");
  const [operation, setOperation] = useState<"import" | "export">("import");
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");
  const [incoterm, setIncoterm] = useState<IncotermsCode>("FOB");
  const [cargo, setCargo] = useState("");
  const [weightKg, setWeightKg] = useState("12000");
  const [cargoReadyDate, setCargoReadyDate] = useState(() =>
    new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
  );
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const approvedClients = useMemo(
    () => clients.filter((c) => c.status === "approved"),
    [clients]
  );

  const filteredClients = useMemo(() => {
    const q = clientSearch.trim().toLowerCase();
    if (!q) return approvedClients;
    return approvedClients.filter(
      (c) =>
        c.company.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q)
    );
  }, [approvedClients, clientSearch]);

  const handleModeChange = (nextMode: ShipmentMode) => {
    setMode(nextMode);
    if (nextMode === "sea") setShipmentType("FCL");
    else if (nextMode === "air") setShipmentType("Air");
    else setShipmentType("FTL");
  };

  const canContinueExternal =
    extCompany.trim().length > 0 &&
    extContact.trim().length > 0 &&
    extEmail.trim().includes("@");

  const handleSubmitRfq = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!origin.trim() || !destination.trim() || !cargo.trim()) {
      setErrorMsg(
        t(
          "Please fill in origin, destination, and cargo description.",
          "يرجى إدخال ميناء/مدينة المغادرة والوصول ووصف البضاعة."
        )
      );
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const parsedWeight = Number(weightKg) || 0;
      const clientId =
        entryKind === "registered" && selectedClient
          ? selectedClient.id
          : `ext-${Date.now()}`;
      const clientCompany =
        entryKind === "registered" && selectedClient
          ? selectedClient.company
          : extCompany.trim();
      const clientName =
        entryKind === "registered" && selectedClient
          ? selectedClient.name
          : extContact.trim();

      const payload: Record<string, unknown> = {
        client: clientId,
        clientCompany,
        clientName,
        mode,
        shipmentType,
        containerType:
          mode === "sea" && shipmentType === "FCL" ? containerType : undefined,
        operation,
        origin: origin.trim(),
        destination: destination.trim(),
        route: `${origin.trim()} ➔ ${destination.trim()}`,
        incoterms: incoterm,
        cargo: cargo.trim(),
        weightKg: parsedWeight,
        weight: parsedWeight
          ? `${parsedWeight.toLocaleString("en-US")} kg`
          : undefined,
        cargoReadyDate,
        clientNotes: notes.trim(),
        createdByRole: "operations",
        createdByStaff: true,
        createdByName: user?.displayName || "Operations",
        ...(entryKind === "external"
          ? {
              externalClient: {
                companyName: extCompany.trim(),
                contactPerson: extContact.trim(),
                jobTitle: extJobTitle.trim() || undefined,
                email: extEmail.trim(),
              },
            }
          : {}),
      };

      const newId = await createAssistedRfq(
        payload as Parameters<typeof createAssistedRfq>[0]
      );
      onCreated(newId);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : t("Failed to create request.", "تعذر إنشاء الطلب.")
      );
    } finally {
      setSubmitting(false);
    }
  };

  const modalContent = (
    <div
      dir={isArabic ? "rtl" : "ltr"}
      className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-[#061529]/60 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      {/* STEP 1: Request Entry Method Dialog (Figma 413:816) */}
      {step === "method" && (
        <div className="w-full max-w-[600px] bg-white rounded-[18px] p-6 shadow-[0px_24px_64px_0px_#0615293d] space-y-4">
          <div className="space-y-1">
            <h2 className="text-[16px] font-bold leading-[24px] text-[#061426]">
              {t("Create request", "إنشاء طلب")}
            </h2>
            <p className="text-[13px] font-medium leading-[18px] text-[#182436]">
              {t("Who is this request for?", "لمن هذا الطلب؟")}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => setEntryKind("registered")}
              className={`text-start p-4 rounded-[14px] transition-all cursor-pointer flex flex-col gap-2 ${
                entryKind === "registered"
                  ? "bg-[#eef6ff] border-2 border-[#3f9beb]"
                  : "bg-white border-[1.5px] border-[#d0d9e6] hover:border-[#8fa3bd]"
              }`}
            >
              <div className="flex items-center justify-between gap-2 w-full">
                <span className="text-[14px] font-bold leading-[22px] text-[#061426]">
                  {t("Registered Client", "عميل مسجل")}
                </span>
                {entryKind === "registered" && (
                  <span className="w-5 h-5 rounded-full bg-[#061529] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                    ✓
                  </span>
                )}
              </div>
              <p className="text-[12px] font-medium leading-[18px] text-[#4e5e75]">
                {t(
                  "Select an approved client company. Their monthly limit applies.",
                  "اختر شركة عميل معتمدة. يطبق الحد الشهري للطلبات."
                )}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setEntryKind("external")}
              className={`text-start p-4 rounded-[14px] transition-all cursor-pointer flex flex-col gap-2 ${
                entryKind === "external"
                  ? "bg-[#eef6ff] border-2 border-[#3f9beb]"
                  : "bg-white border-[1.5px] border-[#d0d9e6] hover:border-[#8fa3bd]"
              }`}
            >
              <div className="flex items-center justify-between gap-2 w-full">
                <span className="text-[14px] font-bold leading-[22px] text-[#061426]">
                  {t("External / Unregistered Client", "عميل خارجي / غير مسجل")}
                </span>
                {entryKind === "external" && (
                  <span className="w-5 h-5 rounded-full bg-[#061529] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                    ✓
                  </span>
                )}
              </div>
              <p className="text-[12px] font-medium leading-[18px] text-[#4e5e75]">
                {t(
                  "Create ownership context only. No account or login is created.",
                  "إنشاء سياق ملكية للطلب فقط. لا يتم إنشاء حساب أو بيانات دخول."
                )}
              </p>
            </button>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="h-[40px] px-5 rounded-[8px] bg-white border-[1.5px] border-[#061529] text-[14px] font-bold text-[#061426] hover:bg-[#f2f5fa] cursor-pointer"
            >
              {t("Cancel", "إلغاء")}
            </button>
            <button
              type="button"
              onClick={() =>
                setStep(entryKind === "registered" ? "registered" : "external")
              }
              className="h-[40px] px-6 rounded-[8px] bg-[#f1a037] hover:bg-[#e08f26] text-[#061529] text-[14px] font-bold cursor-pointer"
            >
              {t("Continue", "متابعة")}
            </button>
          </div>
        </div>
      )}

      {/* STEP 2A: Registered Client Selection + Limit Check (Figma 413:1086) */}
      {step === "registered" && (
        <div className="w-full max-w-[600px] bg-white rounded-[18px] p-6 shadow-[0px_24px_64px_0px_#0615293d] space-y-4">
          <div className="space-y-1">
            <h2 className="text-[16px] font-bold leading-[24px] text-[#061426]">
              {t("Select client", "اختر العميل")}
            </h2>
            <p className="text-[13px] font-medium leading-[18px] text-[#182436]">
              {t(
                "Choose the registered client this request is for.",
                "اختر العميل المسجل المرتبط بهذا الطلب."
              )}
            </p>
          </div>

          <div className="space-y-2">
            <label className="block text-[13px] font-semibold leading-[18px] text-[#061426]">
              {t("Client company", "شركة العميل")}
            </label>
            <input
              type="text"
              value={clientSearch}
              onChange={(e) => setClientSearch(e.target.value)}
              placeholder={t("Search client company…", "ابحث عن شركة العميل…")}
              className="w-full h-[40px] px-4 rounded-[8px] bg-white border-[1.5px] border-[#aabacf] text-[14px] font-bold text-[#061426] focus:outline-none focus:border-[#0062e6]"
            />
          </div>

          <div className="max-h-[200px] overflow-y-auto divide-y divide-[#eef2f7] border border-[#d0d9e6] rounded-[8px]">
            {filteredClients.length === 0 ? (
              <p className="p-4 text-[13px] text-[#4e5e75] text-center">
                {t("No approved clients match your search.", "لا يوجد عملاء معتمدون مطابقون.")}
              </p>
            ) : (
              filteredClients.map((c) => {
                const limit = c.limit ?? 2;
                const used = c.used ?? 0;
                const reached = isClientLimitReached(c);
                const isSelected = selectedClient?.id === c.id && !reached;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      if (reached) {
                        setLimitWarnedClient(c);
                        setSelectedClient(null);
                      } else {
                        setLimitWarnedClient(null);
                        setSelectedClient(c);
                      }
                    }}
                    className={`w-full text-start px-3 py-2.5 flex items-center justify-between gap-2 text-[13px] transition-colors cursor-pointer ${
                      reached
                        ? "bg-[#f8fafc] text-[#64748b]"
                        : isSelected
                        ? "bg-[#eef6ff] text-[#0050c4] font-bold"
                        : "hover:bg-[#f2f5fa] text-[#061426]"
                    }`}
                  >
                    <span className="truncate">
                      {c.company} ·{" "}
                      {reached
                        ? t("Monthly request limit reached", "تم الوصول للحد الشهري")
                        : t(`${used} of ${limit} used`, `تم استخدام ${used} من ${limit}`)}
                    </span>
                    {isSelected && <span className="text-[#0062e6]">✓</span>}
                  </button>
                );
              })
            )}
          </div>

          {limitWarnedClient && (
            <OpsBanner
              tone="warning"
              title={t(
                "Monthly request limit reached",
                "تم الوصول للحد الشهري للطلبات"
              )}
              message={t(
                `${limitWarnedClient.company} has used ${
                  limitWarnedClient.used ?? 2
                } of ${
                  limitWarnedClient.limit ?? 2
                } non-converted requests this month. Ask Admin to override the allowance, or choose another client.`,
                `استهلكت شركة ${limitWarnedClient.company} ${
                  limitWarnedClient.used ?? 2
                } من ${
                  limitWarnedClient.limit ?? 2
                } طلبات غير محوّلة هذا الشهر. اطلب من الإدارة تعديل الحد المسموح أو اختر عميلاً آخر.`
              )}
            />
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setStep("method")}
              className="h-[40px] px-5 rounded-[8px] bg-white border-[1.5px] border-[#061529] text-[14px] font-bold text-[#061426] hover:bg-[#f2f5fa] cursor-pointer"
            >
              {t("Back", "رجوع")}
            </button>
            <button
              type="button"
              disabled={!selectedClient}
              onClick={() => setStep("form")}
              className="h-[40px] px-6 rounded-[8px] bg-[#f1a037] hover:bg-[#e08f26] disabled:opacity-45 disabled:cursor-not-allowed text-[#061529] text-[14px] font-bold cursor-pointer"
            >
              {t("Continue to request", "المتابعة للطلب")}
            </button>
          </div>
        </div>
      )}

      {/* STEP 2B: External Client Dialog (Figma 413:1374) */}
      {step === "external" && (
        <div className="w-full max-w-[600px] bg-white rounded-[18px] p-6 shadow-[0px_24px_64px_0px_#0615293d] space-y-4">
          <div className="space-y-1">
            <h2 className="text-[16px] font-bold leading-[24px] text-[#061426]">
              {t(
                "Create Request for External Client",
                "إنشاء طلب لعميل خارجي"
              )}
            </h2>
            <p className="text-[13px] font-medium leading-[18px] text-[#182436]">
              {t(
                "This creates request ownership context only. It does not register an account or create login credentials.",
                "ينشئ هذا الإجراء سياق ملكية للطلب فقط دون تسجيل حساب أو إنشاء بيانات دخول."
              )}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-[13px] font-semibold text-[#061426]">
                {t("Company Name", "اسم الشركة")} *
              </label>
              <input
                type="text"
                value={extCompany}
                onChange={(e) => setExtCompany(e.target.value)}
                placeholder={t("e.g. Gulf Retail Co.", "مثال: شركة الخليج للتجزئة")}
                className="w-full h-[40px] px-3.5 rounded-[8px] border-[1.5px] border-[#aabacf] text-[14px] text-[#061426] focus:outline-none focus:border-[#0062e6]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-[13px] font-semibold text-[#061426]">
                {t("Contact Person", "الشخص المسؤول")} *
              </label>
              <input
                type="text"
                value={extContact}
                onChange={(e) => setExtContact(e.target.value)}
                placeholder={t("e.g. Yousef Hamdan", "مثال: يوسف حمدان")}
                className="w-full h-[40px] px-3.5 rounded-[8px] border-[1.5px] border-[#aabacf] text-[14px] text-[#061426] focus:outline-none focus:border-[#0062e6]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-[13px] font-semibold text-[#061426]">
                {t("Job Title", "المسمى الوظيفي")}{" "}
                <span className="text-[12px] font-normal text-[#4e5e75]">
                  ({t("Optional", "اختياري")})
                </span>
              </label>
              <input
                type="text"
                value={extJobTitle}
                onChange={(e) => setExtJobTitle(e.target.value)}
                placeholder={t("e.g. Logistics Lead", "مثال: مسؤول اللوجستيات")}
                className="w-full h-[40px] px-3.5 rounded-[8px] border-[1.5px] border-[#aabacf] text-[14px] text-[#061426] focus:outline-none focus:border-[#0062e6]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-[13px] font-semibold text-[#061426]">
                {t("Email", "البريد الإلكتروني")} *
              </label>
              <input
                type="email"
                dir="ltr"
                value={extEmail}
                onChange={(e) => setExtEmail(e.target.value)}
                placeholder="name@company.com"
                className="w-full h-[40px] px-3.5 rounded-[8px] border-[1.5px] border-[#aabacf] text-[14px] text-[#061426] focus:outline-none focus:border-[#0062e6]"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="h-[40px] px-5 rounded-[8px] bg-white border-[1.5px] border-[#061529] text-[14px] font-bold text-[#061426] hover:bg-[#f2f5fa] cursor-pointer"
            >
              {t("Cancel", "إلغاء")}
            </button>
            <button
              type="button"
              disabled={!canContinueExternal}
              onClick={() => setStep("form")}
              className="h-[40px] px-6 rounded-[8px] bg-[#f1a037] hover:bg-[#e08f26] disabled:opacity-45 disabled:cursor-not-allowed text-[#061529] text-[14px] font-bold cursor-pointer"
            >
              {t("Continue to request", "المتابعة للطلب")}
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: Assisted RFQ Shipment Details Form */}
      {step === "form" && (
        <form
          onSubmit={handleSubmitRfq}
          className="w-full max-w-[680px] max-h-[90vh] overflow-y-auto bg-white rounded-[18px] p-6 shadow-[0px_24px_64px_0px_#0615293d] space-y-5"
        >
          <div className="flex items-start justify-between gap-4 border-b border-[#e2e8f0] pb-3">
            <div>
              <h2 className="text-[16px] font-bold leading-[24px] text-[#061426]">
                {t("Create assisted freight request", "إنشاء طلب شحن بمساعدة العمليات")}
              </h2>
              <p className="text-[13px] font-medium text-[#4e5e75] mt-0.5">
                {entryKind === "registered" && selectedClient
                  ? `${selectedClient.company} · ${selectedClient.name}`
                  : `${extCompany} (${t("External client", "عميل خارجي")}) · ${extContact}`}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="text-[#4e5e75] hover:text-[#061426] text-[18px] font-bold px-2 cursor-pointer"
              aria-label={t("Close", "إغلاق")}
            >
              ×
            </button>
          </div>

          {errorMsg && (
            <OpsBanner
              tone="warning"
              title={t("Check required fields", "يرجى مراجعة الحقول المطلوبة")}
              message={errorMsg}
            />
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="block text-[12px] font-semibold text-[#182436]">
                {t("Mode", "وسيلة الشحن")}
              </label>
              <select
                value={mode}
                onChange={(e) => handleModeChange(e.target.value as ShipmentMode)}
                className="w-full h-[40px] px-3 rounded-[8px] border-[1.5px] border-[#aabacf] text-[14px] text-[#061426] bg-white"
              >
                <option value="sea">{t("Sea", "بحري")}</option>
                <option value="air">{t("Air", "جوي")}</option>
                <option value="road">{t("Road", "بري")}</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[12px] font-semibold text-[#182436]">
                {t("Shipment type", "نوع الشحنة")}
              </label>
              <select
                value={shipmentType}
                onChange={(e) => setShipmentType(e.target.value)}
                className="w-full h-[40px] px-3 rounded-[8px] border-[1.5px] border-[#aabacf] text-[14px] text-[#061426] bg-white"
              >
                {mode === "sea" && (
                  <>
                    <option value="FCL">FCL</option>
                    <option value="LCL">LCL</option>
                  </>
                )}
                {mode === "air" && <option value="Air">{t("Air Freight", "شحن جوي")}</option>}
                {mode === "road" && (
                  <>
                    <option value="FTL">FTL</option>
                    <option value="LTL">LTL</option>
                  </>
                )}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[12px] font-semibold text-[#182436]">
                {t("Operation", "نوع العملية")}
              </label>
              <select
                value={operation}
                onChange={(e) =>
                  setOperation(e.target.value as "import" | "export")
                }
                className="w-full h-[40px] px-3 rounded-[8px] border-[1.5px] border-[#aabacf] text-[14px] text-[#061426] bg-white"
              >
                <option value="import">{t("Import", "استيراد")}</option>
                <option value="export">{t("Export", "تصدير")}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-[12px] font-semibold text-[#182436]">
                {t("Origin port / city", "ميناء / مدينة المغادرة")} *
              </label>
              <input
                type="text"
                required
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
                placeholder={t("e.g. Shanghai Port", "مثال: ميناء شنغهاي")}
                className="w-full h-[40px] px-3 rounded-[8px] border-[1.5px] border-[#aabacf] text-[14px] text-[#061426]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-[12px] font-semibold text-[#182436]">
                {t("Destination port / city", "ميناء / مدينة الوصول")} *
              </label>
              <input
                type="text"
                required
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder={t("e.g. Alexandria Port", "مثال: ميناء الإسكندرية")}
                className="w-full h-[40px] px-3 rounded-[8px] border-[1.5px] border-[#aabacf] text-[14px] text-[#061426]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="block text-[12px] font-semibold text-[#182436]">
                {t("Incoterm", "شرط التسليم")}
              </label>
              <select
                value={incoterm}
                onChange={(e) => setIncoterm(e.target.value as IncotermsCode)}
                className="w-full h-[40px] px-3 rounded-[8px] border-[1.5px] border-[#aabacf] text-[14px] text-[#061426] bg-white"
              >
                {["EXW", "FCA", "FOB", "CFR", "CIF", "CPT", "CIP", "DAP", "DDP"].map(
                  (code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  )
                )}
              </select>
            </div>

            {mode === "sea" && shipmentType === "FCL" ? (
              <div className="space-y-1.5">
                <label className="block text-[12px] font-semibold text-[#182436]">
                  {t("Container", "الحاوية")}
                </label>
                <select
                  value={containerType}
                  onChange={(e) => setContainerType(e.target.value)}
                  className="w-full h-[40px] px-3 rounded-[8px] border-[1.5px] border-[#aabacf] text-[14px] text-[#061426] bg-white"
                >
                  <option value="20GP">20' GP</option>
                  <option value="40GP">40' GP</option>
                  <option value="40HC">40' HC</option>
                  <option value="40RF">40' Reefer</option>
                </select>
              </div>
            ) : (
              <div className="space-y-1.5">
                <label className="block text-[12px] font-semibold text-[#182436]">
                  {t("Weight (kg)", "الوزن (كجم)")}
                </label>
                <input
                  type="number"
                  min={1}
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  className="w-full h-[40px] px-3 rounded-[8px] border-[1.5px] border-[#aabacf] text-[14px] text-[#061426]"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-[12px] font-semibold text-[#182436]">
                {t("Cargo ready date", "تاريخ جاهزية البضاعة")}
              </label>
              <input
                type="date"
                value={cargoReadyDate}
                onChange={(e) => setCargoReadyDate(e.target.value)}
                className="w-full h-[40px] px-3 rounded-[8px] border-[1.5px] border-[#aabacf] text-[14px] text-[#061426]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-[12px] font-semibold text-[#182436]">
                {t("Cargo description", "وصف البضاعة")} *
              </label>
              <input
                type="text"
                required
                value={cargo}
                onChange={(e) => setCargo(e.target.value)}
                placeholder={t("e.g. Furniture components", "مثال: مكونات أثاث")}
                className="w-full h-[40px] px-3 rounded-[8px] border-[1.5px] border-[#aabacf] text-[14px] text-[#061426]"
              />
            </div>
            {mode === "sea" && shipmentType === "FCL" && (
              <div className="space-y-1.5">
                <label className="block text-[12px] font-semibold text-[#182436]">
                  {t("Weight (kg)", "الوزن (كجم)")}
                </label>
                <input
                  type="number"
                  min={1}
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  className="w-full h-[40px] px-3 rounded-[8px] border-[1.5px] border-[#aabacf] text-[14px] text-[#061426]"
                />
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="block text-[12px] font-semibold text-[#182436]">
              {t("Operational notes", "ملاحظات تشغيلية")}
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t(
                "Optional instructions or client context…",
                "تعليمات إضافية أو سياق الطلب…"
              )}
              className="w-full p-3 rounded-[8px] border-[1.5px] border-[#aabacf] text-[14px] text-[#061426]"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#e2e8f0]">
            <button
              type="button"
              onClick={() =>
                setStep(entryKind === "registered" ? "registered" : "external")
              }
              disabled={submitting}
              className="h-[40px] px-5 rounded-[8px] bg-white border-[1.5px] border-[#061529] text-[14px] font-bold text-[#061426] hover:bg-[#f2f5fa] cursor-pointer"
            >
              {t("Back", "رجوع")}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-[44px] px-6 rounded-[8px] bg-[#f1a037] hover:bg-[#e08f26] disabled:opacity-60 text-[#061529] text-[14px] font-bold cursor-pointer"
            >
              {submitting
                ? t("Submitting…", "جارٍ الإرسال…")
                : t("Submit request", "إرسال الطلب")}
            </button>
          </div>
        </form>
      )}
    </div>
  );

  return createPortal(modalContent, document.body);
}
