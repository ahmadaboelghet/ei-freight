/**
 * @file src/main.tsx
 * @description Vite entry point.
 */

import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { initSentry } from "./config/sentry";
import "./index.css";

// Initialize Sentry asynchronously so the initial landing bundle stays lightweight
void initSentry();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// Register Cache-First media Service Worker in production so images/SVGs load in 0ms
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    const swUrl = `${import.meta.env.BASE_URL}sw.js`;
    navigator.serviceWorker
      .register(swUrl, { scope: import.meta.env.BASE_URL })
      .catch(() => {
        // Non-blocking: app still works normally without SW
      });
  });
}
