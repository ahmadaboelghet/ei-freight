/**
 * @file src/App.tsx
 * @description Root component — sets up React Router with lazy route-level code splitting
 *              so the public Landing Page loads fast without downloading Dashboard or RFQ chunks.
 */

import React, { Suspense, lazy, useEffect } from "react";
import { HashRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AuthProvider } from "./contexts/AuthContext";
import { LanguageProvider } from "./contexts/LanguageContext";
import { ErrorBoundary } from "./components/ui/ErrorBoundary";
import { ProtectedRoute } from "./components/layout/ProtectedRoute";
import { LandingPage } from "./pages/landing/LandingPage";

// Lazy-loaded authenticated workspace chunks (loaded on-demand after sign-in)
const AppLayout = lazy(() =>
  import("./components/layout/AppLayout").then((m) => ({ default: m.AppLayout }))
);
const DashboardPage = lazy(() =>
  import("./pages/dashboard/DashboardPage").then((m) => ({
    default: m.DashboardPage,
  }))
);
const NewShipmentPage = lazy(() =>
  import("./pages/shipments/NewShipmentPage").then((m) => ({
    default: m.NewShipmentPage,
  }))
);

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function RouteLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#061429]">
      <div className="w-8 h-8 rounded-full border-2 border-white/20 border-t-[#3b82f6] animate-spin" />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LanguageProvider>
        <AuthProvider>
          <HashRouter>
            <ScrollToTop />
            <Suspense fallback={<RouteLoader />}>
              <Routes>
              {/* Public routes */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/landing" element={<LandingPage />} />
              <Route
                path="/login"
                element={<LandingPage initialAuthView="signin" />}
              />
              <Route
                path="/register"
                element={<LandingPage initialAuthView="register" />}
              />
              <Route
                path="/signup"
                element={<LandingPage initialAuthView="register" />}
              />
              <Route
                path="/forgot-password"
                element={<LandingPage initialAuthView="forgot_password" />}
              />
              <Route
                path="/reset-password"
                element={<LandingPage initialAuthView="reset_password" />}
              />
              <Route
                path="/link-expired"
                element={<LandingPage initialAuthView="link_expired" />}
              />

              {/* Protected routes — require authentication */}
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <AppLayout>
                      <DashboardPage />
                    </AppLayout>
                  </ProtectedRoute>
                }
              />

              <Route
                path="/shipments/new"
                element={
                  <ProtectedRoute roles={["client", "staff", "admin"]}>
                    <NewShipmentPage />
                  </ProtectedRoute>
                }
              />

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </HashRouter>
      </AuthProvider>
    </LanguageProvider>
    </ErrorBoundary>
  );
}
