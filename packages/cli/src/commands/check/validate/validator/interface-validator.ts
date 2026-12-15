import { InterfaceDeclaration, Node } from "ts-morph";
import { ValidationError } from "../validate.types.js";
import { findMemberTagErrors } from "./utils/find-member-tag-errors.js";
import { Validator } from "./validator.js";

export class InterfaceValidator extends Validator<InterfaceDeclaration> {
  protected collectErrors(): ValidationError[] {
    const members = {
      owner: this.node,
      properties: this.node.getProperties().filter(p => Node.isPropertySignature(p)),
      methods: this.node.getMethods(),
    };

    return findMemberTagErrors(members, this.parsedJSDoc, this.isCheckedOnItsOwn);
  }
}
