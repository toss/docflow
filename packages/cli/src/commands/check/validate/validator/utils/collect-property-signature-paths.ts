import { flatMap } from "es-toolkit";
import { isEmpty } from "es-toolkit/compat";
import { Node, PropertySignature, Type } from "ts-morph";

export interface PathOptions {
  prefix?: string;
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
  { prefix = "" }: PathOptions = {}
): string[] {
  return flatMap(properties, prop => {
    const fullPath = joinPath(prefix, prop.getName());
    const nestedProps = getNestedProperties(prop);

    return [fullPath, ...collectPropertySignaturePaths(nestedProps, { prefix: fullPath })];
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
  { prefix = "" }: PathOptions = {}
): string[] {
  return flatMap(properties, prop => {
    const hasOwnJSDoc = !isEmpty(prop.getJsDocs());

    if (hasOwnJSDoc) {
      return collectPropertySignaturePaths([prop], { prefix });
    }

    const fullPath = joinPath(prefix, prop.getName());
    const nestedProps = getNestedProperties(prop);

    return collectSelfDocumentedSignaturePaths(nestedProps, { prefix: fullPath });
  });
}

function joinPath(prefix: string, name: string): string {
  return prefix !== "" ? `${prefix}.${name}` : name;
}

function getNestedProperties(prop: PropertySignature): PropertySignature[] {
  const typeNode = prop.getTypeNode();

  if (Node.isTypeLiteral(typeNode)) {
    return typeNode.getProperties().filter(p => Node.isPropertySignature(p));
  }

  if (Node.isTypeReference(typeNode)) {
    return getDeclaredProperties(prop.getType());
  }

  return [];
}

/**
 * Reads the properties of a named type that must be described where the type is used.
 *
 * A type from a library or from TypeScript itself is not opened. Its properties are not ours to document.
 *
 * @example
 * // interface Options { host: string }   declared in the project
 * getDeclaredProperties(optionsType) // => [host]
 * getDeclaredProperties(responseType) // => []   `Response` comes from the browser types
 */
export function getDeclaredProperties(referencedType: Type): PropertySignature[] {
  const type = referencedType.getNonNullableType();

  for (const symbol of [type.getSymbol(), type.getAliasSymbol()]) {
    if (symbol == null) {
      continue;
    }

    for (const declaration of symbol.getDeclarations().filter(isDeclaredInProject)) {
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
