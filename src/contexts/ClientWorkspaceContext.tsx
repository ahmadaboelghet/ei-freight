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
  hasMoreRfqs: boolean;
  loadingMoreRfqs: boolean;
  loadMoreRfqs: () => void;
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

  const [allRfqs, setAllRfqs] = useState<RfqRecord[]>([]);
  const [loadingRfqs, setLoadingRfqs] = useState(() => Boolean(firebaseUser));
  const [rfqLimit, setRfqLimit] = useState(50);
  const [hasMoreRfqs, setHasMoreRfqs] = useState(false);
  const [loadingMoreRfqs, setLoadingMoreRfqs] = useState(false);
  const [savedDrafts, setSavedDrafts] = useState<SavedClientDraft[]>(() =>
    loadClientDrafts(user?.uid)
  );

  // Reset server page window when active user changes
  useEffect(() => {
    setRfqLimit(50);
    setHasMoreRfqs(false);
    setLoadingMoreRfqs(false);
  }, [user?.uid]);

  // Single shared RFQs subscription (routes !auth.currentUser to in-memory demoStore)
  useEffect(() => {
    if (!user?.uid) {
      setAllRfqs([]);
      setLoadingRfqs(false);
      setHasMoreRfqs(false);
      setLoadingMoreRfqs(false);
      return;
    }

    if (rfqLimit === 50) {
      setLoadingRfqs(Boolean(firebaseUser));
    }
    const unsub = subscribeToRfqs(
      (data) => {
        setAllRfqs(data);
        setLoadingRfqs(false);
        setLoadingMoreRfqs(false);
      },
      undefined,
      user.uid,
      rfqLimit,
      (meta) => {
        setHasMoreRfqs(meta.hasMore);
      }
    );
    return unsub;
  }, [firebaseUser, user?.uid, rfqLimit]);

  const loadMoreRfqs = useCallback(() => {
    setLoadingMoreRfqs(true);
    setRfqLimit((prev) => prev + 50);
  }, []);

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
    if (!user?.uid) return [];
    return allRfqs.filter(
      (r) => r.client === user.uid || (user.email && r.clientName === user.email)
    );
  }, [allRfqs, user]);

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
      hasMoreRfqs,
      loadingMoreRfqs,
      loadMoreRfqs,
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
      hasMoreRfqs,
      loadingMoreRfqs,
      loadMoreRfqs,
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
