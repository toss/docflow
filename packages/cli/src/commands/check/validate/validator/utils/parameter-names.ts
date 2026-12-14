import { ParameterPathEntry } from "./collect-parameter-paths.js";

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
