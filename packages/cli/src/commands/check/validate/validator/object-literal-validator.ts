import { VariableDeclaration } from "ts-morph";
import { getJSDocPropertyNames } from "#core/parser/jsdoc/jsdoc-utils";
import { ValidationError } from "../validate.types.js";
import { hasPropertyPath } from "./utils/has-property-path.js";
import { collectObjectPropertyPaths, findObjectLiteral } from "./utils/collect-object-property-paths.js";
import { findMissingDocs } from "./utils/find-missing-docs.js";
import { findUnusedDocs } from "./utils/find-unused-docs.js";
import { Validator } from "./validator.js";

export class ObjectLiteralValidator extends Validator<VariableDeclaration> {
  protected collectErrors(): ValidationError[] {
    const object = findObjectLiteral(this.node.getInitializer());
    if (object == null) {
      return [];
    }

    const propertyPaths = collectObjectPropertyPaths(object);
    const jsDocNames = getJSDocPropertyNames(this.parsedJSDoc.properties ?? []);
    const canHaveProperty = (jsDocName: string) =>
      hasPropertyPath(this.node.getType(), jsDocName.split("."), this.node);

    return [
      ...findMissingDocs({ codeSymbols: propertyPaths, jsDocNames, errorType: "missing_property" }),
      ...findUnusedDocs({ codeSymbols: propertyPaths, jsDocNames, errorType: "unused_property" }).filter(
        error => !canHaveProperty(error.target)
      ),
    ];
  }
}
