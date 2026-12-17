import { Node, Type } from "ts-morph";
import { canHaveUnlistedProperties } from "./can-have-unlisted-properties.js";

/**
 * Says if a dotted path can exist on a type. The answer is no only when it is certain.
 *
 * @example
 * // interface User { id: string }
 * hasPropertyPath(userType, ["id"], node) // => true
 * hasPropertyPath(userType, ["nickname"], node) // => false
 * // <T extends User>(user: T)   the caller can pass a user that has a nickname
 * hasPropertyPath(typeOfT, ["nickname"], node) // => true
 */
export function hasPropertyPath(type: Type, [name, ...namesBelow]: string[], location: Node): boolean {
  if (name == null) {
    return true;
  }

  // In `Image | Color`, it is enough that one of them has the path.
  return getUnionMembers(type).some(member => {
    // `getProperty` does not find the members that every function has, for example `length`.
    const property = member.getApparentProperty(name);
    if (property == null) {
      const checker = location.getProject().getTypeChecker().compilerObject;
      return canHaveUnlistedProperties(member.compilerType, checker);
    }

    return hasPropertyPath(property.getTypeAtLocation(location), namesBelow, location);
  });
}

/** `User | undefined` gives only `User`, because `undefined` never has a property. */
function getUnionMembers(type: Type): Type[] {
  const presentType = type.getNonNullableType();

  return presentType.isUnion() ? presentType.getUnionTypes() : [presentType];
}
