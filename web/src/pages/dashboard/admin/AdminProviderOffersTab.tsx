import React, { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ProactiveOfferRecord, RfqRecord } from "../../../types/domain";
import { ClientProfile, ProviderProfile } from "../../../services/rfqService";
import { useLanguage } from "../../../contexts/LanguageContext";
import { AdminSubHeaderBar } from "../../../components/layout/AdminGlassShell";
import { IconClose, IconFileText, IconSearch } from "../../../components/ui/Icons";
import { PaginationBar } from "../../../components/ui/PaginationBar";
import { usePagination } from "../../../hooks/usePagination";

interface AdminProviderOffersTabProps {
  offers: ProactiveOfferRecord[];
  clients: ClientProfile[];
  providers: ProviderProfile[];
  rfqs: RfqRecord[];
  onReviewOffer: (
    offerId: string,
    decision: "approved" | "changes_requested" | "rejected",
    note?: string
  ) => Promise<void>;
  onDistributeOffer: (
    offer: ProactiveOfferRecord,
    recipients: Array<{
      clientId: string;
      clientCompany: string;
      clientType?: string;
      source: "suggested" | "manual";
    }>
  ) => Promise<void>;
}

export function AdminProviderOffersTab({
  offers,
  clients,
  providers,
  rfqs,
  onReviewOffer,
  onDistributeOffer,
}: AdminProviderOffersTabProps) {
  const [, setSearchParams] = useSearchParams();
  const { lang, t } = useLanguage();

  const [viewMode, setViewMode] = useState<"queue" | "pricelists">("queue");
  const [selectedOfferId, setSelectedOfferId] = useState<string | null>(null);

  // Queue filters
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [modeFilter, setModeFilter] = useState<string>("all");

  // Price list explorer filters
  const [plOrigin, setPlOrigin] = useState("all");
  const [plDest, setPlDest] = useState("all");
  const [plMode, setPlMode] = useState("all");
  const [plUnit, setPlUnit] = useState("all");
  const [plCurrency, setPlCurrency] = useState("all");
  const [plProvider, setPlProvider] = useState("all");

  // Review checklist & dialogs
  const [checklist, setChecklist] = useState([true, true, true, false]);
  const [showChangesDialog, setShowChangesDialog] = useState(false);
  const [changesNote, setChangesNote] = useState("");
  const [busy, setBusy] = useState(false);

  // Client matching state
  const [clientSearch, setClientSearch] = useState("");
  const [selectedClientIds, setSelectedClientIds] = useState<string[]>([]);
  const [manualClientIds, setManualClientIds] = useState<string[]>([]);
  const [showAddClientDialog, setShowAddClientDialog] = useState(false);
  const [showSendConfirmDialog, setShowSendConfirmDialog] = useState(false);

  const selectedOffer = useMemo(
    () => offers.find((o) => o.id === selectedOfferId) || null,
    [offers, selectedOfferId]
  );

  const nonPriceListOffers = useMemo(
    () => offers.filter((o) => o.offerType !== "price_list"),
    [offers]
  );

  const priceListOffers = useMemo(
    () => offers.filter((o) => o.offerType === "price_list"),
    [offers]
  );

  const filteredQueueOffers = useMemo(() => {
    return nonPriceListOffers.filter((o) => {
      if (typeFilter !== "all" && o.offerType !== typeFilter) return false;
      if (statusFilter !== "all" && o.status !== statusFilter) return false;
      if (modeFilter !== "all" && o.mode !== modeFilter) return false;
      return true;
    });
  }, [nonPriceListOffers, typeFilter, statusFilter, modeFilter]);

  const awaitingCount = useMemo(
    () =>
      nonPriceListOffers.filter((o) => o.status === "pending_admin_review")
        .length,
    [nonPriceListOffers]
  );

  const offerTypeLabel = (type: ProactiveOfferRecord["offerType"]) => {
    if (type === "space_on_hand") return t("Space on Hand", "مساحة متاحة");
    if (type === "cancelled_booking")
      return t("Cancelled Booking", "حجز ملغي");
    if (type === "price_list") return t("Price list", "قائمة أسعار");
    return t("Spot Rate", "سعر فوري");
  };

  const renderStatusPill = (status: ProactiveOfferRecord["status"]) => {
    if (status === "pending_admin_review") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#fef3c7] text-[#92400e]">
          <span className="w-1.5 h-1.5 rounded-[2px] bg-[#d97706]" />
          {t("AWAITING REVIEW", "بانتظار المراجعة")}
        </span>
      );
    }
    if (status === "changes_requested") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#e8f0fe] text-[#1d4ed8]">
          <span className="w-1.5 h-1.5 rounded-[2px] bg-[#2563eb]" />
          {t("CHANGES REQUESTED", "مطلوب تعديلات")}
        </span>
      );
    }
    if (status === "approved") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#e8f0fe] text-[#1d4ed8]">
          <span className="w-1.5 h-1.5 rounded-[2px] bg-[#2563eb]" />
          {t("APPROVED · MATCHING", "معتمد · جاري التوزيع")}
        </span>
      );
    }
    if (status === "published") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#e6f7ee] text-[#15803d]">
          <span className="w-1.5 h-1.5 rounded-[2px] bg-[#16a34a]" />
          {t("DISTRIBUTED", "تم التوزيع")}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#fde8e8] text-[#b91c1c]">
        <span className="w-1.5 h-1.5 rounded-[2px] bg-[#dc2626]" />
        {status === "withdrawn"
          ? t("WITHDRAWN", "مسحوب")
          : t("REJECTED", "مرفوض")}
      </span>
    );
  };

  const formatRatesSummary = (o: ProactiveOfferRecord) => {
    if (!o.rateLines || o.rateLines.length === 0) return "—";
    return o.rateLines
      .map((rl) => `${rl.equipment}: ${rl.currency} ${rl.rate}`)
      .join(" · ");
  };

  const firstPriceDisplay = (o: ProactiveOfferRecord) => {
    const rl = o.rateLines?.[0];
    if (!rl) return "—";
    return `${rl.currency} ${rl.rate}`;
  };

  const formatDate = (iso?: string) => {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  // Compute suggested clients for an approved offer (based on historical RFQ lanes & modes)
  const suggestedMatches = useMemo(() => {
    if (!selectedOffer) return [];
    const approvedClients = clients.filter((c) => c.status === "approved");
    return approvedClients.map((c) => {
      const cRfqs = rfqs.filter(
        (r) => r.client === c.id || r.clientCompany === c.company
      );
      const modeMatches = cRfqs.some((r) => r.mode === selectedOffer.mode);
      const countryMatches = cRfqs.some(
        (r) =>
          (selectedOffer.originCountry &&
            (r.origin || "")
              .toLowerCase()
              .includes(selectedOffer.originCountry.toLowerCase())) ||
          (selectedOffer.destinationCountry &&
            (r.destination || "")
              .toLowerCase()
              .includes(selectedOffer.destinationCountry.toLowerCase()))
      );
      const isManual = manualClientIds.includes(c.id);
      const isSuggested = !isManual && (modeMatches || countryMatches || cRfqs.length > 0);
      const prefModes = Array.from(new Set(cRfqs.map((r) => r.mode)));

      return {
        client: c,
        source: (isManual ? "manual" : "suggested") as "suggested" | "manual",
        isSuggested,
        whyTitle: isManual
          ? t("Added manually by Admin", "أضيف يدوياً بواسطة الإدارة")
          : countryMatches && modeMatches
          ? t(
              `Active on ${selectedOffer.originCountry || "this lane"}`,
              `نشط على هذا المسار`
            )
          : modeMatches
          ? t(
              `Ships by ${selectedOffer.mode.toUpperCase()}`,
              `يشحن عبر ${selectedOffer.mode.toUpperCase()}`
            )
          : t("Active Spider client", "عميل نشط على سبايدر"),
        whySub: isManual
          ? t("Added by admin", "مضاف بواسطة الإدارة")
          : countryMatches
          ? t("Direction, country and mode match", "تطابق في الاتجاه والدولة والوسيلة")
          : t("Mode match", "تطابق في وسيلة الشحن"),
        preferredModes:
          prefModes.length > 0
            ? prefModes
                .map((m) => m.charAt(0).toUpperCase() + m.slice(1))
                .join(" · ")
            : "—",
      };
    });
  }, [selectedOffer, clients, rfqs, manualClientIds, t]);

  // Price List Rates Explorer flattened rows (Figma 1713:26180)
  const flattenedPriceListRates = useMemo(() => {
    const rows: Array<{
      id: string;
      offer: ProactiveOfferRecord;
      unit: string;
      currency: string;
      priceNum: number;
      priceStr: string;
    }> = [];
    priceListOffers.forEach((o) => {
      (o.rateLines || []).forEach((rl, idx) => {
        const num = Number(String(rl.rate || "0").replace(/[^0-9.]/g, "")) || 0;
        rows.push({
          id: `${o.id}-${idx}`,
          offer: o,
          unit: rl.equipment || "40' HC",
          currency: rl.currency || "USD",
          priceNum: num,
          priceStr: `${rl.currency || "USD"} ${num.toLocaleString()}`,
        });
      });
    });

    return rows
      .filter((row) => {
        if (
          plOrigin !== "all" &&
          (row.offer.originCountry || row.offer.portOfLoading) !== plOrigin
        )
          return false;
        if (
          plDest !== "all" &&
          (row.offer.destinationCountry || row.offer.portOfDischarge) !== plDest
        )
          return false;
        if (plMode !== "all" && row.offer.mode !== plMode) return false;
        if (plUnit !== "all" && row.unit !== plUnit) return false;
        if (plCurrency !== "all" && row.currency !== plCurrency) return false;
        if (plProvider !== "all" && row.offer.providerCompany !== plProvider)
          return false;
        return true;
      })
      .sort((a, b) =>
        a.currency === b.currency
          ? a.priceNum - b.priceNum
          : a.currency.localeCompare(b.currency)
      );
  }, [priceListOffers, plOrigin, plDest, plMode, plUnit, plCurrency, plProvider]);

  const queuePagination = usePagination(filteredQueueOffers, {
    initialPageSize: 12,
    resetKey: `${typeFilter}|${statusFilter}|${modeFilter}`,
  });

  const priceListPagination = usePagination(flattenedPriceListRates, {
    initialPageSize: 15,
    resetKey: `${plOrigin}|${plDest}|${plMode}|${plUnit}|${plCurrency}|${plProvider}`,
  });

  // ── DETAIL VIEW: Review / Client Matching / Distributed Responses ─────────
  if (selectedOffer) {
    const prov = providers.find(
      (p) =>
        p.id === selectedOffer.providerId ||
        p.company === selectedOffer.providerCompany
    );
    const routeStr = `${
      selectedOffer.portOfLoading || selectedOffer.originCountry || "Origin"
    } → ${
      selectedOffer.portOfDischarge ||
      selectedOffer.destinationCountry ||
      "Destination"
    }`;

    // 1. DISTRIBUTED · RESPONSES VIEW (Figma 1712:27004)
    if (selectedOffer.status === "published") {
      const recipients = selectedOffer.recipients || [];
      return (
        <div className="w-full">
          <AdminSubHeaderBar
            breadcrumbs={[
              {
                label: t("Command center", "مركز القيادة"),
                onClick: () => setSearchParams({ tab: "dashboard" }),
              },
              {
                label: t("Provider offers", "عروض المزودين"),
                onClick: () => setSelectedOfferId(null),
              },
              { label: selectedOffer.offerCode },
            ]}
          />

          <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6 space-y-5">
            <div>
              <h1 className="text-[26px] sm:text-[30px] font-extrabold text-[#061426] tracking-tight">
                {selectedOffer.offerCode} ·{" "}
                {t("Client matching", "مطابقة العملاء")}
              </h1>
              <p className="text-[13px] text-[#64748b] mt-1">
                {offerTypeLabel(selectedOffer.offerType)} · {routeStr} ·{" "}
                {selectedOffer.mode.toUpperCase()}
              </p>
              <div className="flex flex-wrap items-center gap-2 mt-3">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#e6f7ee] text-[#15803d]">
                  <span className="w-1.5 h-1.5 rounded-[2px] bg-[#16a34a]" />
                  {t(
                    `DISTRIBUTED · ${recipients.length} CLIENTS`,
                    `تم التوزيع · ${recipients.length} عملاء`
                  )}
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#eef2f7] text-[#475569]">
                  <span className="w-1.5 h-1.5 rounded-[2px] bg-[#64748b]" />
                  {t("PROVIDER-INITIATED", "مبادرة من المزود")}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-8 rounded-[16px] bg-white/95 border border-white shadow-[0_4px_20px_rgba(6,20,38,0.05)] p-6 space-y-4">
                <div>
                  <h2 className="text-[15px] font-extrabold text-[#061426]">
                    {t("Recipients", "المستلمون")} · {recipients.length}
                  </h2>
                  <p className="text-[12px] text-[#64748b] mt-0.5">
                    {t(
                      "Responses come back to this workspace in real time.",
                      "تظهر ردود العملاء هنا في نفس اللحظة."
                    )}
                  </p>
                </div>

                <div className="rounded-[12px] border border-[#e5ecf5] overflow-hidden">
                  <table className="w-full text-start border-collapse text-[12.5px]">
                    <thead>
                      <tr className="border-b border-[#e5ecf5] text-[11px] font-bold text-[#64748b] bg-[#f8fafc]/70">
                        <th className="py-3 px-4 text-start">
                          {t("Client", "العميل")}
                        </th>
                        <th className="py-3 px-4 text-start">
                          {t("Source", "المصدر")}
                        </th>
                        <th className="py-3 px-4 text-start">
                          {t("Response", "الرد")}
                        </th>
                        <th className="py-3 px-4 text-end">
                          {t("Last update", "آخر تحديث")}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#eef2f7]">
                      {recipients.map((rec) => (
                        <tr key={rec.clientId}>
                          <td className="py-3.5 px-4">
                            <div className="font-bold text-[#061426]">
                              {rec.clientCompany}
                            </div>
                            <div className="text-[11px] text-[#64748b] capitalize">
                              {rec.clientType || t("Business", "شركة")}
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                                rec.source === "manual"
                                  ? "bg-[#e8f0fe] text-[#1d4ed8]"
                                  : "bg-[#e6f7ee] text-[#15803d]"
                              }`}
                            >
                              {rec.source === "manual"
                                ? t("ADDED MANUALLY", "مضاف يدوياً")
                                : t("SUGGESTED", "مقترح")}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                                rec.response === "interested"
                                  ? "bg-[#e6f7ee] text-[#15803d]"
                                  : rec.response === "viewed"
                                  ? "bg-[#e8f0fe] text-[#1d4ed8]"
                                  : "bg-[#eef2f7] text-[#64748b]"
                              }`}
                            >
                              {rec.response === "interested"
                                ? t("INTERESTED", "مهتم")
                                : rec.response === "viewed"
                                ? t("VIEWED", "تمت المشاهدة")
                                : rec.response === "not_relevant"
                                ? t("NOT RELEVANT", "غير مناسب")
                                : t("NO RESPONSE", "لا يوجد رد بعد")}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-end text-[#64748b]">
                            {formatDate(rec.updatedAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="lg:col-span-4 space-y-4">
                <div className="rounded-[16px] bg-white/95 border border-white shadow-2xs p-5 space-y-3 text-[12.5px]">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[15px] font-extrabold text-[#061426]">
                      {t("Offer summary", "ملخص العرض")}
                    </h3>
                    <span className="px-2 py-0.5 rounded-full bg-[#eef2f7] text-[#475569] text-[10px] font-bold uppercase">
                      {offerTypeLabel(selectedOffer.offerType)}
                    </span>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#64748b]">
                      {t("Route", "المسار")}
                    </div>
                    <div className="font-bold text-[#061426]">{routeStr}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#64748b]">
                      {t("Rates", "الأسعار")}
                    </div>
                    <div className="font-mono font-bold text-[#061426]">
                      {formatRatesSummary(selectedOffer)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#64748b]">
                      {t("Valid until", "صالح حتى")}
                    </div>
                    <div className="font-bold text-[#061426]">
                      {formatDate(selectedOffer.validUntil)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#64748b]">
                      {t("Provider", "المزود")}
                    </div>
                    <div className="font-bold text-[#061426]">
                      {selectedOffer.providerCompany}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      );
    }

    // 2. CLIENT MATCHING VIEW (Figma 1712:25055)
    if (selectedOffer.status === "approved") {
      const visibleMatches = suggestedMatches.filter((m) => {
        const q = clientSearch.trim().toLowerCase();
        if (!q) return true;
        return m.client.company.toLowerCase().includes(q);
      });

      return (
        <div className="w-full">
          <AdminSubHeaderBar
            breadcrumbs={[
              {
                label: t("Command center", "مركز القيادة"),
                onClick: () => setSearchParams({ tab: "dashboard" }),
              },
              {
                label: t("Provider offers", "عروض المزودين"),
                onClick: () => setSelectedOfferId(null),
              },
              { label: selectedOffer.offerCode },
            ]}
          />

          <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6 space-y-5">
            <div>
              <h1 className="text-[26px] sm:text-[30px] font-extrabold text-[#061426] tracking-tight">
                {selectedOffer.offerCode} ·{" "}
                {t("Client matching", "مطابقة العملاء")}
              </h1>
              <p className="text-[13px] text-[#64748b] mt-1">
                {offerTypeLabel(selectedOffer.offerType)} · {routeStr} ·{" "}
                {selectedOffer.mode.toUpperCase()}
              </p>
              <div className="flex flex-wrap items-center gap-2 mt-3">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#e8f0fe] text-[#1d4ed8]">
                  <span className="w-1.5 h-1.5 rounded-[2px] bg-[#2563eb]" />
                  {t(
                    "APPROVED · CHOOSING RECIPIENTS",
                    "معتمد · اختيار المستلمين"
                  )}
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#eef2f7] text-[#475569]">
                  <span className="w-1.5 h-1.5 rounded-[2px] bg-[#64748b]" />
                  {t("PROVIDER-INITIATED", "مبادرة من المزود")}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-8 rounded-[16px] bg-white/95 border border-white shadow-[0_4px_20px_rgba(6,20,38,0.05)] p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-[15px] font-extrabold text-[#061426]">
                      {t("Suggested client matches", "العملاء المقترحون")}
                    </h2>
                    <p className="text-[12px] text-[#64748b] mt-0.5">
                      {t(
                        "Based on shipping preferences: direction, freight mode and countries. Preferences are not restrictions.",
                        "بناءً على تفضيلات الشحن: الاتجاه والوسيلة والدول. التفضيلات ليست قيوداً."
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="relative w-[190px]">
                      <IconSearch className="w-3.5 h-3.5 text-[#64748b] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={clientSearch}
                        onChange={(e) => setClientSearch(e.target.value)}
                        placeholder={t("Search clients", "ابحث عن عميل")}
                        className="w-full h-9 ps-8 pe-3 rounded-[8px] border border-[#dbe3ef] text-[12px]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowAddClientDialog(true)}
                      className="h-9 px-3.5 rounded-[8px] border border-[#061426]/80 bg-white hover:bg-[#f8fafc] text-[12px] font-bold text-[#061426] cursor-pointer"
                    >
                      + {t("Add client", "إضافة عميل")}
                    </button>
                  </div>
                </div>

                <div className="rounded-[12px] border border-[#e5ecf5] overflow-hidden">
                  <table className="w-full text-start border-collapse text-[12.5px]">
                    <thead>
                      <tr className="border-b border-[#e5ecf5] text-[11px] font-bold text-[#64748b] bg-[#f8fafc]/70">
                        <th className="py-3 ps-4 pe-2 w-10"></th>
                        <th className="py-3 px-3 text-start">
                          {t("Client", "العميل")}
                        </th>
                        <th className="py-3 px-3 text-start">
                          {t("Why suggested", "سبب الاقتراح")}
                        </th>
                        <th className="py-3 px-3 text-start">
                          {t("Preferred modes", "الوسائل المفضلة")}
                        </th>
                        <th className="py-3 pe-4 ps-3 text-end">
                          {t("Source", "المصدر")}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#eef2f7]">
                      {visibleMatches.map((m) => {
                        const checked = selectedClientIds.includes(m.client.id);
                        return (
                          <tr
                            key={m.client.id}
                            onClick={() =>
                              setSelectedClientIds((prev) =>
                                prev.includes(m.client.id)
                                  ? prev.filter((x) => x !== m.client.id)
                                  : [...prev, m.client.id]
                              )
                            }
                            className="hover:bg-[#f8fafc] cursor-pointer"
                          >
                            <td className="py-3.5 ps-4 pe-2">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => {}}
                                className="w-4 h-4 accent-[#0062e6]"
                              />
                            </td>
                            <td className="py-3.5 px-3">
                              <div className="font-bold text-[#061426]">
                                {m.client.company}
                              </div>
                              <div className="text-[11px] text-[#64748b] capitalize">
                                {m.client.clientType}
                              </div>
                            </td>
                            <td className="py-3.5 px-3">
                              <div className="font-medium text-[#061426]">
                                {m.whyTitle}
                              </div>
                              <div className="text-[11px] text-[#64748b]">
                                {m.whySub}
                              </div>
                            </td>
                            <td className="py-3.5 px-3 text-[#334155]">
                              {m.preferredModes}
                            </td>
                            <td className="py-3.5 pe-4 ps-3 text-end">
                              <span
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                                  m.source === "manual"
                                    ? "bg-[#e8f0fe] text-[#1d4ed8]"
                                    : "bg-[#e6f7ee] text-[#15803d]"
                                }`}
                              >
                                {m.source === "manual"
                                  ? t("ADDED MANUALLY", "مضاف يدوياً")
                                  : t("SUGGESTED", "مقترح")}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Selection footer bar */}
                <div className="rounded-[12px] bg-[#eef4fb] border border-[#d6e4f7] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-[12.5px] font-bold text-[#0062e6]">
                    {selectedClientIds.length}{" "}
                    {t("clients selected", "عملاء محددون")}
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setSelectedClientIds([])}
                      className="text-[12px] font-bold text-[#0062e6] hover:underline cursor-pointer"
                    >
                      {t("Clear selection", "مسح التحديد")}
                    </button>
                    <button
                      type="button"
                      disabled={selectedClientIds.length === 0}
                      onClick={() => setShowSendConfirmDialog(true)}
                      className="h-9 px-5 rounded-[8px] bg-[#f3a126] hover:bg-[#df9018] disabled:opacity-50 text-[#061426] text-[12.5px] font-bold cursor-pointer"
                    >
                      {t("Review and send", "مراجعة وإرسال")}
                    </button>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-4 space-y-4">
                <div className="rounded-[16px] bg-white/95 border border-white shadow-2xs p-5 space-y-3 text-[12.5px]">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[15px] font-extrabold text-[#061426]">
                      {t("Offer summary", "ملخص العرض")}
                    </h3>
                    <span className="px-2 py-0.5 rounded-full bg-[#eef2f7] text-[#475569] text-[10px] font-bold uppercase">
                      {offerTypeLabel(selectedOffer.offerType)}
                    </span>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#64748b]">
                      {t("Route", "المسار")}
                    </div>
                    <div className="font-bold text-[#061426]">{routeStr}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#64748b]">
                      {t("Rates", "الأسعار")}
                    </div>
                    <div className="font-mono font-bold text-[#061426]">
                      {formatRatesSummary(selectedOffer)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#64748b]">
                      {t("Provider", "المزود")}
                    </div>
                    <div className="font-bold text-[#061426]">
                      {selectedOffer.providerCompany}
                    </div>
                  </div>
                </div>

                <div className="rounded-[16px] bg-white/95 border border-white shadow-2xs p-5 space-y-2.5 text-[12px] text-[#475569]">
                  <h3 className="text-[14px] font-extrabold text-[#061426]">
                    {t("How matching works", "كيف تعمل المطابقة")}
                  </h3>
                  <ul className="list-disc ps-4 space-y-1.5">
                    <li>
                      {t(
                        "Suggestions use the client's shipping direction, freight modes and countries.",
                        "تعتمد الاقتراحات على اتجاه الشحن ووسائل الشحن والدول."
                      )}
                    </li>
                    <li>
                      {t(
                        "Clients without preferences can still be added manually.",
                        "يمكن إضافة العملاء بدون تفضيلات يدوياً."
                      )}
                    </li>
                    <li>
                      {t(
                        "Provider identity is hidden when sent to clients.",
                        "تبقى هوية المزود مخفية عند الإرسال للعملاء."
                      )}
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>

          {/* Add Client Dialog (Figma 1712:25674) */}
          {showAddClientDialog && (
            <div className="fixed inset-0 z-50 bg-[#061426]/50 backdrop-blur-xs flex items-center justify-center p-4">
              <div className="w-full max-w-[460px] rounded-[18px] bg-white shadow-2xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-[16px] font-extrabold text-[#061426]">
                    {t("Add client manually", "إضافة عميل يدوياً")}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowAddClientDialog(false)}
                    className="w-8 h-8 rounded-full hover:bg-[#f1f5f9] flex items-center justify-center cursor-pointer"
                  >
                    <IconClose className="w-4 h-4" />
                  </button>
                </div>
                <div className="max-h-[260px] overflow-y-auto divide-y divide-[#f1f5f9]">
                  {clients.map((c) => {
                    const checked = selectedClientIds.includes(c.id);
                    return (
                      <label
                        key={c.id}
                        className="flex items-center justify-between py-2.5 px-2 hover:bg-[#f8fafc] cursor-pointer"
                      >
                        <div>
                          <div className="text-[13px] font-bold text-[#061426]">
                            {c.company}
                          </div>
                          <div className="text-[11px] text-[#64748b]">
                            {c.email}
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            if (!checked) {
                              setSelectedClientIds((p) => [...p, c.id]);
                              setManualClientIds((p) =>
                                p.includes(c.id) ? p : [...p, c.id]
                              );
                            } else {
                              setSelectedClientIds((p) =>
                                p.filter((x) => x !== c.id)
                              );
                            }
                          }}
                          className="w-4 h-4 accent-[#0062e6]"
                        />
                      </label>
                    );
                  })}
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setShowAddClientDialog(false)}
                    className="h-9 px-5 rounded-[8px] bg-[#0062e6] text-white text-[12px] font-bold cursor-pointer"
                  >
                    {t("Done", "تم")}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Send Confirmation Dialog (Figma 1712:26344) */}
          {showSendConfirmDialog && (
            <div className="fixed inset-0 z-50 bg-[#061426]/50 backdrop-blur-xs flex items-center justify-center p-4">
              <div className="w-full max-w-[480px] rounded-[18px] bg-white shadow-2xl p-6 space-y-4">
                <h3 className="text-[16px] font-extrabold text-[#061426]">
                  {t(
                    `Distribute offer to ${selectedClientIds.length} client(s)?`,
                    `توزيع العرض على ${selectedClientIds.length} عميل؟`
                  )}
                </h3>
                <p className="text-[12.5px] text-[#64748b]">
                  {t(
                    "Selected clients will immediately receive this blinded offer in their 'Offers for you' workspace along with a live notification.",
                    "سيستلم العملاء المحددون هذا العرض فوراً في قسم 'عروض لك' مع إشعار مباشر، مع إخفاء هوية المزود."
                  )}
                </p>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowSendConfirmDialog(false)}
                    className="h-9 px-4 rounded-[8px] border border-[#cbd5e1] text-[12px] font-bold cursor-pointer"
                  >
                    {t("Cancel", "إلغاء")}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        const recs = selectedClientIds
                          .map((cid) => {
                            const c = clients.find((x) => x.id === cid);
                            if (!c) return null;
                            return {
                              clientId: c.id,
                              clientCompany: c.company,
                              clientType: c.clientType,
                              source: (manualClientIds.includes(c.id)
                                ? "manual"
                                : "suggested") as "suggested" | "manual",
                            };
                          })
                          .filter(Boolean) as Array<{
                          clientId: string;
                          clientCompany: string;
                          clientType?: string;
                          source: "suggested" | "manual";
                        }>;
                        await onDistributeOffer(selectedOffer, recs);
                        setShowSendConfirmDialog(false);
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="h-9 px-5 rounded-[8px] bg-[#f3a126] text-[#061426] text-[12px] font-bold cursor-pointer"
                  >
                    {busy
                      ? t("Distributing...", "جاري التوزيع...")
                      : t("Confirm & Send", "تأكيد وإرسال")}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      );
    }

    // 3. REVIEW · AWAITING DECISION VIEW (Figma 1711:13750)
    return (
      <div className="w-full">
        <AdminSubHeaderBar
          breadcrumbs={[
            {
              label: t("Command center", "مركز القيادة"),
              onClick: () => setSearchParams({ tab: "dashboard" }),
            },
            {
              label: t("Provider offers", "عروض المزودين"),
              onClick: () => setSelectedOfferId(null),
            },
            { label: selectedOffer.offerCode },
          ]}
        />

        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6 space-y-5">
          <div>
            <h1 className="text-[26px] sm:text-[30px] font-extrabold text-[#061426] tracking-tight">
              {selectedOffer.offerCode} ·{" "}
              {offerTypeLabel(selectedOffer.offerType)}
            </h1>
            <p className="text-[13px] text-[#64748b] mt-1">
              {selectedOffer.providerCompany} · {t("submitted", "مقدم في")}{" "}
              {formatDate(selectedOffer.createdAt)}
            </p>
            <div className="flex flex-wrap items-center gap-2 mt-3">
              {renderStatusPill(selectedOffer.status)}
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#eef2f7] text-[#475569]">
                <span className="w-1.5 h-1.5 rounded-[2px] bg-[#64748b]" />
                {t("PROVIDER-INITIATED", "مبادرة من المزود")}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left 8 cols */}
            <div className="lg:col-span-8 space-y-5">
              <div className="rounded-[16px] bg-white/95 border border-white shadow-[0_4px_20px_rgba(6,20,38,0.05)] p-6 space-y-4">
                <div>
                  <h2 className="text-[15px] font-extrabold text-[#061426]">
                    {t("Offer details", "تفاصيل العرض")}
                  </h2>
                  <p className="text-[12px] text-[#64748b] mt-0.5">
                    {t(
                      'As submitted by the provider. Edit only through "Request changes".',
                      'كما قدمها المزود. يتم التعديل فقط عبر "طلب تعديلات".'
                    )}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-[12.5px]">
                  <div>
                    <div className="text-[11px] text-[#64748b]">
                      {t("Offer type", "نوع العرض")}
                    </div>
                    <div className="font-bold text-[#061426] mt-0.5">
                      {offerTypeLabel(selectedOffer.offerType)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#64748b]">
                      {t("Freight mode", "وسيلة الشحن")}
                    </div>
                    <div className="font-bold text-[#061426] mt-0.5 uppercase">
                      {selectedOffer.mode}
                      {selectedOffer.shipmentType
                        ? ` · ${selectedOffer.shipmentType}`
                        : ""}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#64748b]">
                      {t("Route", "المسار")}
                    </div>
                    <div className="font-bold text-[#061426] mt-0.5">
                      {routeStr}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#64748b]">
                      {t("Vessel / S/O#", "السفينة / رقم الحجز")}
                    </div>
                    <div className="font-bold text-[#061426] mt-0.5">
                      {selectedOffer.vesselName ||
                        selectedOffer.soNumber ||
                        "—"}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#64748b]">
                      {t("Rates", "الأسعار")}
                    </div>
                    <div className="font-mono font-bold text-[#061426] mt-0.5">
                      {formatRatesSummary(selectedOffer)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#64748b]">
                      {t("Valid until", "صالح حتى")}
                    </div>
                    <div className="font-bold text-[#061426] mt-0.5">
                      {formatDate(selectedOffer.validUntil)}
                    </div>
                  </div>
                  {selectedOffer.conditions && (
                    <div className="sm:col-span-3">
                      <div className="text-[11px] text-[#64748b]">
                        {t("Conditions", "الشروط")}
                      </div>
                      <div className="font-semibold text-[#061426] mt-0.5">
                        {selectedOffer.conditions}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Internal Review Checklist (Figma 1711:13750) */}
              <div className="rounded-[16px] bg-white/95 border border-white shadow-[0_4px_20px_rgba(6,20,38,0.05)] p-6 space-y-3.5">
                <div>
                  <h2 className="text-[15px] font-extrabold text-[#061426]">
                    {t("Review checklist", "قائمة المراجعة")}
                  </h2>
                  <p className="text-[12px] text-[#64748b] mt-0.5">
                    {t(
                      "Internal. Not shown to the provider or clients.",
                      "داخلية فقط. لا تظهر للمزود أو العملاء."
                    )}
                  </p>
                </div>
                <div className="space-y-2.5 text-[13px]">
                  {[
                    t(
                      "Route and ports are valid and active",
                      "المسار والموانئ صالحة ونشطة"
                    ),
                    t(
                      "Validity date is in the future",
                      "تاريخ الصلاحية سارٍ في المستقبل"
                    ),
                    t(
                      "Rates are complete for every container line",
                      "الأسعار مكتملة لجميع بنود الحاويات"
                    ),
                    t(
                      "Conditions are clear enough to share",
                      "الشروط واضحة وجاهزة للمشاركة"
                    ),
                  ].map((label, idx) => (
                    <label
                      key={label}
                      className="flex items-center gap-2.5 cursor-pointer text-[#061426]"
                    >
                      <input
                        type="checkbox"
                        checked={checklist[idx]}
                        onChange={() =>
                          setChecklist((prev) =>
                            prev.map((v, i) => (i === idx ? !v : v))
                          )
                        }
                        className="w-4 h-4 rounded accent-[#0062e6]"
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Decision Card */}
              <div className="rounded-[16px] bg-white/95 border border-white shadow-[0_4px_20px_rgba(6,20,38,0.05)] p-6 space-y-3.5">
                <div>
                  <h2 className="text-[15px] font-extrabold text-[#061426]">
                    {t("Decision", "القرار")}
                  </h2>
                  <p className="text-[12px] text-[#64748b] mt-0.5">
                    {selectedOffer.offerType === "price_list"
                      ? t(
                          "Price lists are strictly internal reference only and are never sent to clients.",
                          "قوائم الأسعار مرجع داخلي فقط ولا يتم إرسالها للعملاء أبداً."
                        )
                      : t(
                          "Approving moves the offer to client matching. Nothing is sent to clients yet.",
                          "الاعتماد ينقل العرض لمرحلة مطابقة العملاء. لن يتم إرسال أي شيء للعملاء بعد."
                        )}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await onReviewOffer(selectedOffer.id, "approved");
                        if (selectedOffer.offerType !== "price_list") {
                          setSelectedClientIds(
                            clients
                              .filter((c) => c.status === "approved")
                              .slice(0, 3)
                              .map((c) => c.id)
                          );
                        }
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="h-10 px-5 rounded-[8px] bg-[#f3a126] hover:bg-[#df9018] text-[#061426] text-[13px] font-bold cursor-pointer"
                  >
                    {selectedOffer.offerType === "price_list"
                      ? t("Approve as reference", "اعتماد كمرجع داخلي")
                      : t("Approve and match clients", "اعتماد ومطابقة العملاء")}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setShowChangesDialog(true)}
                    className="h-10 px-5 rounded-[8px] bg-[#0062e6] hover:bg-[#0052c2] text-white text-[13px] font-bold cursor-pointer"
                  >
                    {t("Request changes", "طلب تعديلات")}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await onReviewOffer(selectedOffer.id, "rejected");
                        setSelectedOfferId(null);
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="h-10 px-5 rounded-[8px] border border-[#dc2626]/60 bg-white hover:bg-[#fef2f2] text-[#dc2626] text-[13px] font-bold cursor-pointer"
                  >
                    {t("Reject", "رفض")}
                  </button>
                </div>
              </div>
            </div>

            {/* Right 4 cols */}
            <div className="lg:col-span-4 space-y-4">
              <div className="rounded-[16px] bg-white/95 border border-white shadow-2xs p-5 space-y-3 text-[12.5px]">
                <h3 className="text-[15px] font-extrabold text-[#061426]">
                  {t("Provider", "مزود الخدمة")}
                </h3>
                <div>
                  <div className="text-[11px] text-[#64748b]">
                    {t("Company", "الشركة")}
                  </div>
                  <div className="font-bold text-[#061426]">
                    {selectedOffer.providerCompany}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#64748b]">
                    {t("Category", "التصنيف")}
                  </div>
                  <div className="font-bold text-[#061426] capitalize">
                    {prov?.classification?.replace(/_/g, " ") || "NVOCC"}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#64748b]">
                    {t("Account", "الحساب")}
                  </div>
                  <div className="font-bold text-[#15803d]">
                    {t("Approved", "معتمد")}
                  </div>
                </div>
              </div>

              <div className="rounded-[16px] bg-white/95 border border-white shadow-2xs p-5 space-y-3 text-[12px]">
                <h3 className="text-[15px] font-extrabold text-[#061426]">
                  {t("Activity", "النشاط")}
                </h3>
                <div>
                  <div className="font-bold text-[#061426]">
                    {t("Offer submitted for review", "تم تقديم العرض للمراجعة")}
                  </div>
                  <div className="text-[11px] text-[#64748b]">
                    {formatDate(selectedOffer.createdAt)}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Request Changes Dialog (Figma 1711:14288) */}
        {showChangesDialog && (
          <div className="fixed inset-0 z-50 bg-[#061426]/50 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="w-full max-w-[460px] rounded-[18px] bg-white shadow-2xl p-6 space-y-4">
              <h3 className="text-[16px] font-extrabold text-[#061426]">
                {t("Request changes from provider", "طلب تعديلات من المزود")}
              </h3>
              <textarea
                rows={4}
                value={changesNote}
                onChange={(e) => setChangesNote(e.target.value)}
                placeholder={t(
                  "Explain what needs to be updated (rates, validity, conditions)...",
                  "اشرح التعديلات المطلوبة (الأسعار، الصلاحية، الشروط)..."
                )}
                className="w-full p-3 rounded-[10px] border border-[#cbd5e1] text-[13px]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowChangesDialog(false)}
                  className="h-9 px-4 rounded-[8px] border border-[#cbd5e1] text-[12px] font-bold cursor-pointer"
                >
                  {t("Cancel", "إلغاء")}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await onReviewOffer(
                        selectedOffer.id,
                        "changes_requested",
                        changesNote
                      );
                      setShowChangesDialog(false);
                      setChangesNote("");
                      setSelectedOfferId(null);
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="h-9 px-5 rounded-[8px] bg-[#0062e6] text-white text-[12px] font-bold cursor-pointer"
                >
                  {t("Send request", "إرسال الطلب")}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ── PRICE LISTS · RATES EXPLORER VIEW (Figma 1713:26180) ────────────────
  if (viewMode === "pricelists") {
    return (
      <div className="w-full">
        <AdminSubHeaderBar
          breadcrumbs={[
            {
              label: t("Command center", "مركز القيادة"),
              onClick: () => setSearchParams({ tab: "dashboard" }),
            },
            {
              label: t("Provider offers", "عروض المزودين"),
              onClick: () => setViewMode("queue"),
            },
            { label: t("Price lists", "قوائم الأسعار") },
          ]}
        />

        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6 space-y-5">
          <div>
            <h1 className="text-[26px] sm:text-[30px] font-extrabold text-[#061426] tracking-tight">
              {t("Provider price lists", "قوائم أسعار المزودين")}
            </h1>
            <p className="text-[13px] text-[#64748b] mt-1">
              {t(
                "Internal reference. Rates here are never sent to clients automatically.",
                "مرجع داخلي فقط. لا تُرسل الأسعار هنا للعملاء تلقائياً."
              )}
            </p>
          </div>

          {/* Filter Pills */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={plMode}
              onChange={(e) => setPlMode(e.target.value)}
              className="h-9 px-3 rounded-full bg-white border border-[#dbe3ef] text-[12px] font-bold text-[#061426]"
            >
              <option value="all">{t("Mode: All", "الوسيلة: الكل")}</option>
              <option value="sea">{t("Sea", "بحري")}</option>
              <option value="air">{t("Air", "جوي")}</option>
              <option value="road">{t("Road", "بري")}</option>
            </select>

            <select
              value={plCurrency}
              onChange={(e) => setPlCurrency(e.target.value)}
              className="h-9 px-3 rounded-full bg-white border border-[#dbe3ef] text-[12px] font-bold text-[#061426]"
            >
              <option value="all">{t("Currency: All", "العملة: الكل")}</option>
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
              <option value="EGP">EGP</option>
            </select>

            <button
              type="button"
              onClick={() => {
                setPlOrigin("all");
                setPlDest("all");
                setPlMode("all");
                setPlUnit("all");
                setPlCurrency("all");
                setPlProvider("all");
              }}
              className="text-[12px] font-bold text-[#0062e6] hover:underline px-2 cursor-pointer"
            >
              {t("Reset filters", "إعادة ضبط الفلاتر")}
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left 8 cols: Matching rates */}
            <div className="lg:col-span-8 rounded-[16px] bg-white/95 border border-white shadow-[0_4px_20px_rgba(6,20,38,0.05)] p-6 space-y-4">
              <div>
                <h2 className="text-[15px] font-extrabold text-[#061426]">
                  {t("Matching rates", "الأسعار المطابقة")} ·{" "}
                  {flattenedPriceListRates.length}
                </h2>
                <p className="text-[12px] text-[#64748b] mt-0.5">
                  {t(
                    "Lowest first within each currency. Currencies are never converted or mixed.",
                    "الأقل أولاً داخل كل عملة. لا يتم تحويل أو خلط العملات أبداً."
                  )}
                </p>
              </div>

              {flattenedPriceListRates.length === 0 ? (
                <div className="py-12 text-center text-[13px] text-[#64748b]">
                  {t(
                    "No price list rates uploaded yet.",
                    "لا توجد أسعار قوائم مرفوعة بعد."
                  )}
                </div>
              ) : (
                <div className="rounded-[12px] border border-[#e5ecf5] overflow-hidden">
                  <table className="w-full text-start border-collapse text-[12.5px]">
                    <thead>
                      <tr className="border-b border-[#e5ecf5] text-[11px] font-bold text-[#64748b] bg-[#f8fafc]/70">
                        <th className="py-3 px-4 text-start">
                          {t("Provider", "المزود")}
                        </th>
                        <th className="py-3 px-4 text-start">
                          {t("Route", "المسار")}
                        </th>
                        <th className="py-3 px-4 text-start">
                          {t("Unit", "الوحدة")}
                        </th>
                        <th className="py-3 px-4 text-end">
                          {t("Price", "السعر")}
                        </th>
                        <th className="py-3 px-4 text-start">
                          {t("Valid until", "صالح حتى")}
                        </th>
                        <th className="py-3 px-4 text-start">
                          {t("Source", "المصدر")}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#eef2f7]">
                      {priceListPagination.pageItems.map((row) => (
                        <tr key={row.id} className="hover:bg-[#f8fafc]">
                          <td className="py-3.5 px-4 font-bold text-[#061426]">
                            {row.offer.providerCompany}
                          </td>
                          <td className="py-3.5 px-4">
                            <div>
                              <span className="text-[#64748b] text-[11px]">
                                {t("From", "من")}{" "}
                              </span>
                              <span className="font-semibold">
                                {row.offer.portOfLoading ||
                                  row.offer.originCountry ||
                                  "—"}
                              </span>
                            </div>
                            <div>
                              <span className="text-[#64748b] text-[11px]">
                                {t("To", "إلى")}{" "}
                              </span>
                              <span className="font-semibold">
                                {row.offer.portOfDischarge ||
                                  row.offer.destinationCountry ||
                                  "—"}
                              </span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 font-mono">{row.unit}</td>
                          <td className="py-3.5 px-4 text-end font-mono font-extrabold text-[#061426]">
                            {row.priceStr}
                          </td>
                          <td className="py-3.5 px-4 text-[#334155]">
                            {formatDate(row.offer.validUntil)}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-mono font-bold text-[#061426]">
                              {row.offer.offerCode}
                            </div>
                            <div className="text-[11px] text-[#64748b]">
                              {row.offer.priceListName ||
                                t("Manual entry", "إدخال يدوي")}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className="px-4 pb-3 border-t border-[#eef2f7]">
                    <PaginationBar
                      page={priceListPagination.page}
                      totalPages={priceListPagination.totalPages}
                      totalItems={priceListPagination.totalItems}
                      pageSize={priceListPagination.pageSize}
                      startIndex={priceListPagination.startIndex}
                      endIndex={priceListPagination.endIndex}
                      onPageChange={priceListPagination.setPage}
                      onPageSizeChange={priceListPagination.setPageSize}
                      pageSizeOptions={[15, 30, 60]}
                      itemLabelEn="rates"
                      itemLabelAr="سعر"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Right 4 cols: Price lists */}
            <div className="lg:col-span-4 rounded-[16px] bg-white/95 border border-white shadow-[0_4px_20px_rgba(6,20,38,0.05)] p-5 space-y-3.5">
              <h2 className="text-[15px] font-extrabold text-[#061426]">
                {t("Price lists", "قوائم الأسعار")} · {priceListOffers.length}
              </h2>
              {priceListOffers.length === 0 ? (
                <p className="text-[12px] text-[#64748b]">
                  {t("No price lists submitted yet.", "لم تُرفع قوائم أسعار بعد.")}
                </p>
              ) : (
                <div className="divide-y divide-[#eef2f7]">
                  {priceListOffers.map((pl) => (
                    <button
                      key={pl.id}
                      type="button"
                      onClick={() => setSelectedOfferId(pl.id)}
                      className="w-full text-start py-3 flex items-start justify-between gap-2 hover:bg-[#f8fafc] px-1.5 rounded-lg cursor-pointer"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <IconFileText className="w-4 h-4 text-[#0062e6] mt-0.5 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-[12.5px] font-bold text-[#061426] truncate">
                            {pl.offerCode} · {pl.providerCompany}
                          </div>
                          <div className="text-[11px] text-[#64748b]">
                            {pl.rateLines?.length || 0}{" "}
                            {t("entries", "بنود")} ·{" "}
                            {formatDate(pl.validUntil)}
                          </div>
                        </div>
                      </div>
                      {renderStatusPill(pl.status)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── DEFAULT QUEUE VIEW (Figma 1711:12917) ───────────────────────────────
  return (
    <div className="w-full">
      <AdminSubHeaderBar
        breadcrumbs={[
          {
            label: t("Command center", "مركز القيادة"),
            onClick: () => setSearchParams({ tab: "dashboard" }),
          },
          { label: t("Provider offers", "عروض المزودين") },
        ]}
      />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6 space-y-5">
        <div>
          <h1 className="text-[26px] sm:text-[30px] font-extrabold text-[#061426] tracking-tight">
            {t("Provider offers", "عروض المزودين")}
          </h1>
          <p className="text-[13px] text-[#64748b] mt-1">
            {t(
              "Offers that providers started themselves. Review them before they reach clients.",
              "عروض بادر المزودون بتقديمها. راجعها قبل أن تصل للعملاء."
            )}
          </p>
        </div>

        {/* Type Pills + Right Filter Dropdowns (Figma 1711:12917) */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { key: "all", label: t("All types", "كل الأنواع") },
              { key: "spot_rate", label: t("Spot Rate", "سعر فوري") },
              { key: "space_on_hand", label: t("Space on Hand", "مساحة متاحة") },
              {
                key: "cancelled_booking",
                label: t("Cancelled Booking", "حجز ملغي"),
              },
            ].map((pill) => {
              const active = typeFilter === pill.key;
              return (
                <button
                  key={pill.key}
                  type="button"
                  onClick={() => setTypeFilter(pill.key)}
                  className={`px-3.5 py-1.5 rounded-[10px] text-[12px] font-bold border transition-colors cursor-pointer ${
                    active
                      ? "bg-[#eef5ff] border-[#0062e6] text-[#0062e6]"
                      : "bg-white border-[#dbe3ef] text-[#334155] hover:text-[#061426]"
                  }`}
                >
                  {active ? "✓ " : ""}
                  {pill.label}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setViewMode("pricelists")}
              className="px-3.5 py-1.5 rounded-[10px] text-[12px] font-bold border bg-white border-[#dbe3ef] text-[#334155] hover:border-[#0062e6] hover:text-[#0062e6] cursor-pointer"
            >
              {t("Price lists", "قوائم الأسعار")} ({priceListOffers.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 px-3 rounded-[9px] bg-white border border-[#dbe3ef] text-[12px] font-semibold"
            >
              <option value="all">{t("Status: All", "الحالة: الكل")}</option>
              <option value="pending_admin_review">
                {t("Awaiting review", "بانتظار المراجعة")}
              </option>
              <option value="approved">{t("Approved", "معتمد")}</option>
              <option value="published">{t("Distributed", "موزع")}</option>
              <option value="changes_requested">
                {t("Changes requested", "مطلوب تعديلات")}
              </option>
              <option value="rejected">{t("Rejected", "مرفوض")}</option>
            </select>

            <select
              value={modeFilter}
              onChange={(e) => setModeFilter(e.target.value)}
              className="h-9 px-3 rounded-[9px] bg-white border border-[#dbe3ef] text-[12px] font-semibold"
            >
              <option value="all">{t("Mode: All", "الوسيلة: الكل")}</option>
              <option value="sea">{t("Sea", "بحري")}</option>
              <option value="air">{t("Air", "جوي")}</option>
              <option value="road">{t("Road", "بري")}</option>
            </select>
          </div>
        </div>

        {/* Queue Table Card */}
        <div className="rounded-[16px] bg-white/95 border border-white shadow-[0_4px_20px_rgba(6,20,38,0.05)] p-6 space-y-4">
          <div>
            <h2 className="text-[15px] font-extrabold text-[#061426]">
              {t("Awaiting review", "بانتظار المراجعة")} · {awaitingCount}
            </h2>
            <p className="text-[12px] text-[#64748b] mt-0.5">
              {t(
                "Newest first. Price lists are internal and do not go to clients.",
                "الأحدث أولاً. قوائم الأسعار داخلية ولا تُرسل للعملاء."
              )}
            </p>
          </div>

          {filteredQueueOffers.length === 0 ? (
            <div className="py-14 text-center space-y-2">
              <p className="text-[15px] font-extrabold text-[#061426]">
                {t("No provider-initiated offers yet", "لا توجد عروض مبادرة من المزودين بعد")}
              </p>
              <p className="text-[12.5px] text-[#64748b]">
                {t(
                  "When providers initiate a Spot Rate, Space on Hand, or Cancelled Booking, it appears here immediately.",
                  "عندما يقدم أي مزود عرض سعر فوري أو مساحة متاحة أو حجز ملغي سيظهر هنا فوراً."
                )}
              </p>
            </div>
          ) : (
            <div className="rounded-[12px] border border-[#e5ecf5] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-start border-collapse text-[12.5px]">
                  <thead>
                    <tr className="border-b border-[#e5ecf5] text-[11px] font-bold text-[#64748b] bg-[#f8fafc]/70">
                      <th className="py-3 px-4 text-start">
                        {t("Offer", "العرض")}
                      </th>
                      <th className="py-3 px-4 text-start">
                        {t("Provider", "المزود")}
                      </th>
                      <th className="py-3 px-4 text-start">
                        {t("Type", "النوع")}
                      </th>
                      <th className="py-3 px-4 text-start">
                        {t("Route", "المسار")}
                      </th>
                      <th className="py-3 px-4 text-end">
                        {t("Price", "السعر")}
                      </th>
                      <th className="py-3 px-4 text-start">
                        {t("Valid until", "صالح حتى")}
                      </th>
                      <th className="py-3 px-4 text-start">
                        {t("Status", "الحالة")}
                      </th>
                      <th className="py-3 px-4 text-end"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eef2f7]">
                    {queuePagination.pageItems.map((o) => {
                      const isAwaiting = o.status === "pending_admin_review";
                      return (
                        <tr
                          key={o.id}
                          onClick={() => setSelectedOfferId(o.id)}
                          className="hover:bg-[#f8fafc] cursor-pointer"
                        >
                          <td className="py-3.5 px-4">
                            <div className="font-mono font-bold text-[#0062e6]">
                              {o.offerCode}
                            </div>
                            <div className="text-[11px] text-[#64748b]">
                              {formatDate(o.createdAt)}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 font-bold text-[#061426]">
                            {o.providerCompany}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-bold text-[#061426]">
                              {offerTypeLabel(o.offerType)}
                            </div>
                            <div className="text-[11px] text-[#64748b] uppercase">
                              {o.mode}
                              {o.shipmentType ? ` · ${o.shipmentType}` : ""}
                              {o.soNumber ? ` · S/O ${o.soNumber}` : ""}
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div>
                              <span className="text-[#64748b] text-[11px]">
                                {t("From", "من")}{" "}
                              </span>
                              <span className="font-semibold text-[#061426]">
                                {o.portOfLoading || o.originCountry || "—"}
                              </span>
                            </div>
                            <div>
                              <span className="text-[#64748b] text-[11px]">
                                {t("To", "إلى")}{" "}
                              </span>
                              <span className="font-semibold text-[#061426]">
                                {o.portOfDischarge || o.destinationCountry || "—"}
                              </span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-end font-mono font-extrabold text-[#061426]">
                            {firstPriceDisplay(o)}
                          </td>
                          <td className="py-3.5 px-4 text-[#334155]">
                            {formatDate(o.validUntil)}
                          </td>
                          <td className="py-3.5 px-4">
                            {renderStatusPill(o.status)}
                          </td>
                          <td className="py-3.5 px-4 text-end">
                            {isAwaiting ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedOfferId(o.id);
                                }}
                                className="px-4 py-1.5 rounded-[8px] border border-[#061426]/80 bg-white hover:bg-[#f8fafc] text-[12px] font-bold text-[#061426] cursor-pointer"
                              >
                                {t("Review", "مراجعة")}
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedOfferId(o.id);
                                }}
                                className="text-[12.5px] font-bold text-[#0062e6] hover:underline cursor-pointer"
                              >
                                {t("Open", "فتح")}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="px-4 pb-3 border-t border-[#eef2f7]">
                <PaginationBar
                  page={queuePagination.page}
                  totalPages={queuePagination.totalPages}
                  totalItems={queuePagination.totalItems}
                  pageSize={queuePagination.pageSize}
                  startIndex={queuePagination.startIndex}
                  endIndex={queuePagination.endIndex}
                  onPageChange={queuePagination.setPage}
                  onPageSizeChange={queuePagination.setPageSize}
                  pageSizeOptions={[12, 25, 50]}
                  itemLabelEn="offers"
                  itemLabelAr="عرض"
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
