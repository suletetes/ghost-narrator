import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      "**/node_modules/**",
      "**/.next/**",
      "**/dist/**",
      "**/cdk.out/**",
      "**/coverage/**",
      // Local agent task folders (gitignored) hold checkouts and logs, not project source.
      ".agents/**",
      // Usher fixtures include a deliberately broken file that the lint must report as unparseable.
      "apps/usher/test/fixtures/**",
    ],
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
    // core is pure: no Node I/O, React or AWS SDK (projectionist-core NFR, PC-T01).
    files: ["core/src/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            { group: ["node:*", "fs", "path", "child_process"], message: "core/src has no I/O." },
            { group: ["react", "react-dom", "@aws-sdk/*"], message: "core/src is framework free." },
          ],
        },
      ],
    },
  },
  {
    // The validate:vtt entry reads a file, so it is the one core file allowed to use Node I/O.
    files: ["core/src/webvtt/cli.ts"],
    languageOptions: { globals: { process: "readonly", console: "readonly" } },
    rules: { "no-restricted-imports": "off" },
  },
  {
    // Stitch reference screens ship a browser script and a CommonJS Tailwind config.
    files: ["stitch_ghostnarrator/assets/stitch.js"],
    languageOptions: {
      globals: { document: "readonly", window: "readonly", Element: "readonly" },
    },
  },
  {
    files: ["stitch_ghostnarrator/assets/tailwind.config.cjs"],
    languageOptions: { globals: { module: "writable" } },
    rules: { "@typescript-eslint/no-require-imports": "off" },
  },
  {
    // On-demand browser measurement scripts run callbacks inside the page.
    files: ["scripts/measure-responsive.mjs", "scripts/measure-focus.mjs"],
    languageOptions: {
      globals: {
        document: "readonly",
        window: "readonly",
        getComputedStyle: "readonly",
        innerWidth: "readonly",
        innerHeight: "readonly",
      },
    },
  },
  {
    // Node 22 global fetch, needed only by the price retrieval script.
    files: ["evidence/runs/2026-11-12-price-retrieval/extract.mjs"],
    languageOptions: { globals: { fetch: "readonly" } },
  },
);
