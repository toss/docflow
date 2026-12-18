import { ts } from "ts-morph";

/**
 * Says if a value can have a property that its type does not list.
 *
 * - `{ id: string }` lists every property: no.
 * - `T`, `Partial<T>`, `Record<string, X>`: the caller decides the properties, so yes.
 * - `any`, `unknown`, `object`, a type that is not installed: nobody knows the properties, so yes.
 */
export function canHaveUnlistedProperties(type: ts.Type, checker: ts.TypeChecker): boolean {
  if (hasNoPropertyList(type)) {
    return true;
  }

  if (type.isUnionOrIntersection()) {
    return type.types.some(part => canHaveUnlistedProperties(part, checker));
  }

  // The properties of a `string` or of `"a"` are known.
  if (!isObjectType(type)) {
    return false;
  }

  return (
    isEmptyObjectType(type, checker) ||
    acceptsAnyProperty(type, checker) ||
    copiesUnlistedProperties(type, checker) ||
    inheritsFromUnreadableType(type, checker)
  );
}

function hasNoPropertyList(type: ts.Type): boolean {
  const { Any, Unknown, NonPrimitive, Instantiable } = ts.TypeFlags;

  const isAnyOrUnknown = hasFlag(type, Any) || hasFlag(type, Unknown);
  const isObjectKeyword = hasFlag(type, NonPrimitive);
  // `T`, `T[Key]`, `T extends A ? B : C`
  const dependsOnTypeParameter = hasFlag(type, Instantiable);

  return isAnyOrUnknown || isObjectKeyword || dependsOnTypeParameter;
}

function isObjectType(type: ts.Type): boolean {
  return hasFlag(type, ts.TypeFlags.Object);
}

/** `{}` accepts every value, so it says nothing about the properties. */
function isEmptyObjectType(type: ts.Type, checker: ts.TypeChecker): boolean {
  return checker.getPropertiesOfType(type).length === 0;
}

/** `{ [key: string]: X }` accepts any property. An array does not: `{ [index: number]: X }` accepts only numbers. */
function acceptsAnyProperty(type: ts.Type, checker: ts.TypeChecker): boolean {
  const keyTypes = checker.getIndexInfosOfType(type).map(indexInfo => indexInfo.keyType);

  return keyTypes.some(keyType => !hasFlag(keyType, ts.TypeFlags.Number));
}

/** `Partial<T>` and `{ [Key in keyof T]: X }` have the properties of `T`. `Partial<User>` has the properties of `User`. */
function copiesUnlistedProperties(type: ts.Type, checker: ts.TypeChecker): boolean {
  const [declaration] = getDeclarations(type);
  if (declaration == null || !ts.isMappedTypeNode(declaration)) {
    return false;
  }

  const typeArguments = type.aliasTypeArguments;
  if (typeArguments != null) {
    return typeArguments.some(typeArgument => canHaveUnlistedProperties(typeArgument, checker));
  }

  const keys = declaration.typeParameter.constraint;
  return keys != null && canHaveUnlistedProperties(checker.getTypeFromTypeNode(keys), checker);
}

/** `interface Member extends NotInstalled`: nobody knows the properties that it inherits. */
function inheritsFromUnreadableType(type: ts.Type, checker: ts.TypeChecker): boolean {
  const parents = getDeclarations(type).flatMap(getNodesAfterExtends);
  const isParentUnreadable = parents.some(parent => hasFlag(checker.getTypeAtLocation(parent), ts.TypeFlags.Any));
  if (isParentUnreadable) {
    return true;
  }

  return getParentTypes(type, checker).some(parentType => inheritsFromUnreadableType(parentType, checker));
}

function getNodesAfterExtends(declaration: ts.Declaration): ts.Node[] {
  if (!ts.isInterfaceDeclaration(declaration) && !ts.isClassLike(declaration)) {
    return [];
  }

  return (declaration.heritageClauses ?? []).flatMap(clause => [...clause.types]);
}

function getParentTypes(type: ts.Type, checker: ts.TypeChecker): ts.Type[] {
  if (type.symbol == null) {
    return [];
  }

  // `Box<User>` is a use of `Box<V>`. Only the declared type knows its parents.
  const declaredType = checker.getDeclaredTypeOfSymbol(type.symbol);
  return declaredType.isClassOrInterface() ? checker.getBaseTypes(declaredType) : [];
}

function getDeclarations(type: ts.Type): ts.Declaration[] {
  return type.symbol?.declarations ?? [];
}

function hasFlag(type: ts.Type, flag: ts.TypeFlags): boolean {
  return (type.flags & flag) !== 0;
}
