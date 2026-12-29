/**
 * @file src/pages/dashboard/AdminDashboard.tsx
 * @description Super Admin Command Center orchestrator.
 *              Subscribes to live Firestore collections and routes cleanly to focused
 *              tab modules and RFQ workspace panels.
 */

import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useLanguage } from "../../contexts/LanguageContext";
import {
  addMasterCountry,
  addMasterLocation,
  ClientProfile,
  completeShipment,
  DEFAULT_COUNTRIES,
  DEFAULT_LOCATIONS,
  dispatchRfq,
  distributeProactiveOfferToClients,
  MasterCountry,
  MasterLocation,
  ProviderProfile,
  publishAdminRequestVersion,
  requestAccountMoreInfo,
  requestClientClarification,
  reviewProactiveOffer,
  reviewProviderCapabilityChange,
  saveQuoteFreightMarkup,
  sendOffersToClient,
  shareBestAvailableRate,
  startFinalCall,
  subscribeToAllProactiveOffers,
  subscribeToClients,
  subscribeToCountries,
  subscribeToLocations,
  subscribeToProviders,
  subscribeToRfqs,
  toggleMasterLocation,
  updateAccountKycStatus,
  updateAdminShipmentTracking,
  updateClientAllowance,
  updateMasterLocation,
  updateProviderGeographicLimits,
  updateRfqAdminFields,
} from "../../services/rfqService";
import { ProactiveOfferRecord, RfqRecord } from "../../types/domain";
import { AdminAnalyticsTab } from "./admin/AdminAnalyticsTab";
import { AdminAssistedRfqModal } from "./admin/AdminAssistedRfqModal";
import { AdminClientsTab } from "./admin/AdminClientsTab";
import { AdminCommandCenterTab } from "./admin/AdminCommandCenterTab";
import { AdminDemoToolsTab } from "./admin/AdminDemoToolsTab";
import { AdminLocationsTab } from "./admin/AdminLocationsTab";
import { AdminProviderOffersTab } from "./admin/AdminProviderOffersTab";
import { AdminProvidersTab } from "./admin/AdminProvidersTab";
import { AdminRegistrationsTab } from "./admin/AdminRegistrationsTab";
import { AdminRfqCommercialExecutionPanel } from "./admin/AdminRfqCommercialExecutionPanel";
import { AdminRfqPipelineTab } from "./admin/AdminRfqPipelineTab";
import { AdminRfqSourcingPanel } from "./admin/AdminRfqSourcingPanel";
import { AdminTeamPermissionsTab } from "./admin/AdminTeamPermissionsTab";

