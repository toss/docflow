import { defineConfig } from "tsdown";

export default defineConfig({
  entry: ["src/index.ts", "src/cli.ts"],
  format: "esm",
  outDir: "dist",
  clean: true,
  unbundle: true,
  exports: true,
  inputOptions: {
    resolve: {
      // Resolve the "#*" imports of package.json to the source files while building.
      conditionNames: ["source"],
    },
  },
});
