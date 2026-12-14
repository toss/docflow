import { Node, ParameterDeclaration, PropertySignature } from "ts-morph";
import { collectPropertySignaturePaths, getDeclaredProperties } from "./collect-property-signature-paths.js";

export interface ParameterPathEntry {
  name: string;
  paths: string[];
  destructured: boolean;
}

/**
 * Collects dot-separated paths from each function parameter independently.
 * Returns structured entries so callers can handle destructured params appropriately.
 *
 * @example
 * // function connect(options: { host: string; port: number }): string
 * collectParameterPaths(params)
 * // => [{ name: "options", paths: ["options", "options.host", "options.port"], destructured: false }]
 *
 * // function fetch(path: string, { baseUrl }: Options): void
 * collectParameterPaths(params)
 * // => [
 * //   { name: "path", paths: ["path"], destructured: false },
 * //   { name: undefined, paths: ["baseUrl"], destructured: true },
 * // ]
 */
export function collectParameterPaths(parameters: ParameterDeclaration[]): ParameterPathEntry[] {
  return parameters.map(param => {
    const destructured = Node.isObjectBindingPattern(param.getNameNode());
    const properties = getParamProperties(param);

    if (destructured) {
      return { name: param.getName(), paths: collectPropertySignaturePaths(properties), destructured };
    }

    const name = param.getName();
    const paths = [name, ...collectPropertySignaturePaths(properties, { prefix: name })];

    return { name, paths, destructured };
  });
}

function getParamProperties(param: ParameterDeclaration): PropertySignature[] {
  const typeNode = param.getTypeNode();

  if (Node.isTypeLiteral(typeNode)) {
    return typeNode.getProperties().filter(p => Node.isPropertySignature(p));
  }

  if (Node.isTypeReference(typeNode)) {
    return getDeclaredProperties(param.getType());
  }

  return [];
}
