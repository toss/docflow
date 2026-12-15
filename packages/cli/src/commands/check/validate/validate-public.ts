import { hasJSDocTag } from "#core/parser/jsdoc/jsdoc-utils";
import { Node } from "ts-morph";

export function validatePublic(node: Node) {
  return hasJSDocTag(node, "public");
}
