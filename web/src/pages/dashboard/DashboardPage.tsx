/**
 * @file src/pages/dashboard/DashboardPage.tsx
 * @description Master Dashboard Dispatcher — automatically renders the appropriate
 *              dashboard view based on user role (Client, Provider, Operations, Admin)
 *              matching the EI Freight prototype architecture.
 */

import React, { Suspense, lazy } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { ClientHomeLoadingSkeleton } from "./client/shared/ClientSystemStates";

const ClientDashboard = lazy(() =>
  import("./ClientDashboard").then((m) => ({ default: m.ClientDashboard }))
);
const ProviderDashboard = lazy(() =>
  import("./ProviderDashboard").then((m) => ({ default: m.ProviderDashboard }))
);
const OperationsDashboard = lazy(() =>
  import("./OperationsDashboard").then((m) => ({
    default: m.OperationsDashboard,
  }))
);
const AdminDashboard = lazy(() =>
  import("./AdminDashboard").then((m) => ({ default: m.AdminDashboard }))
);

export function DashboardPage() {
  const { user } = useAuth();

  const role = user?.role;
  const internalRole = user?.internalRole;

  let content: React.ReactNode;
  if (role === "admin" || internalRole === "super_admin") {
    content = <AdminDashboard />;
  } else if (role === "staff" || internalRole === "operations") {
    content = <OperationsDashboard />;
  } else if (role === "provider") {
    content = <ProviderDashboard />;
  } else {
    content = <ClientDashboard />;
  }

  return <Suspense fallback={<ClientHomeLoadingSkeleton />}>{content}</Suspense>;
}
