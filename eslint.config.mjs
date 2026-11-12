import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: ["**/node_modules/**", "**/.next/**", "**/dist/**", "**/cdk.out/**", "**/coverage/**"],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["**/*.mjs", "**/*.js"],
    languageOptions: {
      globals: {
        process: "readonly",
        console: "readonly",
      },
    },
  },
  {
    // Node 22 global fetch, needed only by the price retrieval script.
    files: ["evidence/runs/2026-11-12-price-retrieval/extract.mjs"],
    languageOptions: { globals: { fetch: "readonly" } },
  },
);
