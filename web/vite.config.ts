import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: process.env.VITE_BASE_PATH || "/",
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/@react-three")) return "r3f";
          if (id.includes("node_modules/@react-spring")) return "spring";
          if (id.includes("node_modules/three-stdlib")) return "three-stdlib";
          if (id.includes("node_modules/postprocessing")) return "postprocessing";
          if (id.includes("node_modules/three/examples")) return "three-examples";
          if (id.includes("node_modules/three")) return "three";
          if (id.includes("node_modules/react")) return "react";
          if (id.includes("node_modules/lucide-react")) return "icons";
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      "/api": "http://127.0.0.1:8890",
    },
  },
});
