import { Node } from "ts-morph";
import { JSDocParser } from "#core/parser/jsdoc/jsdoc-parser";
import { EMPTY_PARSED_JSDOC, getJSDoc } from "#core/parser/jsdoc/jsdoc-utils";
import { FunctionValidator } from "./validator/function-validator.js";
import { InterfaceValidator } from "./validator/interface-validator.js";
import { ObjectLiteralValidator } from "./validator/object-literal-validator.js";
import { TypeAliasValidator } from "./validator/type-alias-validator.js";
import { findObjectLiteral } from "./validator/utils/collect-object-property-paths.js";
import {
  IsCheckedOnItsOwn,
  NOTHING_IS_CHECKED_ON_ITS_OWN,
} from "./validator/utils/collect-property-signature-paths.js";

export function validate(node: Node, isCheckedOnItsOwn: IsCheckedOnItsOwn = NOTHING_IS_CHECKED_ON_ITS_OWN) {
  const validator = createValidator(node, isCheckedOnItsOwn);

  if (validator != null) {
    return validator.validate();
  }

  return { errors: [], isValid: true };
}

function createValidator(node: Node, isCheckedOnItsOwn: IsCheckedOnItsOwn) {
  const jsDocParser = new JSDocParser();
  const jsDoc = getJSDoc(node);
  const parsedJSDoc = jsDoc != null ? jsDocParser.parse(jsDoc) : EMPTY_PARSED_JSDOC;

  if (Node.isFunctionDeclaration(node)) {
    return new FunctionValidator(node, parsedJSDoc, isCheckedOnItsOwn);
  }

  if (Node.isVariableDeclaration(node)) {
    const initializer = node.getInitializer();

    if (Node.isArrowFunction(initializer) || Node.isFunctionExpression(initializer)) {
      return new FunctionValidator(node, parsedJSDoc, isCheckedOnItsOwn);
    }

    if (findObjectLiteral(initializer) != null) {
      return new ObjectLiteralValidator(node, parsedJSDoc, isCheckedOnItsOwn);
    }
  }

  if (Node.isInterfaceDeclaration(node)) {
    return new InterfaceValidator(node, parsedJSDoc, isCheckedOnItsOwn);
  }

  if (Node.isTypeAliasDeclaration(node)) {
    return new TypeAliasValidator(node, parsedJSDoc, isCheckedOnItsOwn);
  }

  return null;
}
