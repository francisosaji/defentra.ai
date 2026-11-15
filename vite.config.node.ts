import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsConfigPaths from "vite-tsconfig-paths";
import { HSTS_HEADER, SECURITY_HEADERS } from "./src/lib/security-headers";

const securityHeaders = { ...SECURITY_HEADERS, "Strict-Transport-Security": HSTS_HEADER };

/** Node/Hostinger production build. Use `npm run build:node`. */
export default defineConfig({
  server: { host: true, port: Number(process.env.PORT) || 3000, headers: securityHeaders },
  preview: { headers: securityHeaders },
  plugins: [
    tsConfigPaths(),
    tailwindcss(),
    tanstackStart({ target: "node-server" }),
    viteReact(),
  ],
});
