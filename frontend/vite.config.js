import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api": {
        target: "http://51.21.15.38",
        changeOrigin: true,
        secure: false,
      },
    },
  },
});