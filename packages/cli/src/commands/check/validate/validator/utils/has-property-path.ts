import { Node, ts, Type } from "ts-morph";
import { canHaveUnlistedNames } from "./can-have-unlisted-names.js";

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
export function hasPropertyPath(type: Type, path: string[], location: Node): boolean {
  const checker = location.getProject().getTypeChecker().compilerObject;

  const canHavePath = (currentType: ts.Type, [name, ...namesBelow]: string[]): boolean => {
    if (name == null) {
      return true;
    }

    // In `Image | Color`, it is enough that one of them can have the path.
    return getUnionMembers(currentType).some(member => {
      const property = checker.getPropertyOfType(member, name);
      if (property == null) {
        return canHaveUnlistedNames(member, checker);
      }

      const propertyType = checker.getTypeOfSymbolAtLocation(property, location.compilerNode);
      return canHavePath(propertyType, namesBelow);
    });
  };

  return canHavePath(type.compilerType, path);
}

/** `User | undefined` gives only `User`, because `undefined` never has a property. */
function getUnionMembers(type: ts.Type): ts.Type[] {
  const members = type.isUnion() ? type.types : [type];

  return members.filter(member => !isNullOrUndefined(member));
}

function isNullOrUndefined(type: ts.Type): boolean {
  return (type.flags & (ts.TypeFlags.Null | ts.TypeFlags.Undefined)) !== 0;
}
