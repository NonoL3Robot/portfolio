import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    // Same origin in dev, as in production: no CORS to configure.
    proxy: {
      "/api": "http://localhost:3000",
    },
  },
});
