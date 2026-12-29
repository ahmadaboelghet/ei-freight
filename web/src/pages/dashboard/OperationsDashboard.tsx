/**
 * @file src/pages/dashboard/OperationsDashboard.tsx
 * @description Operations workspace implementing Figma Operations (O1-O3 + read-only views):
 *              - Operations desk (KPIs + recent freight requests + Create request flow)
 *              - Request entry method -> Registered client (with limit guard) / External client
 *              - Read-only RFQ pipeline, Amendment requests, Providers, Clients, and detail views
 *              - Read-only RFQ execution workspace with Operations shipment tracking & B/L release updates
 *              - Operations profile & permissions view
 */

import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { RfqRecord } from "../../types/domain";
import {
  ClientProfile,
  ProviderProfile,
  subscribeToClients,
  subscribeToProviders,
  subscribeToRfqs,
} from "../../services/rfqService";
import { AdminRfqPipelineTab } from "./admin/AdminRfqPipelineTab";
import { OperationsDeskView } from "./operations/OperationsDeskView";
import { OperationsCreateRequestFlow } from "./operations/OperationsCreateRequestFlow";
import { OperationsAccountView } from "./operations/OperationsAccountView";
import { OperationsClientsReadOnlyView } from "./operations/OperationsClientsReadOnlyView";
import { OperationsProvidersReadOnlyView } from "./operations/OperationsProvidersReadOnlyView";
import { OperationsRfqWorkspaceView } from "./operations/OperationsRfqWorkspaceView";
import { OperationsAmendmentRequestsView } from "./operations/OperationsAmendmentRequestsView";

export function OperationsDashboard() {
  const [searchParams, setSearchParams] = useSearchParams();

  const activeTab = searchParams.get("tab") || "dashboard";
  const selectedRfqId = searchParams.get("rfqId");

  const [rfqs, setRfqs] = useState<RfqRecord[]>([]);
  const [clients, setClients] = useState<ClientProfile[]>([]);
  const [providers, setProviders] = useState<ProviderProfile[]>([]);
  const [loadingRfqs, setLoadingRfqs] = useState(true);
  const [rfqLimit, setRfqLimit] = useState(100);
  const [hasMoreRfqs, setHasMoreRfqs] = useState(false);
  const [loadingMoreRfqs, setLoadingMoreRfqs] = useState(false);

  const [createFlowOpen, setCreateFlowOpen] = useState(false);
  const [createInitialClientId, setCreateInitialClientId] = useState<
    string | null
  >(null);

  useEffect(() => {
    const unsubRfqs = subscribeToRfqs(
      (list) => {
        setRfqs(list);
        setLoadingRfqs(false);
        setLoadingMoreRfqs(false);
      },
      undefined,
      undefined,
      rfqLimit,
      (meta) => setHasMoreRfqs(meta.hasMore)
    );
    return () => unsubRfqs();
  }, [rfqLimit]);

  useEffect(() => {
    const unsubClients = subscribeToClients((list) => setClients(list));
    const unsubProviders = subscribeToProviders((list) => setProviders(list));
    return () => {
      unsubClients();
      unsubProviders();
    };
  }, []);

  const selectedRfq = useMemo(
    () => (selectedRfqId ? rfqs.find((r) => r.id === selectedRfqId) || null : null),
    [rfqs, selectedRfqId]
  );

  const openCreateFlow = (clientId?: string) => {
    setCreateInitialClientId(clientId || null);
    setCreateFlowOpen(true);
  };

  const openRfqWorkspace = (rfq: RfqRecord) => {
    setSearchParams({ tab: "requests", rfqId: rfq.id });
  };

  const closeRfqWorkspace = () => {
    setSearchParams({ tab: "requests" });
  };

  const renderContent = () => {
    if (selectedRfq) {
      return (
        <OperationsRfqWorkspaceView
          rfq={selectedRfq}
          onBack={closeRfqWorkspace}
        />
      );
    }

    if (activeTab === "requests") {
      return (
        <AdminRfqPipelineTab
          rfqs={rfqs}
          providers={providers}
          isOperationsView
          loading={loadingRfqs}
          onOpenRfq={openRfqWorkspace}
          onOpenCreateRfq={() => openCreateFlow()}
          hasMore={hasMoreRfqs}
          loadingMore={loadingMoreRfqs}
          onLoadMore={() => {
            setLoadingMoreRfqs(true);
            setRfqLimit((n) => n + 100);
          }}
        />
      );
    }

    if (activeTab === "amendments") {
      return (
        <OperationsAmendmentRequestsView
          rfqs={rfqs}
          onOpenRfq={openRfqWorkspace}
        />
      );
    }

    if (activeTab === "providers") {
      return (
        <OperationsProvidersReadOnlyView
          providers={providers}
          rfqs={rfqs}
        />
      );
    }

    if (activeTab === "clients") {
      return (
        <OperationsClientsReadOnlyView
          clients={clients}
          rfqs={rfqs}
          onCreateRfqForClient={(clientId) => openCreateFlow(clientId)}
          onOpenRfq={openRfqWorkspace}
        />
      );
    }

    if (activeTab === "account") {
      return <OperationsAccountView />;
    }

    return (
      <OperationsDeskView
        rfqs={rfqs}
        clients={clients}
        onCreateRequest={() => openCreateFlow()}
        onViewAllPipeline={() => setSearchParams({ tab: "requests" })}
        onOpenAmendments={() => setSearchParams({ tab: "amendments" })}
        onOpenRfq={openRfqWorkspace}
      />
    );
  };

  return (
    <>
      {renderContent()}

      {createFlowOpen && (
        <OperationsCreateRequestFlow
          clients={clients}
          initialClientId={createInitialClientId}
          onClose={() => {
            setCreateFlowOpen(false);
            setCreateInitialClientId(null);
          }}
          onCreated={(newRfqId) => {
            setCreateFlowOpen(false);
            setCreateInitialClientId(null);
            setSearchParams({ tab: "requests", rfqId: newRfqId });
          }}
        />
      )}
    </>
  );
}
