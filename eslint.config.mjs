import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

// DEC-CATALOGO-221: inspect handwritten code without rewriting runtime files.
export default tseslint.config(
  {
    ignores: [
      "node_modules/**",
      "dist/**",
      "dist-ssr/**",
      ".convex/**",
      "convex/_generated/**",
    ],
  },
  {
    files: ["**/*.{js,mjs,cjs,ts,tsx}"],
    extends: [js.configs.recommended],
    languageOptions: { ecmaVersion: "latest" },
  },
  {
    files: ["**/*.{ts,tsx}"],
    extends: tseslint.configs.recommended,
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    languageOptions: { globals: globals.browser },
    plugins: { "react-hooks": reactHooks },
    rules: reactHooks.configs.recommended.rules,
  },
  { ...reactRefresh.configs.vite, files: ["src/**/*.tsx"] },
  {
    files: [
      "convex/**/*.{ts,js}",
      "scripts/**/*.{mjs,js,ts}",
      "*.{mjs,js,ts}",
      "src/**/*.test.{ts,tsx}",
    ],
    languageOptions: { globals: globals.node },
  },
  {
    files: ["public/alvorada-sw.js"],
    languageOptions: { globals: globals.serviceworker },
  },
);
