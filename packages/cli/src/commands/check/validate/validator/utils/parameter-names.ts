import { isEmpty } from "es-toolkit/compat";
import { Node, ParameterDeclaration } from "ts-morph";
import { ParameterPathEntry } from "./collect-parameter-paths.js";
import { hasPropertyPath } from "./has-property-path.js";

/**
 * Collects the names that the JSDoc must describe.
 *
 * A destructured parameter has no name of its own, so the JSDoc can describe it in two ways.
 * - As one object: `@param options` and `@param options.baseUrl`. The author gives the object a name.
 * - One by one: `@param baseUrl` for `{ baseUrl }`. The JSDoc uses the names of the properties.
 *
 * The JSDoc decides which way is used: a parameter is read as one object only when the JSDoc gives it a name.
 *
 * @example
 * // function request(path: string, { baseUrl }: Options)   with `@param path` and `@param options`
 * collectParameterNamesToDescribe(entries, ["path", "options"]) // => ["path", "options", "options.baseUrl"]
 * // the same function with `@param path` and `@param baseUrl`
 * collectParameterNamesToDescribe(entries, ["path", "baseUrl"]) // => ["path", "baseUrl"]
 */
export function collectParameterNamesToDescribe(entries: ParameterPathEntry[], jsDocNames: string[]): string[] {
  const objectNameOf = giveObjectNames(entries, jsDocNames);

  return entries.flatMap(entry => {
    if (!entry.destructured) {
      return entry.paths;
    }

    const objectName = objectNameOf.get(entry);
    if (objectName == null) {
      return getNamesOfEachProperty(entry, jsDocNames);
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

// The names go to the destructured parameters by position, and a name is used one time.
function giveObjectNames(entries: ParameterPathEntry[], jsDocNames: string[]): Map<ParameterPathEntry, string> {
  const namedParamNames = entries.filter(entry => !entry.destructured).map(entry => entry.name);
  const destructuredEntries = entries.filter(entry => entry.destructured);

  const objectNameOf = new Map<ParameterPathEntry, string>();
  let freeNames = jsDocNames.filter(name => !name.includes(".")).filter(name => !namedParamNames.includes(name));

  for (const entry of destructuredEntries) {
    const objectName = freeNames.find(name => isObjectNameFor(entry, name, { jsDocNames, destructuredEntries }));
    if (objectName == null) {
      continue;
    }

    objectNameOf.set(entry, objectName);
    freeNames = withoutFirst(freeNames, objectName);
  }

  return objectNameOf;
}

/**
 * Says if a name in the JSDoc is the name that the author gave to a whole destructured parameter.
 *
 * - A name with properties of the parameter below it is such a name:
 *   `@param props.children` for `{ children, ...props }` uses `props` for the object.
 * - A name that is a property, with nothing of the parameter below it, describes that property.
 * - A name that is no property at all (`options`) is such a name, unless the JSDoc already
 *   describes the properties one by one. Then it is a name that the code does not have.
 */
function isObjectNameFor(
  entry: ParameterPathEntry,
  name: string,
  { jsDocNames, destructuredEntries }: { jsDocNames: string[]; destructuredEntries: ParameterPathEntry[] }
): boolean {
  const propertiesOfEntry = getPropertyNames(entry);
  const namesBelow = jsDocNames
    .filter(jsDocName => jsDocName.startsWith(`${name}.`))
    .map(jsDocName => getRootName(jsDocName.slice(name.length + 1)));

  const isProperty = destructuredEntries.some(other => getPropertyNames(other).includes(name));
  if (isProperty) {
    return namesBelow.some(nameBelow => propertiesOfEntry.includes(nameBelow));
  }

  if (!isEmpty(namesBelow)) {
    return true;
  }

  const describesPropertiesOneByOne = jsDocNames.some(jsDocName => propertiesOfEntry.includes(jsDocName));
  return !describesPropertiesOneByOne;
}

function getNamesOfEachProperty(entry: ParameterPathEntry, jsDocNames: string[]): string[] {
  const takenBindings = entry.bindings.filter(binding => !binding.isRest);
  const takenPaths = takenBindings.flatMap(binding => binding.paths);
  const rest = entry.bindings.find(binding => binding.isRest);

  if (rest == null) {
    return takenPaths;
  }

  const takenNames = takenBindings.map(binding => binding.name);
  const pathsInRest = entry.paths.filter(path => !takenNames.includes(getRootName(path)));

  // When the type does not show them, for example a type from a package, the rest itself needs a description.
  const isRestDescribed = jsDocNames.includes(rest.name);
  const needsRestName = isEmpty(pathsInRest) || isRestDescribed;

  return [...takenPaths, ...pathsInRest, ...(needsRestName ? [rest.name] : [])];
}

function getPropertyNames(entry: ParameterPathEntry): string[] {
  return [...entry.bindings.map(binding => binding.name), ...entry.paths.map(getRootName)];
}

function getRootName(path: string): string {
  return path.split(".")[0] ?? path;
}

function withoutFirst(names: string[], name: string): string[] {
  const index = names.indexOf(name);
  return [...names.slice(0, index), ...names.slice(index + 1)];
}
