import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    // Resolve the "#*" imports of package.json to the source files, not to the built files.
    conditions: ["source"],
  },
});
