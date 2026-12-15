import { getJSDocParameterNames } from "../../../../core/parser/jsdoc/jsdoc-utils.js";
import { ValidationError } from "../validate.types.js";
import { collectParameterPaths } from "./utils/collect-parameter-paths.js";
import { findMissingDocs } from "./utils/find-missing-docs.js";
import { findUnusedDocs } from "./utils/find-unused-docs.js";
import {
  FunctionLikeNode,
  getEverySignature,
  getParameters,
  getReturnType,
  getSignatureWithEveryParameter,
} from "./utils/function-signatures.js";
import { collectParameterNamesToDescribe, isNameOnParameterType } from "./utils/parameter-names.js";
import { returnsNothing } from "./utils/return-rules.js";
import { Validator } from "./validator.js";

export class FunctionValidator extends Validator<FunctionLikeNode> {
  protected collectErrors(): ValidationError[] {
    return [...this.validateParams(), ...this.validateReturns()];
  }

  private validateParams(): ValidationError[] {
    const parameters = getParameters(getSignatureWithEveryParameter(this.node));
    const jsDocNames = getJSDocParameterNames(this.parsedJSDoc.parameters ?? []);
    const namesToDescribe = collectParameterNamesToDescribe(
      collectParameterPaths(parameters, this.isCheckedOnItsOwn),
      jsDocNames
    );

    const missing = findMissingDocs({ codeSymbols: namesToDescribe, jsDocNames, errorType: "missing_param" });
    const unused = findUnusedDocs({ codeSymbols: namesToDescribe, jsDocNames, errorType: "unused_param" }).filter(
      error => !isNameOnParameterType(parameters, error.target)
    );

    return [...missing, ...unused];
  }

  private validateReturns(): ValidationError[] {
    if (this.parsedJSDoc.returns != null) {
      return [];
    }

    // Each overload can return a different type. The function returns nothing only when none of them does.
    const returnTypes = getEverySignature(this.node).map(getReturnType);
    return returnTypes.every(returnsNothing) ? [] : [{ type: "missing_returns", target: "returns" }];
  }
}