export function AdminDashboard() {
  const { t } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get("tab") || "dashboard";

  // ── Live Firestore Subscriptions State ──
  const [rfqs, setRfqs] = useState<RfqRecord[]>([]);
  const [clients, setClients] = useState<ClientProfile[]>([]);
  const [providers, setProviders] = useState<ProviderProfile[]>([]);
  const [proactiveOffers, setProactiveOffers] = useState<ProactiveOfferRecord[]>([]);
  const [countries, setCountries] = useState<MasterCountry[]>(DEFAULT_COUNTRIES);
  const [locations, setLocations] = useState<MasterLocation[]>(DEFAULT_LOCATIONS);
  const [loading, setLoading] = useState(true);

  // ── Firestore Pagination Windows ──
  const [rfqLimit, setRfqLimit] = useState(100);
  const [hasMoreRfqs, setHasMoreRfqs] = useState(false);
  const [loadingMoreRfqs, setLoadingMoreRfqs] = useState(false);
  const [clientLimit, setClientLimit] = useState(100);
  const [hasMoreClients, setHasMoreClients] = useState(false);
  const [loadingMoreClients, setLoadingMoreClients] = useState(false);
  const [providerLimit, setProviderLimit] = useState(100);
  const [hasMoreProviders, setHasMoreProviders] = useState(false);
  const [loadingMoreProviders, setLoadingMoreProviders] = useState(false);

  // ── Workspace & Feedback State ──
  const [selectedRfq, setSelectedRfq] = useState<RfqRecord | null>(null);
  const [showAssistedModal, setShowAssistedModal] = useState(false);
  const [assistedInitialClientId, setAssistedInitialClientId] = useState<string | undefined>(
    undefined
  );
  const [actionSuccessMsg, setActionSuccessMsg] = useState<string | null>(null);
  const [actionErrorMsg, setActionErrorMsg] = useState<string | null>(null);

  function showToast(msg: string) {
    setActionSuccessMsg(msg);
    setTimeout(() => setActionSuccessMsg(null), 3500);
  }

  async function runSafeAdminAction(fn: () => Promise<void>) {
    try {
      setActionErrorMsg(null);
      await fn();
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : t(
              "Operation failed. Please check permissions and try again.",
              "تعذر تنفيذ العملية. يرجى التحقق من الصلاحيات والمحاولة مجدداً."
            );
      setActionErrorMsg(msg);
      setTimeout(() => setActionErrorMsg(null), 6000);
    }
  }

  useEffect(() => {
    if (rfqLimit === 100) setLoading(true);
    const unsubRfqs = subscribeToRfqs(
      (data) => {
        setRfqs(data);
        setLoading(false);
        setLoadingMoreRfqs(false);
        // Keep open RFQ workspace synchronized with live snapshots
        setSelectedRfq((prev) =>
          prev ? data.find((r) => r.id === prev.id) || null : null
        );
      },
      undefined,
      undefined,
      rfqLimit,
      (meta) => setHasMoreRfqs(meta.hasMore)
    );
    return () => unsubRfqs();
  }, [rfqLimit]);

  useEffect(() => {
    const unsubClients = subscribeToClients(
      (list) => {
        setClients(list);
        setLoadingMoreClients(false);
      },
      clientLimit,
      (meta) => setHasMoreClients(meta.hasMore)
    );
    return () => unsubClients();
  }, [clientLimit]);

  useEffect(() => {
    const unsubProviders = subscribeToProviders(
      (list) => {
        setProviders(list);
        setLoadingMoreProviders(false);
      },
      providerLimit,
      (meta) => setHasMoreProviders(meta.hasMore)
    );
    return () => unsubProviders();
  }, [providerLimit]);

  useEffect(() => {
    const unsubCountries = subscribeToCountries(setCountries);
    const unsubLocations = subscribeToLocations(setLocations);
    const unsubProactive = subscribeToAllProactiveOffers(setProactiveOffers);

    return () => {
      unsubCountries();
      unsubLocations();
      unsubProactive();
    };
  }, []);

  return (
    <div className="w-full">
      {/* Feedback Toasts */}
      {actionSuccessMsg && (
        <div className="fixed top-20 right-6 rtl:right-auto rtl:left-6 z-50 bg-slate-900/95 text-white border border-emerald-500/40 px-5 py-3.5 rounded-2xl shadow-2xl flex items-center gap-3 text-xs font-bold toast-luxury">
          <div className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-black text-sm border border-emerald-500/30">
            ✓
          </div>
          <span className="tracking-wide text-slate-100">{actionSuccessMsg}</span>
        </div>
      )}
      {actionErrorMsg && (
        <div className="fixed top-20 right-6 rtl:right-auto rtl:left-6 z-50 bg-rose-950/95 text-white border border-rose-500/50 px-5 py-3.5 rounded-2xl shadow-2xl flex items-center gap-3 text-xs font-bold max-w-[440px]">
          <div className="w-6 h-6 rounded-full bg-rose-500/20 text-rose-300 flex items-center justify-center font-black text-sm border border-rose-400/40 shrink-0">
            !
          </div>
          <span className="tracking-wide text-rose-100">{actionErrorMsg}</span>
        </div>
      )}

      {/* RFQ Detail Workspaces */}
      {selectedRfq &&
        (selectedRfq.stage === "request" || selectedRfq.stage === "rfq") && (
          <AdminRfqSourcingPanel
            rfq={selectedRfq}
            providers={providers}
            onBack={() => setSelectedRfq(null)}
            onViewClientProfile={() => {
              setSelectedRfq(null);
              setSearchParams({ tab: "clients" });
            }}
            onDispatch={async (providerIds) => {
              await runSafeAdminAction(() =>
                dispatchRfq(selectedRfq.id, providerIds)
              );
            }}
            onStartFinalCall={async (countdownMinutes, note) => {
              await runSafeAdminAction(() =>
                startFinalCall(
                  selectedRfq.id,
                  countdownMinutes,
                  ["lowestPrice", "transitTime", "freeTime", "validity"],
                  note
                )
              );
            }}
            onRequestClarification={async (note) => {
              await runSafeAdminAction(() =>
                requestClientClarification(selectedRfq.id, note)
              );
            }}
            onEditRequest={async (patch) => {
              await runSafeAdminAction(() =>
                updateRfqAdminFields(selectedRfq.id, patch)
              );
            }}
            onPublishVersion={async (input) =>
              publishAdminRequestVersion(selectedRfq.id, input)
            }
          />
        )}

      {selectedRfq &&
        selectedRfq.stage !== "request" &&
        selectedRfq.stage !== "rfq" && (
          <AdminRfqCommercialExecutionPanel
            rfq={selectedRfq}
            onBack={() => setSelectedRfq(null)}
            onViewClientProfile={() => {
              setSelectedRfq(null);
              setSearchParams({ tab: "clients" });
            }}
            onSaveMarkups={async (sellingPrices) => {
              await runSafeAdminAction(() =>
                saveQuoteFreightMarkup(selectedRfq.id, sellingPrices)
              );
            }}
            onSendToClient={async (quoteIds, notes, sellingPrices) => {
              await runSafeAdminAction(() =>
                sendOffersToClient(selectedRfq.id, quoteIds, notes, sellingPrices)
              );
            }}
            onStartFinalCall={async (countdownMinutes, visibleFields, note) => {
              await runSafeAdminAction(() =>
                startFinalCall(
                  selectedRfq.id,
                  countdownMinutes,
                  visibleFields,
                  note
                )
              );
            }}
            onShareBestRate={async (benchmark, providerIds) => {
              await runSafeAdminAction(() =>
                shareBestAvailableRate(selectedRfq.id, benchmark, providerIds)
              );
            }}
            onPublishVersion={async (input) =>
              publishAdminRequestVersion(selectedRfq.id, input)
            }
            onUpdateTracking={async (patch) => {
              await runSafeAdminAction(() =>
                updateAdminShipmentTracking(selectedRfq.id, patch)
              );
            }}
            onCompleteShipment={async () => {
              await runSafeAdminAction(() => completeShipment(selectedRfq.id));
            }}
          />
        )}

      {/* Main Workspace Tabs */}
      {!selectedRfq && activeTab === "provider-offers" && (
        <AdminProviderOffersTab
          offers={proactiveOffers}
          clients={clients}
          providers={providers}
          rfqs={rfqs}
          onReviewOffer={async (offerId, decision, note) => {
            await reviewProactiveOffer(offerId, decision, note);
          }}
          onDistributeOffer={async (offer, recipients) => {
            await distributeProactiveOfferToClients(offer, recipients);
          }}
        />
      )}

      {!selectedRfq && activeTab === "dashboard" && (
        <AdminCommandCenterTab
          rfqs={rfqs}
          clients={clients}
          providers={providers}
          loading={loading}
          onOpenRfq={setSelectedRfq}
          onNavigateTab={(tab, stage) => {
            setSearchParams({ tab, ...(stage ? { stage } : {}) });
          }}
          onOpenCreateRfq={() => {
            setAssistedInitialClientId(undefined);
            setShowAssistedModal(true);
          }}
        />
      )}

      {!selectedRfq && activeTab === "analytics" && (
        <AdminAnalyticsTab
          rfqs={rfqs}
          onOpenRfqWorkspace={setSelectedRfq}
        />
      )}

      {!selectedRfq && activeTab === "requests" && (
        <AdminRfqPipelineTab
          rfqs={rfqs}
          providers={providers}
          loading={loading}
          onOpenRfq={setSelectedRfq}
          onOpenCreateRfq={() => {
            setAssistedInitialClientId(undefined);
            setShowAssistedModal(true);
          }}
          hasMore={hasMoreRfqs}
          loadingMore={loadingMoreRfqs}
          onLoadMore={() => {
            setLoadingMoreRfqs(true);
            setRfqLimit((n) => n + 100);
          }}
        />
      )}

      {!selectedRfq && activeTab === "registrations" && (
        <AdminRegistrationsTab
          clients={clients}
          providers={providers}
          onApproveClient={(id) => updateAccountKycStatus("clients", id, "approved")}
          onRejectClient={(id, reason) =>
            updateAccountKycStatus("clients", id, "rejected", reason)
          }
          onSuspendClient={(id) => updateAccountKycStatus("clients", id, "suspended")}
          onApproveProvider={(id) => updateAccountKycStatus("providers", id, "approved")}
          onRejectProvider={(id, reason) =>
            updateAccountKycStatus("providers", id, "rejected", reason)
          }
          onSuspendProvider={(id) => updateAccountKycStatus("providers", id, "suspended")}
          onRequestMoreInfo={requestAccountMoreInfo}
        />
      )}

      {!selectedRfq && activeTab === "providers" && (
        <AdminProvidersTab
          providers={providers}
          rfqs={rfqs}
          onUpdateStatus={(id, status) =>
            updateAccountKycStatus("providers", id, status)
          }
          onReviewCapabilityChange={reviewProviderCapabilityChange}
          onUpdateGeographicLimits={updateProviderGeographicLimits}
          hasMore={hasMoreProviders}
          loadingMore={loadingMoreProviders}
          onLoadMore={() => {
            setLoadingMoreProviders(true);
            setProviderLimit((n) => n + 100);
          }}
        />
      )}

      {!selectedRfq && activeTab === "clients" && (
        <AdminClientsTab
          clients={clients}
          rfqs={rfqs}
          onUpdateStatus={(id, status) =>
            updateAccountKycStatus("clients", id, status)
          }
          onUpdateAllowance={updateClientAllowance}
          onOpenRfq={setSelectedRfq}
          onCreateRfqForClient={(clientId) => {
            setAssistedInitialClientId(clientId);
            setShowAssistedModal(true);
          }}
          hasMore={hasMoreClients}
          loadingMore={loadingMoreClients}
          onLoadMore={() => {
            setLoadingMoreClients(true);
            setClientLimit((n) => n + 100);
          }}
        />
      )}

      {!selectedRfq && activeTab === "locations" && (
        <div className="w-full">
          <AdminLocationsTab
            countries={countries}
            locations={locations}
            rfqs={rfqs}
            onSaveCountry={addMasterCountry}
            onSaveLocation={(loc, isEdit) =>
              isEdit ? updateMasterLocation(loc) : addMasterLocation(loc)
            }
            onToggleLocation={toggleMasterLocation}
          />
        </div>
      )}

      {!selectedRfq && activeTab === "team" && (
        <AdminTeamPermissionsTab
          clients={clients}
          onToast={showToast}
          onError={(msg) => {
            setActionErrorMsg(msg);
            setTimeout(() => setActionErrorMsg(null), 6000);
          }}
        />
      )}

      {!selectedRfq && activeTab === "demo" && (
        <AdminDemoToolsTab
          rfqs={rfqs}
          clients={clients}
          onSuccessToast={showToast}
        />
      )}

      <AdminAssistedRfqModal
        open={showAssistedModal}
        clients={clients}
        initialClientId={assistedInitialClientId}
        onClose={() => setShowAssistedModal(false)}
        onSuccessToast={showToast}
      />
    </div>
  );
}
