import { InterfaceDeclaration, MethodSignature, PropertySignature, TypeAliasDeclaration } from "ts-morph";
import { getJSDocPropertyNames } from "../../../../../core/parser/jsdoc/jsdoc-utils.js";
import { ParsedJSDoc } from "../../../../../core/types/parser.types.js";
import { ValidationError } from "../../validate.types.js";
import { collectPropertySignaturePaths } from "./collect-property-signature-paths.js";
import { findMissingDocs } from "./find-missing-docs.js";
import { findUnusedDocs } from "./find-unused-docs.js";

interface Members {
  owner: InterfaceDeclaration | TypeAliasDeclaration;
  properties: PropertySignature[];
  methods?: MethodSignature[];
}

/**
 * Compares the members of an interface or an object type with the `@property` tags of its JSDoc.
 *
 * - A member needs a `@property` tag.
 * - A `@property` tag is unused when the code does not have that member.
 */
export function findMemberTagErrors(
  { properties, methods = [] }: Members,
  parsedJSDoc: ParsedJSDoc
): ValidationError[] {
  const memberPaths = [...collectPropertySignaturePaths(properties), ...methods.map(method => method.getName())];

  const jsDocNames = getJSDocPropertyNames(parsedJSDoc.properties ?? []);

  return [
    ...findMissingDocs({ codeSymbols: memberPaths, jsDocNames, errorType: "missing_property" }),
    ...findUnusedDocs({ codeSymbols: memberPaths, jsDocNames, errorType: "unused_property" }),
  ];
}
