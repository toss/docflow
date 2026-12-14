import { Node, Type } from "ts-morph";

/**
 * Says if a dotted path exists on a type, as the type checker sees it.
 * This finds properties that the syntax does not show: inherited ones (`extends`),
 * and the ones of an intersection or a utility type (`A & B`, `Omit<A, "x">`).
 *
 * A type that resolves to `any` can have every property, so the answer is yes.
 *
 * @example
 * // interface Base { domain: string }
 * // interface Options extends Base {}
 * hasPropertyPath(optionsType, ["domain"], node) // => true
 * hasPropertyPath(optionsType, ["port"], node) // => false
 */
export function hasPropertyPath(type: Type, path: string[], location: Node): boolean {
  let currentType = type.getNonNullableType();

  for (const name of path) {
    if (currentType.isAny()) {
      return true;
    }

    const property = currentType.getProperty(name);
    if (property == null) {
      return false;
    }

    currentType = property.getTypeAtLocation(location).getNonNullableType();
  }

  return true;
}
