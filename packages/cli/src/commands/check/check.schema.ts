import { z } from "zod";

const ruleLevelSchema = z.enum(["off", "warn", "error"]);

const checkRulesSchema = z
  .object({
    public: ruleLevelSchema.default("error").describe("Export that has no @public"),
    param: ruleLevelSchema.default("error").describe("Missing or unused @param"),
    property: ruleLevelSchema.default("error").describe("Missing or unused @property"),
    returns: ruleLevelSchema.default("error").describe("Function that has no @returns"),
    // The type in the JSDoc is compared as text, so a shorter way to write the same type looks different.
    returnsType: ruleLevelSchema.default("warn").describe("@returns type that is different from the code"),
    example: ruleLevelSchema.default("warn").describe("Public function that has no @example"),
  })
  .default({});

export type CheckRules = z.output<typeof checkRulesSchema>;

export const checkConfigSchema = z
  .object({
    entryPoints: z.array(z.string()).optional().describe("Entry points to check"),
    rules: checkRulesSchema.describe(
      "Level of each rule: off, warn (exit code does not change), or error (exit code 1)"
    ),
  })
  .default({});
