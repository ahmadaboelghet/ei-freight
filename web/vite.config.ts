import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { sentryVitePlugin } from "@sentry/vite-plugin";
import path from "path";

const sentryAuthToken = process.env.SENTRY_AUTH_TOKEN?.trim();

export default defineConfig({
  base: "./",
  plugins: [
    react(),
    ...(sentryAuthToken
      ? [
          sentryVitePlugin({
            org: process.env.SENTRY_ORG?.trim() || "elnazer",
            project: process.env.SENTRY_PROJECT?.trim() || "spider-web",
            authToken: sentryAuthToken,
            release: {
              name: process.env.VITE_SENTRY_RELEASE?.trim() || undefined,
            },
            sourcemaps: {
              filesToDeleteAfterUpload: ["./dist/**/*.map"],
            },
          }),
        ]
      : []),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    sourcemap: "hidden",
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/react") || id.includes("node_modules/react-dom") || id.includes("node_modules/react-router")) {
            return "react-vendor";
          }
          if (id.includes("node_modules/three")) {
            return "three-vendor";
          }
          if (id.includes("node_modules/@sentry") || id.includes("node_modules/@sentry-internal")) {
            return "sentry";
          }
          if (id.includes("firebase/firestore") || id.includes("@firebase/firestore")) {
            return "firebase-firestore";
          }
          if (
            id.includes("firebase/functions") ||
            id.includes("@firebase/functions") ||
            id.includes("firebase/storage") ||
            id.includes("@firebase/storage")
          ) {
            return "firebase-extras";
          }
          if (
            id.includes("firebase/auth") ||
            id.includes("@firebase/auth") ||
            id.includes("firebase/app") ||
            id.includes("@firebase/app")
          ) {
            return "firebase-core";
          }
        },
      },
    },
  },
  server: {
    port: 3000,
    open: true,
  },
});
