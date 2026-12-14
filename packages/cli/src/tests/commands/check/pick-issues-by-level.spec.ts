import { describe, it, expect } from "vitest";
import { checkConfigSchema } from "../../../commands/check/check.schema.js";
import { pickIssuesByLevel } from "../../../commands/check/pick-issues-by-level.js";
import { ValidationIssue } from "../../../commands/check/validate/validate-exports.js";
import { ValidationError } from "../../../commands/check/validate/validate.types.js";

function createIssue(errors: ValidationError[]): ValidationIssue {
  return { exportDeclaration: {} as ValidationIssue["exportDeclaration"], relativePath: "src/index.ts", errors };
}

const MISSING_PUBLIC: ValidationError = { type: "missing_public", target: "foo" };
const UNUSED_PARAM: ValidationError = { type: "unused_param", target: "a" };
const INVALID_RETURNS: ValidationError = { type: "invalid_returns", target: "returns" };

describe("pickIssuesByLevel", () => {
  it("should use error for every rule by default", () => {
    const { rules } = checkConfigSchema.parse({});
    const issues = [createIssue([MISSING_PUBLIC, UNUSED_PARAM, INVALID_RETURNS])];

    expect(pickIssuesByLevel(issues, rules, "error")).toEqual(issues);
    expect(pickIssuesByLevel(issues, rules, "warn")).toEqual([]);
  });

  it("should move a rule to warnings when its level is warn", () => {
    const { rules } = checkConfigSchema.parse({ rules: { public: "warn" } });
    const issues = [createIssue([MISSING_PUBLIC])];

    expect(pickIssuesByLevel(issues, rules, "error")).toEqual([]);
    expect(pickIssuesByLevel(issues, rules, "warn")).toEqual(issues);
  });

  it("should drop a rule when its level is off", () => {
    const { rules } = checkConfigSchema.parse({ rules: { returnsType: "off" } });
    const issues = [createIssue([INVALID_RETURNS])];

    expect(pickIssuesByLevel(issues, rules, "error")).toEqual([]);
    expect(pickIssuesByLevel(issues, rules, "warn")).toEqual([]);
  });
});
