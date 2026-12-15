import { Node, TypeAliasDeclaration } from "ts-morph";
import { ValidationError } from "../validate.types.js";
import { findMemberTagErrors } from "./utils/find-member-tag-errors.js";
import { Validator } from "./validator.js";

export class TypeAliasValidator extends Validator<TypeAliasDeclaration> {
  protected collectErrors(): ValidationError[] {
    const typeNode = this.node.getTypeNode();

    if (!Node.isTypeLiteral(typeNode)) {
      return [];
    }

    const members = {
      owner: this.node,
      properties: typeNode.getProperties().filter(p => Node.isPropertySignature(p)),
      methods: typeNode.getMethods(),
    };

    return findMemberTagErrors(members, this.parsedJSDoc, this.isCheckedOnItsOwn);
  }
}
