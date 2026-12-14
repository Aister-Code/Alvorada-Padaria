import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import hercules from "@usehercules/vite";
import react from "@vitejs/plugin-react-swc";
import { loadEnv } from "vite";
import { configDefaults, defineConfig } from "vitest/config";
import {
  localHttpsPlugin,
  readLocalHttps,
} from "./scripts/preview/local-https";
import {
  localConvexProxyTarget,
  localConvexSiteProxyTarget,
  localChatMediaProxyPath,
  stripLocalConvexProxyPrefix,
} from "./src/components/providers/convexUrl";

// https://vite.dev/config/
export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const target = localConvexProxyTarget(env.VITE_CONVEX_URL);
  const siteTarget = localConvexSiteProxyTarget(env.VITE_CONVEX_URL);
  const localPreview =
    command === "serve" && mode !== "test" && !!target && !process.env.VITEST;
  const localHttps = localPreview ? readLocalHttps() : null;
  return {
    test: {
      exclude: [
        ...configDefaults.exclude,
        "scripts/preview/local-name.test.mjs",
        "scripts/printing/cashier-agent.test.mjs",
        "scripts/printing/thermal-layout.test.mjs",
      ],
    },
    server: {
      host: "0.0.0.0",
      port: 5173,
      https: localHttps?.options,
      allowedHosts: localHttps ? ["padaria.local", "localhost"] : true,
      proxy: target
        ? {
            "^/__convex(/|$)": {
              target,
              ws: true,
              changeOrigin: true,
              rewrite: stripLocalConvexProxyPrefix,
            },
            ...(siteTarget
              ? {
                  "/__reason_media": {
                    target: siteTarget,
                    changeOrigin: true,
                    rewrite: () => "/operations/reason-media",
                  },
                  [localChatMediaProxyPath]: {
                    target: siteTarget,
                    changeOrigin: true,
                    rewrite: () => "/chat/media",
                  },
                }
              : {}),
          }
        : undefined,
      hmr: {
        overlay: false,
      },
    },
    plugins: [
      localPreview ? localHttpsPlugin(localHttps) : null,
      react(),
      tailwindcss(),
      hercules(),
    ],
    resolve: {
      alias: {
        "@/convex": path.resolve(__dirname, "./convex"),
        "@": path.resolve(__dirname, "./src"),
      },
      dedupe: [
        "react",
        "react-dom",
        "react/jsx-runtime",
        "react/jsx-dev-runtime",
      ],
    },
    build: {
      chunkSizeWarningLimit: 1000,
    },
  };
});
