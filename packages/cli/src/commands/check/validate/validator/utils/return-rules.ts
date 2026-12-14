import { isEmpty } from "es-toolkit/compat";
import { Type } from "ts-morph";

// An async function that gives nothing back has the type Promise<void>.
const TYPES_THAT_RETURN_NOTHING = ["void", "undefined", "never", "Promise<void>", "Promise<undefined>"];

const TYPES_THAT_MEAN_NO_VALUE = ["void", "undefined"];

export function returnsNothing(returnType: Type | undefined): boolean {
  return TYPES_THAT_RETURN_NOTHING.includes(returnType?.getText() ?? "");
}

/**
 * Compares the type written in `@returns` with the return type in the code.
 * Returns a message when they are different, and null when there is nothing to report.
 *
 * @example
 * describeReturnTypeMismatch("string", numberType) // => "Expected string, got number"
 * describeReturnTypeMismatch("string", stringType) // => null
 * describeReturnTypeMismatch("", numberType) // => null   "@returns The result" has no type to compare
 */
export function describeReturnTypeMismatch(jsDocType: string, codeType: Type | undefined): string | null {
  if (isEmpty(jsDocType) || codeType == null) {
    return null;
  }

  const codeTypeText = codeType.getText();

  // `any` mostly means that TypeScript could not read a type, for example one from a package.
  const hasUnreadPart = /\bany\b/.test(codeTypeText);
  if (hasUnreadPart) {
    return null;
  }

  return isSameType(jsDocType, codeTypeText) ? null : `Expected ${jsDocType}, got ${codeTypeText}`;
}

function isSameType(jsDocTypeText: string, codeTypeText: string): boolean {
  const jsDocType = normalizeTypeText(jsDocTypeText);
  const codeType = normalizeTypeText(codeTypeText);
  const bothMeanNoValue = TYPES_THAT_MEAN_NO_VALUE.includes(jsDocType) && TYPES_THAT_MEAN_NO_VALUE.includes(codeType);

  return jsDocType === codeType || bothMeanNoValue;
}

// `import("/abs/path").Result<  string >` -> `Result< string >`
function normalizeTypeText(typeText: string): string {
  return typeText
    .replace(/import\([^)]+\)\./g, "")
    .replace(/\s+/g, " ")
    .trim();
}
