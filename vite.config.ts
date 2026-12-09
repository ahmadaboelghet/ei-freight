import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  base: "./",
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/react") || id.includes("node_modules/react-dom") || id.includes("node_modules/react-router")) {
            return "react-vendor";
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
