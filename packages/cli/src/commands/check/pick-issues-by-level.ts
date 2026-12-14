import { isEmpty } from "es-toolkit/compat";
import { CheckRules } from "./check.schema.js";
import { ValidationIssue } from "./validate/validate-exports.js";
import { ValidationError } from "./validate/validate.types.js";

const RULE_BY_ERROR_TYPE: Record<ValidationError["type"], keyof CheckRules> = {
  missing_public: "public",
  missing_param: "param",
  unused_param: "param",
  missing_property: "property",
  unused_property: "property",
  missing_returns: "returns",
  invalid_returns: "returnsType",
  missing_example: "example",
};

export function pickIssuesByLevel(
  issues: ValidationIssue[],
  rules: CheckRules,
  level: "warn" | "error"
): ValidationIssue[] {
  return issues
    .map(issue => ({
      ...issue,
      errors: issue.errors.filter(error => rules[RULE_BY_ERROR_TYPE[error.type]] === level),
    }))
    .filter(issue => !isEmpty(issue.errors));
}
