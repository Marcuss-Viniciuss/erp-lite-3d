import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// API_URL é definido no docker-compose (http://backend:8000); localmente cai no padrão.
const target = process.env.API_URL || "http://localhost:8000";

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    proxy: { "/api": { target, changeOrigin: true } },
  },
});
