import { difference } from "es-toolkit";
import { isEmpty } from "es-toolkit/compat";
import { InterfaceDeclaration, MethodSignature, PropertySignature, TypeAliasDeclaration } from "ts-morph";
import { getJSDocPropertyNames } from "../../../../../core/parser/jsdoc/jsdoc-utils.js";
import { ParsedJSDoc } from "../../../../../core/types/parser.types.js";
import { ValidationError } from "../../validate.types.js";
import {
  collectPropertySignaturePaths,
  collectSelfDocumentedSignaturePaths,
  IsCheckedOnItsOwn,
} from "./collect-property-signature-paths.js";
import { findMissingDocs } from "./find-missing-docs.js";
import { findUnusedDocs } from "./find-unused-docs.js";
import { hasPropertyPath } from "./has-property-path.js";

interface Members {
  owner: InterfaceDeclaration | TypeAliasDeclaration;
  properties: PropertySignature[];
  methods?: MethodSignature[];
}

/**
 * Compares the members of an interface or an object type with the `@property` tags of its JSDoc.
 *
 * - A member needs a `@property` tag, unless the generated document already shows a comment for it.
 * - A `@property` tag is unused when the code does not have that member.
 */
export function findMemberTagErrors(
  { owner, properties, methods = [] }: Members,
  parsedJSDoc: ParsedJSDoc,
  isCheckedOnItsOwn: IsCheckedOnItsOwn
): ValidationError[] {
  const memberPaths = [
    ...collectPropertySignaturePaths(properties, { isCheckedOnItsOwn }),
    ...methods.map(method => method.getName()),
  ];
  const pathsWithOwnComment = [
    ...collectSelfDocumentedSignaturePaths(properties, { isCheckedOnItsOwn }),
    ...methods.filter(method => !isEmpty(method.getJsDocs())).map(method => method.getName()),
  ];

  // `build` prints the members with their comments in the signature, unless @signature replaces it.
  const isSignatureFromCode = parsedJSDoc.signature == null;
  const pathsShownWithComment = isSignatureFromCode ? pathsWithOwnComment : [];
  const pathsThatNeedPropertyTag = difference(memberPaths, pathsShownWithComment);

  const jsDocNames = getJSDocPropertyNames(parsedJSDoc.properties ?? []);
  const existsOnType = (jsDocName: string) => hasPropertyPath(owner.getType(), jsDocName.split("."), owner);

  return [
    ...findMissingDocs({ codeSymbols: pathsThatNeedPropertyTag, jsDocNames, errorType: "missing_property" }),
    ...findUnusedDocs({ codeSymbols: memberPaths, jsDocNames, errorType: "unused_property" }).filter(
      error => !existsOnType(error.target)
    ),
  ];
}
