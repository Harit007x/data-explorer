import path from "path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig, loadEnv } from "vite"

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "")
  return {
  // The API's CORS allows exactly this origin, so the port is fixed: if it is
  // busy, fail to start rather than silently move to another port whose every
  // API call is then rejected.
  server: { port: Number(env.PORT) || 5173, strictPort: true },
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      // `@ds/…` is the design system: the Skita kit.
      "@ds": path.resolve(__dirname, "./src/design-systems/skita"),
      "@": path.resolve(__dirname, "./src"),
    },
  },
  }
})
