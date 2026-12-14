import { flatMap } from "es-toolkit";
import { isEmpty } from "es-toolkit/compat";
import { Node, PropertySignature, Type } from "ts-morph";

/**
 * Says if a type is checked as a declaration of its own.
 * The properties of such a type are described there, so they are not asked for again where the type is used.
 */
export type IsCheckedOnItsOwn = (declaration: Node) => boolean;

export const NOTHING_IS_CHECKED_ON_ITS_OWN: IsCheckedOnItsOwn = () => false;

export interface PathOptions {
  prefix?: string;
  isCheckedOnItsOwn?: IsCheckedOnItsOwn;
}

/**
 * Collects the dot-separated path of each property, and of the properties below it.
 * Descends into nested type literals and type references to produce paths like "address.street".
 *
 * @example
 * // interface User { name: string; address: { street: string; city: string } }
 * collectPropertySignaturePaths(userProperties) // => ["name", "address", "address.street", "address.city"]
 * collectPropertySignaturePaths(userProperties, { prefix: "user" }) // => ["user.name", "user.address", ...]
 */
export function collectPropertySignaturePaths(
  properties: PropertySignature[],
  { prefix = "", isCheckedOnItsOwn = NOTHING_IS_CHECKED_ON_ITS_OWN }: PathOptions = {}
): string[] {
  const isCheckedBelow = alsoCheckingTheirType(properties, isCheckedOnItsOwn);

  return flatMap(properties, prop => {
    const fullPath = joinPath(prefix, prop.getName());
    const nestedProps = getNestedProperties(prop, isCheckedBelow);

    return [
      fullPath,
      ...collectPropertySignaturePaths(nestedProps, { prefix: fullPath, isCheckedOnItsOwn: isCheckedBelow }),
    ];
  });
}

/**
 * Collects the paths of properties that have a JSDoc block of their own.
 * Such a property covers everything below it, so the nested paths are included too.
 *
 * @example
 * // interface Options { /** The host. *\/ host: string; db: { /** The port. *\/ port: number; name: string } }
 * collectSelfDocumentedSignaturePaths(properties) // => ["host", "db.port"]
 */
export function collectSelfDocumentedSignaturePaths(
  properties: PropertySignature[],
  { prefix = "", isCheckedOnItsOwn = NOTHING_IS_CHECKED_ON_ITS_OWN }: PathOptions = {}
): string[] {
  const isCheckedBelow = alsoCheckingTheirType(properties, isCheckedOnItsOwn);

  return flatMap(properties, prop => {
    const hasOwnJSDoc = !isEmpty(prop.getJsDocs());

    if (hasOwnJSDoc) {
      return collectPropertySignaturePaths([prop], { prefix, isCheckedOnItsOwn });
    }

    const fullPath = joinPath(prefix, prop.getName());
    const nestedProps = getNestedProperties(prop, isCheckedBelow);

    return collectSelfDocumentedSignaturePaths(nestedProps, { prefix: fullPath, isCheckedOnItsOwn: isCheckedBelow });
  });
}

/**
 * Below some properties, the type that holds them counts as checked, so it is not opened again.
 * This stops a type that refers to itself, like `interface TreeNode { parent?: TreeNode }`.
 */
function alsoCheckingTheirType(
  properties: PropertySignature[],
  isCheckedOnItsOwn: IsCheckedOnItsOwn
): IsCheckedOnItsOwn {
  // The properties are in an interface, or in the object type of a type alias.
  const holder = properties[0]?.getParent();
  const holdingType = Node.isTypeLiteral(holder) ? holder.getParent() : holder;

  if (holdingType == null) {
    return isCheckedOnItsOwn;
  }

  return declaration => declaration === holdingType || isCheckedOnItsOwn(declaration);
}

function joinPath(prefix: string, name: string): string {
  return prefix !== "" ? `${prefix}.${name}` : name;
}

function getNestedProperties(prop: PropertySignature, isCheckedOnItsOwn: IsCheckedOnItsOwn): PropertySignature[] {
  const typeNode = prop.getTypeNode();

  if (Node.isTypeLiteral(typeNode)) {
    return typeNode.getProperties().filter(p => Node.isPropertySignature(p));
  }

  if (Node.isTypeReference(typeNode)) {
    return getDeclaredProperties(prop.getType(), isCheckedOnItsOwn);
  }

  return [];
}

/**
 * Reads the properties of a named type that must be described where the type is used.
 *
 * Two kinds of type are not opened:
 * - A type from a library or from TypeScript itself. Its properties are not ours to document.
 * - A type that is checked on its own. Its properties are described there.
 *
 * @example
 * // interface Options { host: string }   declared in the project, used only by one function
 * getDeclaredProperties(optionsType) // => [host]
 * getDeclaredProperties(responseType) // => []   `Response` comes from the browser types
 */
export function getDeclaredProperties(
  referencedType: Type,
  isCheckedOnItsOwn: IsCheckedOnItsOwn = NOTHING_IS_CHECKED_ON_ITS_OWN
): PropertySignature[] {
  const type = referencedType.getNonNullableType();
  const isDescribedHere = (declaration: Node) => isDeclaredInProject(declaration) && !isCheckedOnItsOwn(declaration);

  for (const symbol of [type.getSymbol(), type.getAliasSymbol()]) {
    if (symbol == null) {
      continue;
    }

    for (const declaration of symbol.getDeclarations().filter(isDescribedHere)) {
      if (Node.isInterfaceDeclaration(declaration)) {
        return declaration.getProperties().filter(p => Node.isPropertySignature(p));
      }

      if (Node.isTypeAliasDeclaration(declaration)) {
        const aliasTypeNode = declaration.getTypeNode();
        if (Node.isTypeLiteral(aliasTypeNode)) {
          return aliasTypeNode.getProperties().filter(p => Node.isPropertySignature(p));
        }
      }
    }
  }

  return [];
}

function isDeclaredInProject(declaration: Node): boolean {
  const sourceFile = declaration.getSourceFile();
  const program = sourceFile.getProject().getProgram().compilerObject;
  const isTypeScriptLibrary = program.isSourceFileDefaultLibrary(sourceFile.compilerNode);

  return !isTypeScriptLibrary && !sourceFile.isFromExternalLibrary() && !sourceFile.isInNodeModules();
}
