import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // The same `@/` alias as tsconfig.json, so tests can import server actions.
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
  // Next.js needs `jsx: "preserve"` in tsconfig, so tests that render a component have to be told to compile it.
  oxc: { jsx: { runtime: "automatic" } },
});
