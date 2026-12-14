import { isEmpty } from "es-toolkit/compat";
import { Node, ParameterDeclaration } from "ts-morph";
import { ParameterPathEntry } from "./collect-parameter-paths.js";
import { hasPropertyPath } from "./has-property-path.js";

/**
 * Collects the names that the JSDoc must describe.
 *
 * A destructured parameter has no name of its own, so the JSDoc gives it one:
 * `@param options` and `@param options.baseUrl` for `{ baseUrl }`.
 * The names go to the destructured parameters by position.
 *
 * @example
 * // function request(path: string, { baseUrl }: Options)   with `@param path` and `@param options`
 * collectParameterNamesToDescribe(entries, ["path", "options"]) // => ["path", "options", "options.baseUrl"]
 */
export function collectParameterNamesToDescribe(entries: ParameterPathEntry[], jsDocNames: string[]): string[] {
  const namedParamNames = entries.filter(entry => !entry.destructured).map(entry => entry.name);
  const objectNames = jsDocNames
    .filter(name => !name.includes("."))
    .filter(name => !namedParamNames.includes(name))
    .values();

  return entries.flatMap(entry => {
    if (!entry.destructured) {
      return entry.paths;
    }

    const { value: objectName } = objectNames.next();
    if (objectName == null) {
      return [];
    }

    return [objectName, ...entry.paths.map(path => `${objectName}.${path}`)];
  });
}

/**
 * Says if the real type of a parameter has the name that the JSDoc uses.
 * The type checker also sees the properties that the syntax does not show, for example inherited ones.
 *
 * @example
 * // interface Base { domain: string }   interface Options extends Base {}
 * // function createConfig(options: Options)
 * isNameOnParameterType(parameters, "options.domain") // => true
 */
export function isNameOnParameterType(parameters: ParameterDeclaration[], jsDocName: string): boolean {
  const [rootName = "", ...pathBelowRoot] = jsDocName.split(".");
  const isDestructured = (param: ParameterDeclaration) => Node.isObjectBindingPattern(param.getNameNode());

  const namedParameter = parameters.find(param => !isDestructured(param) && param.getName() === rootName);
  if (namedParameter != null) {
    return hasPropertyPath(namedParameter.getType(), pathBelowRoot, namedParameter);
  }

  return parameters.filter(isDestructured).some(param => {
    const isPropertyOfObject = hasPropertyPath(param.getType(), [rootName, ...pathBelowRoot], param);
    const isBelowObjectName = !isEmpty(pathBelowRoot) && hasPropertyPath(param.getType(), pathBelowRoot, param);

    return isPropertyOfObject || isBelowObjectName;
  });
}
