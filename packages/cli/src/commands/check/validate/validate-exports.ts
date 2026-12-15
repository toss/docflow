import { uniqBy } from "es-toolkit";
import { isEmpty } from "es-toolkit/compat";
import path from "path";
import { Node } from "ts-morph";
import { getJSDoc, hasJSDocTag } from "#core/parser/jsdoc/jsdoc-utils";
import { ExportDeclaration } from "#core/types/parser.types";
import { isMissingExample } from "./validate-example.js";
import { validate } from "./validate-jsdoc.js";
import { validatePublic } from "./validate-public.js";
import { ValidationError } from "./validate.types.js";
import { IsCheckedOnItsOwn } from "./validator/utils/collect-property-signature-paths.js";
import { getOverloadSignatures } from "./validator/utils/function-signatures.js";

export interface ValidationIssue {
  exportDeclaration: ExportDeclaration;
  relativePath: string;
  errors: ValidationError[];
}

export interface PackageValidationResult {
  issues: ValidationIssue[];
}

export function validateExports(exportDeclarations: ExportDeclaration[], projectRoot: string): PackageValidationResult {
  const targets = uniqBy(exportDeclarations.map(useDocumentedOverload), target => target.declaration);
  const isCheckedOnItsOwn = createIsCheckedOnItsOwn(targets);

  const issues = targets
    .map(target => ({
      exportDeclaration: target,
      relativePath: path.relative(projectRoot, getReportedFilePath(target)),
      errors: findErrors(target, isCheckedOnItsOwn),
    }))
    .filter(issue => !isEmpty(issue.errors));

  return { issues };
}

function getReportedFilePath({ declaration, filePath }: ExportDeclaration): string {
  const declarationFile = declaration.getSourceFile();

  // A file of a library is not the user's to edit, so the file that re-exports it is reported.
  return declarationFile.isInNodeModules() ? filePath : declarationFile.getFilePath();
}

function findErrors(target: ExportDeclaration, isCheckedOnItsOwn: IsCheckedOnItsOwn): ValidationError[] {
  const isPublic = validatePublic(target.declaration);

  if (!isPublic) {
    return [{ type: "missing_public", target: target.symbolName }];
  }

  const tagErrors = validate(target.declaration, isCheckedOnItsOwn).errors;
  const exampleErrors: ValidationError[] = isMissingExample(target.declaration)
    ? [{ type: "missing_example", target: target.symbolName }]
    : [];

  return [...tagErrors, ...exampleErrors];
}

function createIsCheckedOnItsOwn(targets: ExportDeclaration[]): IsCheckedOnItsOwn {
  const checkedDeclarations = new Set<Node>(targets.map(target => target.declaration));

  return declaration => checkedDeclarations.has(declaration);
}

// An overloaded function has several declarations and one JSDoc. Checks the declaration that has it.
function useDocumentedOverload(target: ExportDeclaration): ExportDeclaration {
  if (!Node.isFunctionDeclaration(target.declaration)) {
    return target;
  }

  const signatures = getOverloadSignatures(target.declaration);
  // With no JSDoc on any of them, every declaration gives the same first one, so the function is reported one time.
  const [firstSignature = target.declaration] = signatures;
  const documentedSignature =
    signatures.find(signature => hasJSDocTag(signature, "public")) ??
    signatures.find(signature => getJSDoc(signature) != null) ??
    firstSignature;

  return { ...target, declaration: documentedSignature };
}
