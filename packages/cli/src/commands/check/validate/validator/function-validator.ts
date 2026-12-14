import { getJSDocParameterNames } from "../../../../core/parser/jsdoc/jsdoc-utils.js";
import { ValidationError } from "../validate.types.js";
import { collectParameterPaths } from "./utils/collect-parameter-paths.js";
import { findMissingDocs } from "./utils/find-missing-docs.js";
import { findUnusedDocs } from "./utils/find-unused-docs.js";
import { FunctionLikeNode, getParameters, getReturnType } from "./utils/function-signatures.js";
import { collectParameterNamesToDescribe, isNameOnParameterType } from "./utils/parameter-names.js";
import { describeReturnTypeMismatch } from "./utils/return-rules.js";
import { Validator } from "./validator.js";

export class FunctionValidator extends Validator<FunctionLikeNode> {
  protected collectErrors(): ValidationError[] {
    return [...this.validateParams(), ...this.validateReturns()];
  }

  private validateParams(): ValidationError[] {
    const parameters = getParameters(this.node);
    const jsDocNames = getJSDocParameterNames(this.parsedJSDoc.parameters ?? []);
    const namesToDescribe = collectParameterNamesToDescribe(collectParameterPaths(parameters), jsDocNames);

    const missing = findMissingDocs({ codeSymbols: namesToDescribe, jsDocNames, errorType: "missing_param" });
    const unused = findUnusedDocs({ codeSymbols: namesToDescribe, jsDocNames, errorType: "unused_param" }).filter(
      error => !isNameOnParameterType(parameters, error.target)
    );

    return [...missing, ...unused];
  }

  private validateReturns(): ValidationError[] {
    const jsDocReturns = this.parsedJSDoc.returns;

    if (jsDocReturns == null) {
      return [{ type: "missing_returns", target: "returns" }];
    }

    const mismatch = describeReturnTypeMismatch(jsDocReturns.type, getReturnType(this.node));

    return mismatch != null ? [{ type: "invalid_returns", target: "returns", message: mismatch }] : [];
  }
}
