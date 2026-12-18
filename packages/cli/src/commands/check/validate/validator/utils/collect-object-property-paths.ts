import { uniq } from "es-toolkit";
import { Node, ObjectLiteralElementLike, ObjectLiteralExpression } from "ts-morph";

/**
 * Collects the dot-separated path of each property that an object literal names itself.
 * Goes into the object literals inside it to produce paths like "db.host".
 *
 * A property that comes from another object (`...shared`), or that has a computed name (`[key]: 1`), is not collected.
 *
 * @example
 * // const config = { db: { host: "localhost", port }, connect() {}, ...shared }
 * collectObjectPropertyPaths(object) // => ["db", "db.host", "db.port", "connect"]
 */
export function collectObjectPropertyPaths(object: ObjectLiteralExpression, prefix = ""): string[] {
  const paths = object.getProperties().flatMap(property => {
    const name = getWrittenName(property);
    if (name == null) {
      return [];
    }

    const fullPath = prefix !== "" ? `${prefix}.${name}` : name;
    const innerObject = findInnerObject(property);
    if (innerObject == null) {
      return [fullPath];
    }

    return [fullPath, ...collectObjectPropertyPaths(innerObject, fullPath)];
  });

  // A getter and a setter have the same name.
  return uniq(paths);
}

/**
 * Finds the object literal in an expression that only adds a type or parentheses to it.
 *
 * @example
 * // { host: "localhost" } as const   => { host: "localhost" }
 * // createConfig()                   => undefined
 */
export function findObjectLiteral(expression: Node | undefined): ObjectLiteralExpression | undefined {
  if (Node.isObjectLiteralExpression(expression)) {
    return expression;
  }

  const isWrapper =
    Node.isAsExpression(expression) ||
    Node.isSatisfiesExpression(expression) ||
    Node.isTypeAssertion(expression) ||
    Node.isParenthesizedExpression(expression);

  return isWrapper ? findObjectLiteral(expression.getExpression()) : undefined;
}

/** The object literal in `db: { host: "localhost" }`. A shorthand `{ db }` has none, because the object is somewhere else. */
function findInnerObject(property: ObjectLiteralElementLike): ObjectLiteralExpression | undefined {
  if (!Node.isPropertyAssignment(property)) {
    return undefined;
  }

  return findObjectLiteral(property.getInitializer());
}

/** The name as the JSDoc writes it: `host` for `host: 1`, `"host": 1`, and `host() {}`. */
function getWrittenName(property: ObjectLiteralElementLike): string | undefined {
  if (Node.isSpreadAssignment(property)) {
    return undefined;
  }

  const nameNode = property.getNameNode();
  if (Node.isComputedPropertyName(nameNode)) {
    return undefined;
  }

  return Node.isStringLiteral(nameNode) ? nameNode.getLiteralValue() : nameNode.getText();
}
