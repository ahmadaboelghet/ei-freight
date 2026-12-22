/**
 * @file src/pages/dashboard/admin/AdminAssistedRfqModal.tsx
 * @description Modal allowing Admin to create an assisted freight RFQ on behalf of a client.
 */

import React, { useEffect, useState } from "react";
import { IconClose, IconSparkles } from "../../../components/ui/Icons";
import { useLanguage } from "../../../contexts/LanguageContext";
import { ClientProfile, createAssistedRfq } from "../../../services/rfqService";
import { ShipmentMode } from "../../../types/domain";

interface AdminAssistedRfqModalProps {
  open: boolean;
  clients: ClientProfile[];
  initialClientId?: string;
  onClose: () => void;
  onSuccessToast: (msg: string) => void;
}

export function AdminAssistedRfqModal({
  open,
  clients,
  initialClientId,
  onClose,
  onSuccessToast,
}: AdminAssistedRfqModalProps) {
  const { t } = useLanguage();
  const [assistedClient, setAssistedClient] = useState(initialClientId || "client-atlas");
  const [assistedMode, setAssistedMode] = useState<ShipmentMode>("sea");
  const [assistedOrigin, setAssistedOrigin] = useState("ميناء بورسعيد الجاف، مصر");
  const [assistedDestination, setAssistedDestination] = useState("ميناء جبل علي، الإمارات");
  const [assistedCargo, setAssistedCargo] = useState("Commercial assisted cargo consignment");
  const [assistedWeight, setAssistedWeight] = useState("10,000 kg");

  useEffect(() => {
    if (open && initialClientId) {
      setAssistedClient(initialClientId);
    }
  }, [open, initialClientId]);

  if (!open) return null;

  async function handleAssistedSubmit(e: React.FormEvent) {
    e.preventDefault();
    const targetClient = clients.find((c) => c.id === assistedClient);
    try {
      const newId = `RFQ-${Math.floor(1051 + Math.random() * 40)}`;
      await createAssistedRfq({
        id: newId,
        client: assistedClient,
        clientName: targetClient?.name || "Client",
        clientCompany: targetClient?.company || "Company",
        mode: assistedMode,
        origin: assistedOrigin,
        destination: assistedDestination,
        route: `${assistedOrigin} ➔ ${assistedDestination}`,
        cargo: assistedCargo,
        weight: assistedWeight,
        clientNotes: "",
      });
      onClose();
      onSuccessToast(t("Assisted RFQ created successfully!", "تم إنشاء طلب الشحن المدعوم بنجاح!"));
    } catch {
      alert("Error creating assisted RFQ");
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-slate-200 space-y-5 animate-in fade-in zoom-in-95">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-blue-600">
              {t("Internal Workflow", "إجراء داخلي للإدارة")}
            </span>
            <h3 className="text-xl font-black text-slate-900 mt-0.5">
              {t("Create RFQ for a Client", "إنشاء طلب عرض سعر لعميل")}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer transition"
          >
            <IconClose size={18} />
          </button>
        </div>

        <form onSubmit={handleAssistedSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {t("Select Client Account *", "اختر حساب العميل *")}
            </label>
            <select
              value={assistedClient}
              onChange={(e) => setAssistedClient(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white font-semibold"
            >
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.company} ({c.name}) · {c.clientType}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {t("Transport Mode *", "وسيلة النقل *")}
              </label>
              <select
                value={assistedMode}
                onChange={(e) => setAssistedMode(e.target.value as ShipmentMode)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white font-semibold"
              >
                <option value="sea">{t("Sea Freight", "شحن بحري")}</option>
                <option value="air">{t("Air Cargo", "شحن جوي")}</option>
                <option value="road">{t("Road Freight", "شحن بري")}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {t("Cargo Weight *", "الوزن الإجمالي *")}
              </label>
              <input
                type="text"
                required
                value={assistedWeight}
                onChange={(e) => setAssistedWeight(e.target.value)}
                placeholder="e.g. 10,000 kg"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {t("Origin (Pick-up) *", "مكان التحرك / الاستلام *")}
            </label>
            <input
              type="text"
              required
              value={assistedOrigin}
              onChange={(e) => setAssistedOrigin(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {t("Destination (Delivery) *", "مكان الوصول / التسليم *")}
            </label>
            <input
              type="text"
              required
              value={assistedDestination}
              onChange={(e) => setAssistedDestination(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {t("Cargo Description *", "وصف البضاعة *")}
            </label>
            <input
              type="text"
              required
              value={assistedCargo}
              onChange={(e) => setAssistedCargo(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
            >
              {t("Cancel", "إلغاء")}
            </button>
            <button
              type="submit"
              className="btn-shine px-6 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 rounded-xl transition shadow-md shadow-blue-500/25 flex items-center gap-2 cursor-pointer active:scale-95"
            >
              <IconSparkles size={15} />
              <span>{t("Submit Assisted Request", "إنشاء وتأكيد الطلب")}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
