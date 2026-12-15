import { Node } from "ts-morph";
import { hasJSDocTag } from "../../../core/parser/jsdoc/jsdoc-utils.js";

export function isMissingExample(node: Node): boolean {
  return isFunction(node) && !hasJSDocTag(node, "example");
}

function isFunction(node: Node): boolean {
  if (Node.isFunctionDeclaration(node)) {
    return true;
  }

  if (!Node.isVariableDeclaration(node)) {
    return false;
  }

  const initializer = node.getInitializer();
  return Node.isArrowFunction(initializer) || Node.isFunctionExpression(initializer);
}
