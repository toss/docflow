import { BindingElement, Node, ParameterDeclaration, PropertySignature } from "ts-morph";
import { collectPropertySignaturePaths, getDeclaredProperties } from "./collect-property-signature-paths.js";

export interface ParameterPathEntry {
  name: string;
  paths: string[];
  destructured: boolean;
  bindings: DestructuredBinding[];
}

export interface DestructuredBinding {
  name: string;
  /** The name itself, then the paths below it, for example ["options", "options.host"]. */
  paths: string[];
  isRest: boolean;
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
 * //   { name: "path", paths: ["path"], destructured: false, bindings: [] },
 * //   { name: undefined, paths: ["baseUrl"], destructured: true, bindings: [{ name: "baseUrl", paths: ["baseUrl"], isRest: false }] },
 * // ]
 */
export function collectParameterPaths(parameters: ParameterDeclaration[]): ParameterPathEntry[] {
  return parameters.map(param => {
    const nameNode = param.getNameNode();
    const properties = getParamProperties(param);

    if (Node.isObjectBindingPattern(nameNode)) {
      const paths = collectPropertySignaturePaths(properties);
      const bindings = nameNode.getElements().map(element => toDestructuredBinding(element, properties));

      return { name: param.getName(), paths, destructured: true, bindings };
    }

    const name = param.getName();
    const paths = [name, ...collectPropertySignaturePaths(properties, { prefix: name })];

    return { name, paths, destructured: false, bindings: [] };
  });
}

function toDestructuredBinding(element: BindingElement, properties: PropertySignature[]): DestructuredBinding {
  // `{ baseUrl: url }`: the JSDoc uses the property name `baseUrl`, not the local name `url`.
  const name = element.getPropertyNameNode()?.getText() ?? element.getName();
  const isRest = element.getDotDotDotToken() != null;
  const property = properties.find(p => p.getName() === name);

  const paths = property != null ? collectPropertySignaturePaths([property]) : [name];

  return { name, isRest, paths };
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
