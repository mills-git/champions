import { defineConfig } from "vitest/config";

/** Next.js needs `jsx: "preserve"` in tsconfig, so tests that render a component have to be told to compile it. */
export default defineConfig({ oxc: { jsx: { runtime: "automatic" } } });
