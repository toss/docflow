import { z } from "zod";
import { buildConfigSchema } from "../commands/build/build.schema.js";
import { generateConfigSchema } from "../commands/generate/generate.schema.js";
import { checkConfigSchema } from "../commands/check/check.schema.js";

export const configSchema = z.object({
  project: z.object({
    root: z.string().describe("Project root directory"),
    packageManager: z.enum(["yarn", "pnpm", "npm"]).describe("Package manager"),
    workspace: z.object({
      include: z.array(z.string()).describe("Package patterns to include in build"),
      exclude: z.array(z.string()).describe("Package patterns to exclude from build").default([]),
    }),
  }),
  commands: z.object({
    build: buildConfigSchema,
    check: checkConfigSchema,
    generate: generateConfigSchema,
  }),
  plugins: z
    .array(
      z.object({
        name: z.string().describe("Plugin name"),
        plugin: z.function().describe("Plugin factory function that returns plugin instance"),
        options: z.record(z.any()).optional().describe("Plugin options"),
      })
    )
    .optional()
    .default([]),
});

/**
 * @public
 * @kind type
 * @category Configuration
 * @name Config
 * @description
 * Type for Docflow configuration files. Includes project settings, command settings, and plugin settings.
 *
 * @property {object} project Project configuration information
 * @property {string} project.root Project root directory
 * @property {"yarn" | "pnpm" | "npm"} project.packageManager Package manager to use
 * @property {object} project.workspace Workspace configuration
 * @property {string[]} project.workspace.include Package patterns to include in build
 * @property {string[]} project.workspace.exclude Package patterns to exclude from build
 * @property {object} commands Command settings
 * @property {object} commands.build Build command settings
 * @property {object} commands.check Check command settings
 * @property {string[]} [commands.check.entryPoints] Entry point files to check. Read from package.json when not set
 * @property {object} [commands.check.rules] Level of each rule: "off", "warn" (the exit code does not change) or "error" (exit code 1). The rules are public, param, property, returns and example
 * @property {object} commands.generate Generate command settings
 * @property {object[]} [plugins] Plugin settings
 * @property {string} plugins.name Plugin name
 * @property {function} plugins.plugin Factory function that returns plugin instance
 * @property {object} [plugins.options] Plugin options
 */
export type Config = z.input<typeof configSchema>;

export type ResolvedConfig = z.output<typeof configSchema>;
