import { isEmpty } from "es-toolkit/compat";
import path from "path";
import { ExportDeclaration } from "../../../core/types/parser.types.js";
import { isMissingExample } from "./validate-example.js";
import { validate } from "./validate-jsdoc.js";
import { validatePublic } from "./validate-public.js";
import { ValidationError } from "./validate.types.js";

export interface ValidationIssue {
  exportDeclaration: ExportDeclaration;
  relativePath: string;
  errors: ValidationError[];
}

export interface PackageValidationResult {
  issues: ValidationIssue[];
}

export function validateExports(exportDeclarations: ExportDeclaration[], projectRoot: string): PackageValidationResult {
  const issues = exportDeclarations
    .map(target => ({
      exportDeclaration: target,
      relativePath: path.relative(projectRoot, target.filePath),
      errors: findErrors(target),
    }))
    .filter(issue => !isEmpty(issue.errors));

  return { issues };
}

function findErrors(target: ExportDeclaration): ValidationError[] {
  const isPublic = validatePublic(target.declaration);

  if (!isPublic) {
    return [{ type: "missing_public", target: target.symbolName }];
  }

  const tagErrors = validate(target.declaration).errors;
  const exampleErrors: ValidationError[] = isMissingExample(target.declaration)
    ? [{ type: "missing_example", target: target.symbolName }]
    : [];

  return [...tagErrors, ...exampleErrors];
}
