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
import { describeReturnTypeMismatch, returnsNothing } from "./utils/return-rules.js";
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
    const returnTypes = getEverySignature(this.node).map(getReturnType);
    const jsDocReturns = this.parsedJSDoc.returns;

    if (jsDocReturns == null) {
      return returnTypes.every(returnsNothing) ? [] : [{ type: "missing_returns", target: "returns" }];
    }

    // The JSDoc has one `@returns`, so its type is correct when one of the signatures returns it.
    const mismatches = returnTypes.map(returnType => describeReturnTypeMismatch(jsDocReturns.type, returnType));
    const mismatch = mismatches.includes(null) ? null : mismatches[0];

    return mismatch != null ? [{ type: "invalid_returns", target: "returns", message: mismatch }] : [];
  }
}
