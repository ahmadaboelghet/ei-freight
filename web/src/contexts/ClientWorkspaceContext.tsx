/**
 * @file src/contexts/ClientWorkspaceContext.tsx
 * @description Single Source of Truth for the authenticated Client Workspace.
 *              Eliminates duplicate Firestore listeners across AppLayout, ClientDashboard,
 *              Home, and My Requests:
 *                - 1 shared real-time `/notifications` listener (instead of 2–3)
 *                - 1 shared real-time `/rfqs` listener scoped to `client == uid`
 *                - 1 shared `/locations` master listener enriching `portAirportService`
 *                - Memoized quota, savings, drafts & idle chunk prefetching
 */

import React, {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useAuth } from "./AuthContext";
import { RfqRecord } from "../types/domain";
import {
  INITIAL_SEEDED_RFQS,
  subscribeToLocations,
  subscribeToRfqs,
} from "../services/rfqService";
import { registerMasterLocations } from "../services/portAirportService";
import { ClientLiveNotification } from "../pages/dashboard/client/home/clientHome.types";
import {
  ClientMonthlyQuota,
  computeClientMonthlyQuota,
  computeClientValidSavings,
  loadClientDrafts,
  SavedClientDraft,
  useClientNotifications,
  ValidSavingsResult,
} from "../pages/dashboard/client/shared/clientLogic";
import { scheduleClientIdlePrefetch } from "../utils/prefetch";

interface ClientWorkspaceContextValue {
  isRealAccount: boolean;
  allRfqs: RfqRecord[];
  clientRfqs: RfqRecord[];
  loadingRfqs: boolean;
  notifications: ClientLiveNotification[];
  unreadCount: number;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  savedDrafts: SavedClientDraft[];
  reloadDrafts: () => void;
  quota: ClientMonthlyQuota;
  allTimeSavings: ValidSavingsResult;
}

const ClientWorkspaceContext =
  createContext<ClientWorkspaceContextValue | null>(null);

export function ClientWorkspaceProvider({ children }: { children: ReactNode }) {
  const { user, firebaseUser } = useAuth();
  const isRealAccount = Boolean(firebaseUser);

  const [allRfqs, setAllRfqs] = useState<RfqRecord[]>(() =>
    firebaseUser ? [] : INITIAL_SEEDED_RFQS
  );
  const [loadingRfqs, setLoadingRfqs] = useState(() => Boolean(firebaseUser));
  const [savedDrafts, setSavedDrafts] = useState<SavedClientDraft[]>(() =>
    loadClientDrafts(user?.uid)
  );

  // Single shared RFQs subscription
  useEffect(() => {
    if (!firebaseUser || !user?.uid) {
      setAllRfqs(INITIAL_SEEDED_RFQS);
      setLoadingRfqs(false);
      return;
    }

    setLoadingRfqs(true);
    const unsub = subscribeToRfqs(
      (data) => {
        setAllRfqs(data);
        setLoadingRfqs(false);
      },
      undefined,
      user.uid
    );
    return unsub;
  }, [firebaseUser, user?.uid]);

  // Single shared Master Locations subscription
  useEffect(() => {
    const unsub = subscribeToLocations((locs) => {
      registerMasterLocations(locs);
    });
    return unsub;
  }, []);

  // Warm lazy Client tab chunks during browser idle time for 0ms tab switches
  useEffect(() => {
    return scheduleClientIdlePrefetch();
  }, []);

  // Reload drafts when active user changes
  useEffect(() => {
    setSavedDrafts(loadClientDrafts(user?.uid));
  }, [user?.uid]);

  const reloadDrafts = useCallback(() => {
    setSavedDrafts(loadClientDrafts(user?.uid));
  }, [user?.uid]);

  // Single shared Notifications subscription (shared by Top Header, Home & My Requests)
  const {
    notifications,
    unreadCount,
    markOneRead: markNotificationRead,
    markAllRead: markAllNotificationsRead,
  } = useClientNotifications(user?.uid, !isRealAccount);

  const clientRfqs = useMemo(() => {
    if (isRealAccount) {
      if (!user?.uid) return [];
      return allRfqs.filter(
        (r) => r.client === user.uid || r.clientName === user.email
      );
    }

    const list = allRfqs.filter((r) => {
      if (user?.email && r.client === user.uid) return true;
      const comp = (r.clientCompany || "").toLowerCase();
      const name = (r.clientName || "").toLowerCase();
      return (
        r.client === "client-atlas" ||
        comp.includes("atlas") ||
        name.includes("nour") ||
        r.id.startsWith("REQ-P-") ||
        r.id === "RFQ-1048"
      );
    });
    return list.length > 0
      ? list
      : INITIAL_SEEDED_RFQS.filter(
          (r) => r.client === "client-atlas" || r.id === "RFQ-1048"
        );
  }, [allRfqs, user, isRealAccount]);

  const quota = useMemo(
    () => computeClientMonthlyQuota(user, clientRfqs, isRealAccount),
    [user, clientRfqs, isRealAccount]
  );

  const allTimeSavings = useMemo(
    () => computeClientValidSavings(clientRfqs, "all"),
    [clientRfqs]
  );

  const value = useMemo<ClientWorkspaceContextValue>(
    () => ({
      isRealAccount,
      allRfqs,
      clientRfqs,
      loadingRfqs,
      notifications,
      unreadCount,
      markNotificationRead,
      markAllNotificationsRead,
      savedDrafts,
      reloadDrafts,
      quota,
      allTimeSavings,
    }),
    [
      isRealAccount,
      allRfqs,
      clientRfqs,
      loadingRfqs,
      notifications,
      unreadCount,
      markNotificationRead,
      markAllNotificationsRead,
      savedDrafts,
      reloadDrafts,
      quota,
      allTimeSavings,
    ]
  );

  return (
    <ClientWorkspaceContext.Provider value={value}>
      {children}
    </ClientWorkspaceContext.Provider>
  );
}

export function useClientWorkspace(): ClientWorkspaceContextValue {
  const ctx = useContext(ClientWorkspaceContext);
  if (!ctx) {
    throw new Error(
      "useClientWorkspace() must be used inside <ClientWorkspaceProvider>."
    );
  }
  return ctx;
}
